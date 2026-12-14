/**
 * Art director loop: 6 variants → render → score → fix → re-render → re-score (once) → top 3.
 * Every score and fix is appended to a JSONL log for rubric tuning.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Criterion, RenderResult, Renderer } from "@banner/renderer";
import type { BannerSpecInput } from "@banner/templates";
import type { Copy } from "./copy/copywriter";
import { MY_CRITERIA, fixesForRendererCriteria } from "./criteria";
import { applyFixes, dedupeFixes, type Fix, type Tunable } from "./fixes";
import type { PremiumJudge } from "./premium";
import type { Profile } from "./profile";
import { generateVariants, type Variant } from "./variants";

/** Relative importance in the overall score. Hard criteria failing also cap the total. */
export const WEIGHTS: Record<string, number> = {
  "safe-zone": 3, "light-contrast": 3, "required-elements": 1, "light-photo-zone": 1,
  "headline-scale": 1.5, "headline-fit": 1.5, hierarchy: 1.5, balance: 1.5, accent: 1, chips: 0.5,
  premium: 2,
};
/** Any failing hard criterion caps the overall score: users never see a broken design ranked high. */
export const HARD_FAIL_CAP = 40;

export type Scorecard = { overall: number; hardFail: boolean; criteria: Criterion[] };

export type Round = { spec: Tunable; png: string; hash: string; score: Scorecard; fixes: Fix[] };
export type VariantResult = { id: string; layout: string; option: number; rounds: Round[]; best: Round };
export type DirectorResult = { profile: string; copy: Copy; variants: VariantResult[]; top3: VariantResult[] };

/** Variant-specific design criteria for the weakest-link term (theme-level ones excluded). */
export const DESIGN_CRITERIA = new Set(["light-contrast", "headline-scale", "headline-fit", "hierarchy", "balance", "accent", "chips", "premium"]);
/** Share of the overall score taken by the weakest design criterion: designers judge by the worst flaw. */
export const WEAKEST_LINK = 0.35;

export function overall(criteria: Criterion[]): Scorecard {
  let sum = 0, wsum = 0;
  for (const c of criteria) {
    const w = WEIGHTS[c.id] ?? 1;
    sum += w * c.score;
    wsum += w;
  }
  const mean = wsum ? sum / wsum : 0;
  const design = criteria.filter((c) => DESIGN_CRITERIA.has(c.id)).map((c) => c.score);
  const weakest = design.length ? Math.min(...design) : mean;
  const raw = (1 - WEAKEST_LINK) * mean + WEAKEST_LINK * weakest;
  const hardFail = criteria.some((c) => !c.soft && !c.pass);
  return { overall: Math.round(hardFail ? Math.min(raw, HARD_FAIL_CAP) : raw), hardFail, criteria };
}

export type DirectorDeps = {
  renderer: Renderer;
  judge: PremiumJudge | null;
  outDir: string;
  logFile: string;
};

async function scoreRender(r: RenderResult, spec: Tunable, judge: PremiumJudge | null): Promise<{ card: Scorecard; fixes: Fix[] }> {
  const mine = MY_CRITERIA.map((f) => f(r.layout, spec));
  const criteria: Criterion[] = [...r.review.criteria, ...mine.map((m) => m.criterion)];
  // Fix priority: hard renderer criteria first, then ours by weight, then the judge's suggestions.
  const fixes: Fix[] = [
    ...fixesForRendererCriteria(r.review.criteria, spec, r.layout),
    ...mine.sort((a, b) => (WEIGHTS[b.criterion.id] ?? 1) - (WEIGHTS[a.criterion.id] ?? 1)).flatMap((m) => m.fixes),
  ];
  if (judge) {
    const j = await judge.judge(r.path);
    if (j) {
      criteria.push(j.criterion);
      fixes.push(...j.fixes);
    }
  }
  return { card: overall(criteria), fixes: dedupeFixes(spec, fixes) };
}

function log(file: string, rec: object) {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, JSON.stringify({ ts: new Date().toISOString(), ...rec }) + "\n");
}

export async function directVariant(profileId: string, v: Variant, deps: DirectorDeps): Promise<VariantResult> {
  const rounds: Round[] = [];
  let spec = v.spec;
  for (let round = 0; round < 2; round++) {
    const png = join(deps.outDir, profileId, `${v.id}-r${round}.png`);
    const r = await deps.renderer.render(spec as BannerSpecInput, { outPath: png });
    const { card, fixes } = await scoreRender(r, spec, deps.judge);
    rounds.push({ spec, png, hash: r.hash, score: card, fixes });
    log(deps.logFile, {
      profile: profileId, variant: v.id, round, hash: r.hash, overall: card.overall, hardFail: card.hardFail,
      scores: Object.fromEntries(card.criteria.map((c) => [c.id, c.score])),
      summaries: Object.fromEntries(card.criteria.map((c) => [c.id, c.summary])),
      fixes,
    });
    if (round === 1 || fixes.length === 0) break;
    spec = applyFixes(spec, fixes);
  }
  const best = rounds.reduce((a, b) => (b.score.overall > a.score.overall ? b : a));
  return { id: v.id, layout: v.layout, option: v.option, rounds, best };
}

export async function direct(profile: Profile, copy: Copy, deps: DirectorDeps): Promise<DirectorResult> {
  const variants: VariantResult[] = [];
  for (const v of generateVariants(profile, copy)) variants.push(await directVariant(profile.id, v, deps));
  const top3 = [...variants].sort((a, b) => b.best.score.overall - a.best.score.overall).slice(0, 3);
  log(deps.logFile, { profile: profile.id, copySource: copy.source, top3: top3.map((t) => [t.id, t.best.score.overall]) });
  return { profile: profile.id, copy, variants, top3 };
}
