/**
 * Studio guardrails: users can change everything, but never break the design.
 * `guard(doc)` returns the closest GOOD version of any edit plus short notes explaining what was
 * adjusted (shown inline, never as an error). The template itself enforces the rest: headline
 * auto-fit (78→34 px, ≤ 2 lines), locked hierarchy, chips dropped until the row fits, text
 * column fixed outside every hidden zone, and the theme generator lifting colours to contrast.
 */
import { isLogoImage, type BannerSpecInput, type HeadlinePart } from "@banner/templates";
import type { StudioDoc } from "./types";

/** A note = i18n key under "studio.guard" + values. */
export type GuardNote = { key: string; values?: Record<string, string | number> };

export const LIMITS = {
  eyebrow: 60, subline: 140, chip: 28, chips: 4, cta: 24, headlineWords: 10, headlineChars: 90,
  proofLabel: 32, logo: 24, statValue: 10, statLabel: 18,
  featuredKicker: 32, featuredTitle: 80, featuredBody: 120, featuredCta: 28,
  postKicker: 28, postText: 180, postFooter: 60,
} as const;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const WEAK = new Set(["the", "a", "an", "and", "or", "of", "to", "for", "your", "my", "our", "in", "on", "with", "le", "la", "les", "de", "des", "du", "et", "pour", "vos", "votre", "un", "une", "qui", "à", "au"]);

/** Most meaningful word (longest non-filler, not a number/acronym) — used when the accent is missing. */
export function bestAccent(parts: HeadlinePart[]): number {
  let best = -1, len = 0;
  parts.forEach((p, i) => {
    const w = p.t.replace(/[^\p{L}\p{N}-]/gu, "");
    if (!w || WEAK.has(w.toLowerCase()) || /^\d/.test(w) || (w.length <= 4 && w === w.toUpperCase())) return;
    if (w.length > len) { best = i; len = w.length; }
  });
  return best < 0 ? Math.max(0, parts.length - 1) : best;
}

/** Plain text → one part per word, keeping the accent on the same word if it survived. */
export function textToHeadline(text: string, prev: HeadlinePart[]): HeadlinePart[] {
  const words = text.split(/\s+/).filter(Boolean);
  const accentWord = prev.find((p) => p.accent)?.t;
  const idx = accentWord ? words.findIndex((w) => w === accentWord) : -1;
  return words.map((t, i) => (i === idx ? { t, accent: true } : { t }));
}

function trim(s: string | undefined, max: number, field: string, notes: GuardNote[]): string | undefined {
  if (s === undefined) return s;
  if (s.length <= max) return s;
  notes.push({ key: "trimmed", values: { field, max } });
  return s.slice(0, max).trimEnd();
}

function guardBanner(b: BannerSpecInput, notes: GuardNote[]): BannerSpecInput {
  const out: BannerSpecInput = { ...b };
  out.eyebrow = trim(out.eyebrow, LIMITS.eyebrow, "eyebrow", notes) ?? "";
  // Headline: one word per part, ≤ 10 words, exactly ONE accent word.
  let parts = out.headline.flatMap((p) => p.t.split(/\s+/).filter(Boolean).map((t, i) => ({ t, accent: !!p.accent && i === 0 })));
  if (!parts.length) {
    parts = [{ t: "…", accent: true }];
    notes.push({ key: "headlineEmpty" });
  }
  if (parts.length > LIMITS.headlineWords) {
    parts = parts.slice(0, LIMITS.headlineWords);
    notes.push({ key: "headlineWords", values: { max: LIMITS.headlineWords } });
  }
  const accents = parts.flatMap((p, i) => (p.accent ? [i] : []));
  if (accents.length !== 1) {
    const keep = accents[0] ?? bestAccent(parts);
    parts = parts.map((p, i) => ({ t: p.t, accent: i === keep }));
    if (accents.length === 0) notes.push({ key: "accentAdded", values: { word: parts[keep].t } });
  }
  out.headline = parts.map((p) => (p.accent ? { t: p.t, accent: true } : { t: p.t }));
  out.subline = out.subline?.trim() ? trim(out.subline, LIMITS.subline, "subline", notes) : undefined;
  out.cta = out.cta?.trim() ? trim(out.cta, LIMITS.cta, "cta", notes) : undefined;
  const chips = (out.chips ?? []).map((c) => c.trim()).filter(Boolean);
  if (chips.length > LIMITS.chips) notes.push({ key: "chipsMax", values: { max: LIMITS.chips } });
  out.chips = [...new Set(chips)].slice(0, LIMITS.chips).map((c) => trim(c, LIMITS.chip, "chip", notes)!);
  if (out.proof?.type === "logos") {
    // Names are capped; an uploaded logo is a URL and must stay whole (cutting it broke the image).
    const items = out.proof.items.map((s) => s.trim()).filter(Boolean).slice(0, 4)
      .map((s) => (isLogoImage(s) ? s.slice(0, 2048) : s.slice(0, LIMITS.logo)));
    out.proof = items.length ? { type: "logos", items } : undefined;
  } else if (out.proof?.type === "stats") {
    const items = out.proof.items.filter((s) => s.value.trim() || s.label.trim()).slice(0, 3)
      .map((s) => ({ value: s.value.slice(0, LIMITS.statValue), label: s.label.slice(0, LIMITS.statLabel) }));
    out.proof = items.length ? { type: "stats", items } : undefined;
  } else if (out.proof?.type === "avatars") {
    out.proof = { ...out.proof, count: clamp(Math.round(out.proof.count || 0), 0, 99999), label: out.proof.label.slice(0, LIMITS.proofLabel) };
  }
  // Only user-facing layouts (the QA fixture "text-left" puts text over the photo).
  if (out.layout && out.layout !== "text-right-photo-left" && out.layout !== "text-center") out.layout = "text-right-photo-left";
  if (out.headlineScale !== undefined) out.headlineScale = clamp(out.headlineScale, 0.7, 1.3);
  if (out.scrim !== undefined) out.scrim = clamp(out.scrim, 0, 1);
  if (out.maxChips !== undefined) out.maxChips = clamp(Math.round(out.maxChips), 0, 4);
  if (out.photoAdjust) {
    const a = out.photoAdjust;
    const c = { dx: clamp(a.dx ?? 0, -90, 90), dy: clamp(a.dy ?? 0, -40, 60), zoom: clamp(a.zoom ?? 1, 0.85, 1.2) };
    if (c.dx !== a.dx || c.dy !== a.dy || c.zoom !== a.zoom) notes.push({ key: "photoLimit" });
    out.photoAdjust = c;
  }
  // The person is never edited: only Studio light (behind) and the opt-in Match lighting remain.
  if (out.photoLight) out.photoLight = { rim: out.photoLight.rim ?? true, match: out.photoLight.match ?? false };
  if (out.light) out.light = { ...(out.light.glow !== undefined ? { glow: clamp(out.light.glow, 0, 1) } : {}), ...(out.light.angle !== undefined ? { angle: clamp(out.light.angle, 0, 1) } : {}) };
  return out;
}

