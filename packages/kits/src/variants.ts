/**
 * Variant generation for one employee: the brand lock decides WHAT may vary (allowed presets,
 * approved taglines/claims), the employee's unlocked overrides pin choices, and the art director
 * picks the 3 best of a small candidate set.
 */
import type { BannerSpecInput, HeadlinePart } from "@banner/templates";
import { brandSpec, type BrandLockRow, type Overrides } from "./brand";

export const MAX_CANDIDATES = 6;
export const KEEP_VARIANTS = 3;

export type EmployeeInfo = { id: string; name: string; job_title: string; department: string };

export type Candidate = {
  spec: BannerSpecInput;
  /** Which approved copy was used (for diversity + the UI). */
  copy: { preset: string; tagline: number | null; claim: number | null; cta: boolean };
};

/** Fallback when the admin hasn't approved any tagline yet. */
function fallbackHeadline(brandName: string): HeadlinePart[] {
  return [{ t: "Proud to build" }, { t: brandName || "together", accent: true }];
}

/** FNV-1a: deterministic per-employee ordering, so reruns produce the same candidates. */
function seedOf(s: string) {
  let h = 0x811c9dc5;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return h >>> 0;
}

export function buildCandidates(
  emp: EmployeeInfo,
  lock: BrandLockRow,
  opts: { overrides?: Overrides; photoUrl?: string; logoUrl?: string } = {},
): Candidate[] {
  const o = opts.overrides ?? {};
  const presets = o.preset && lock.allowed_presets.includes(o.preset) ? [o.preset] : lock.allowed_presets;
  const taglines: (number | null)[] =
    o.tagline !== undefined && o.tagline < lock.taglines.length ? [o.tagline] : lock.taglines.length ? lock.taglines.map((_, i) => i) : [null];
  const claims: (number | null)[] =
    o.claim !== undefined && o.claim < lock.claims.length ? [o.claim] : lock.claims.length ? lock.claims.map((_, i) => i) : [null];
  const cta = o.cta ?? lock.cta ?? undefined;
  const ctaModes = cta ? [true, false] : [false];
  const chips = o.chips ?? lock.chips;

  // Round-robin over taglines first so the capped set still covers every approved tagline.
  const combos: Candidate["copy"][] = [];
  for (const withCta of ctaModes)
    for (const claim of claims)
      for (const preset of presets)
        for (const tagline of taglines) combos.push({ preset, tagline, claim, cta: withCta });
  const seed = seedOf(emp.id);
  const rotated = combos.map((_, i) => combos[(i + seed) % combos.length]);
  const picked = rotated
    .sort((a, b) => Number(b.cta) - Number(a.cta)) // CTA variants first (stable sort keeps rotation)
    .slice(0, MAX_CANDIDATES);

  const eyebrow = (emp.job_title || emp.department || lock.name || "Team member").slice(0, 60);
  return picked.map((copy) => ({
    copy,
    spec: {
      style: copy.preset,
      eyebrow,
      headline: copy.tagline === null ? fallbackHeadline(lock.name) : lock.taglines[copy.tagline],
      subline: copy.claim === null ? undefined : lock.claims[copy.claim],
      chips,
      cta: copy.cta ? cta : undefined,
      photo: opts.photoUrl,
      brand: brandSpec(lock, opts.logoUrl),
    },
  }));
}

export type Scored<T> = T & { pass: boolean; score: number; headlineSize?: number };

/**
 * Best first: passing reviews only, higher art-director score, and — at equal score —
 * a tagline not already chosen (three near-identical variants are no choice at all).
 */
export function pickBest<T extends { pass: boolean; score: number; copy: Candidate["copy"] }>(scored: T[], keep = KEEP_VARIANTS): T[] {
  const pool = scored.filter((s) => s.pass).sort((a, b) => b.score - a.score);
  const out: T[] = [];
  const usedTaglines = new Set<number | null>();
  while (out.length < keep && pool.length) {
    const top = pool[0].score;
    const idx = pool.findIndex((s) => s.score >= top - 5 && !usedTaglines.has(s.copy.tagline));
    const [next] = pool.splice(idx >= 0 ? idx : 0, 1);
    usedTaglines.add(next.copy.tagline);
    out.push(next);
  }
  return out;
}