export function guard(doc: StudioDoc): { doc: StudioDoc; notes: GuardNote[] } {
  const notes: GuardNote[] = [];
  const banner = guardBanner(doc.banner, notes);
  const p = doc.profile;
  const profile = { ...p, zoom: clamp(p.zoom, 0.8, 1.5), x: clamp(p.x, -20, 20), y: clamp(p.y, -20, 20) };
  const featured = doc.featured.map((c) => ({
    ...c,
    kicker: trim(c.kicker, LIMITS.featuredKicker, "kicker", notes)!,
    title: trim(c.title, LIMITS.featuredTitle, "title", notes)!,
    body: trim(c.body, LIMITS.featuredBody, "body", notes)!,
    cta: trim(c.cta, LIMITS.featuredCta, "cta", notes)!,
  }));
  const posts = doc.posts.map((q) => ({
    ...q,
    kicker: trim(q.kicker, LIMITS.postKicker, "kicker", notes)!,
    text: trim(q.text, LIMITS.postText, "text", notes)!,
    footer: trim(q.footer, LIMITS.postFooter, "footer", notes)!,
  }));
  return { doc: { ...doc, banner, profile, featured, posts }, notes };
}

/* ── Art-director fixes (client copy of packages/art-director/src/fixes.ts, pure) ── */

export type FixDTO = { field: string; value: unknown; reason: string };

export function applyFix(b: BannerSpecInput, f: FixDTO): BannerSpecInput {
  const s = { ...b };
  switch (f.field) {
    case "headlineScale": s.headlineScale = clamp(Number(f.value), 0.7, 1.3); break;
    case "maxChips": s.maxChips = Number(f.value); s.chips = (s.chips ?? []).slice(0, Number(f.value)); break;
    case "scrim": s.scrim = clamp(Number(f.value), 0, 1); break;
    case "subline": delete s.subline; break;
    case "cta": delete s.cta; break;
    case "layout": s.layout = f.value as BannerSpecInput["layout"]; break;
    case "accentIndex": {
      const i = Number(f.value);
      if (i < s.headline.length) s.headline = s.headline.map((p, k) => (k === i ? { t: p.t, accent: true } : { t: p.t }));
      break;
    }
  }
  return s;
}

/** Which proposed fix fields can repair which criterion. */
export const FIX_FIELDS: Record<string, string[]> = {
  "safe-zone": ["maxChips", "cta", "layout"],
  "light-contrast": ["scrim"],
  "headline-scale": ["headlineScale", "subline"],
  "headline-fit": ["headlineScale", "subline"],
  hierarchy: ["headlineScale"],
  balance: ["maxChips", "subline"],
  accent: ["accentIndex"],
  chips: ["maxChips"],
};
