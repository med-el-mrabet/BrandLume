/**
 * Deterministic design criteria (0–100, same shape as @banner/renderer's Criterion) computed
 * from the measured layout. Each criterion also proposes concrete spec fixes.
 *
 * Owned by the renderer (reused, not duplicated here): "safe-zone", "required-elements",
 * "headline-scale", "light-contrast", "light-photo-zone".
 */
import { BANNER_H, type BannerSpec } from "@banner/templates";
import type { Criterion, LayoutReport, QaBox } from "@banner/renderer";
import { bestAccentIndex, isWeakAccent } from "./copy/rules";
import type { Fix, Tunable } from "./fixes";

export type Scored = { criterion: Criterion; fixes: Fix[] };

const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const lerp = (x: number, x0: number, x1: number) => clamp(((x - x0) / (x1 - x0)) * 100);
const crit = (id: string, label: string, score: number, summary: string, soft = true): Criterion => ({
  id, label, score: Math.round(score), pass: soft ? true : score >= 50, soft, summary, issues: [],
});

/** Distinct visual rows of a role's line boxes (multi-line text → one box per line). */
function rows(boxes: QaBox[]): QaBox[][] {
  const sorted = [...boxes].sort((a, b) => a.y - b.y);
  const out: QaBox[][] = [];
  for (const b of sorted) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[0].y - b.y) < b.h * 0.5) last.push(b);
    else out.push([b]);
  }
  return out;
}

function union(bs: QaBox[]) {
  const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
  const x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h));
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/** True when the column's HEIGHT capped the headline (reported by the template), so removing
 *  the subline would let it grow. Width-limited headlines don't benefit. */
function heightLimited(layout: LayoutReport): boolean {
  if (layout.headlineLimit) return layout.headlineLimit === "height";
  const bs = layout.boxes.filter((b) => COLUMN_ROLES.has(b.role));
  return bs.length > 0 && union(bs).h / BANNER_H >= 0.72;
}

const COLUMN_ROLES = new Set(["eyebrow", "proof", "headline", "accent", "subline", "chip", "stats", "cta"]);
const SUBLINE_PX = 18.5;

/** Label → headline → ONE supporting line → tags (hard rule 7). The headline must clearly
 *  dominate, and the supporting line is part of the hierarchy: dropping it costs points, so a
 *  fix that removes it has to pay for itself elsewhere. */
export function hierarchy(layout: LayoutReport, spec: Tunable): Scored {
  const size = layout.headlineSize ?? 0;
  const ratio = size / SUBLINE_PX;
  const hasSubline = layout.boxes.some((b) => b.role === "subline");
  const hasLabel = layout.boxes.some((b) => b.role === "eyebrow" || b.role === "proof");
  let score = lerp(ratio, 1.8, 3.2);
  if (!hasSubline) score -= 15;
  if (!hasLabel) score -= 10;
  const fixes: Fix[] = [];
  const maxed = size >= Math.round(78 * (spec.headlineScale ?? 1)) - 1;
  if (ratio < 2.6 && maxed) fixes.push({ field: "headlineScale", value: Math.min(1.3, (spec.headlineScale ?? 1) * 1.12), reason: `headline only ${ratio.toFixed(1)}× the subline` });
  return {
    criterion: crit("hierarchy", "Hierarchy", clamp(score),
      `headline ${size}px = ${ratio.toFixed(1)}× subline${hasSubline ? "" : ", no supporting line"}${hasLabel ? "" : ", no label"}`),
    fixes,
  };
}

/** Headline uses its space: 1–2 lines, fills ≥ 45% of the column width, no orphan word. */
export function headlineFit(layout: LayoutReport, spec: Tunable): Scored {
  const hb = layout.boxes.filter((b) => b.role === "headline");
  if (!hb.length) return { criterion: crit("headline-fit", "Headline fit", 0, "headline not measured"), fixes: [] };
  const lines = rows(hb);
  const col = union(layout.boxes.filter((b) => COLUMN_ROLES.has(b.role)));
  const widths = lines.map((l) => union(l).w);
  const fill = Math.max(...widths) / Math.max(col.w, 1);
  const orphan = lines.length > 1 && widths[widths.length - 1] < 0.25 * Math.max(...widths);
  let score = 100;
  if (lines.length > 2) score -= 60;
  if (fill < 0.45) score -= (0.45 - fill) * 160;
  if (orphan) score -= 25;
  const size = layout.headlineSize ?? 0;
  const maxed = size >= 78 * (spec.headlineScale ?? 1) - 1;
  const fixes: Fix[] = [];
  if (fill < 0.45 && maxed) fixes.push({ field: "headlineScale", value: Math.min(1.3, (spec.headlineScale ?? 1) * 1.15), reason: `headline fills only ${Math.round(fill * 100)}% of the column` });
  // Dropping the subline only helps when the column's HEIGHT limits the headline (not its width).
  if ((lines.length > 2 || size < 42) && spec.subline && heightLimited(layout)) fixes.push({ field: "subline", value: null, reason: `headline squeezed to ${size}px` });
  return {
    criterion: crit("headline-fit", "Headline fit", clamp(score),
      `${lines.length} line(s), fills ${Math.round(fill * 100)}% of the column${orphan ? ", orphan last word" : ""}`),
    fixes,
  };
}

/** Exactly one accent word, rendered, and it carries meaning (not a filler word). */
export function accentChoice(layout: LayoutReport, spec: Tunable): Scored {
  const parts = spec.headline;
  const idx = parts.findIndex((p) => p.accent);
  const rendered = layout.boxes.some((b) => b.role === "accent");
  const ws = parts.map((p) => p.t);
  const best = bestAccentIndex(ws);
  if (idx < 0 || !rendered) {
    return {
      criterion: crit("accent", "Accent word", 0, "no accent word rendered"),
      fixes: best >= 0 ? [{ field: "accentIndex", value: best, reason: "every headline needs one accent word" }] : [],
    };
  }
  const weak = isWeakAccent(ws[idx]);
  // A one-letter-longer word elsewhere isn't a problem; only weak/filler accents are.
  const score = weak ? 20 : 100;
  return {
    criterion: crit("accent", "Accent word", score, `accent "${ws[idx]}"${weak ? " is a filler word" : ""}`),
    fixes: weak && best >= 0 && best !== idx ? [{ field: "accentIndex", value: best, reason: `"${ws[idx]}" is a filler; "${ws[best]}" carries the meaning` }] : [],
  };
}

/** One rectangle per element (a multi-line or mixed-font element yields several line boxes). */
function elements(bs: QaBox[]) {
  const by = new Map<string, QaBox[]>();
  for (const b of bs) by.set(b.id, [...(by.get(b.id) ?? []), b]);
  return [...by.values()].map(union);
}

/** Visual rows: elements whose vertical extents overlap belong to the same row. */
function visualRows(els: ReturnType<typeof union>[]) {
  const sorted = [...els].sort((a, b) => a.y0 - b.y0);
  const out: { y0: number; y1: number }[] = [];
  for (const e of sorted) {
    const last = out[out.length - 1];
    if (last && e.y0 < last.y1) last.y1 = Math.max(last.y1, e.y1);
    else out.push({ y0: e.y0, y1: e.y1 });
  }
  return out;
}

/** Text block vertically centred, not cramped, not lost in empty space; rows don't touch.
 *  Measured per element (not per line box): line boxes include leading, so neighbouring rows'
 *  boxes overlap even when the visible gap is comfortable. */
export function balance(layout: LayoutReport, spec: Tunable): Scored {
  const bs = layout.boxes.filter((b) => COLUMN_ROLES.has(b.role));
  if (!bs.length) return { criterion: crit("balance", "Balance / whitespace", 0, "no text measured"), fixes: [] };
  const u = union(bs);
  const top = u.y0, bottom = BANNER_H - u.y1;
  const offCentre = Math.abs(top - bottom);
  const fillH = u.h / BANNER_H;
  const rs = visualRows(elements(bs));
  const gaps = rs.slice(1).map((r, i) => r.y0 - rs[i].y1);
  const minGap = gaps.length ? Math.min(...gaps) : 99;
  let score = 100;
  score -= clamp((offCentre - 16) * 1.5, 0, 40);
  if (fillH > 0.82) score -= (fillH - 0.82) * 300; // cramped
  if (fillH < 0.38) score -= (0.38 - fillH) * 200; // floating in empty space
  if (minGap < 0) score -= Math.min(40, -minGap * 8); // rows actually overlapping
  const fixes: Fix[] = [];
  if (fillH > 0.82 || minGap < 0) {
    if ((spec.chips?.length ?? 0) > 2) fixes.push({ field: "maxChips", value: (spec.chips?.length ?? 3) - 1, reason: `text block fills ${Math.round(fillH * 100)}% of the height` });
    else if (spec.subline) fixes.push({ field: "subline", value: null, reason: `text block fills ${Math.round(fillH * 100)}% of the height` });
  }
  const size = layout.headlineSize ?? 0;
  const maxed = size >= Math.round(78 * (spec.headlineScale ?? 1)) - 1;
  if (fillH < 0.38 && maxed) fixes.push({ field: "headlineScale", value: Math.min(1.3, (spec.headlineScale ?? 1) * 1.15), reason: "too much empty space around the text" });
  return {
    criterion: crit("balance", "Balance / whitespace", clamp(score),
      `text block ${Math.round(fillH * 100)}% of height, ${Math.round(offCentre)}px off-centre, min row gap ${Math.round(minGap)}px`),
    fixes,
  };
}

/** Chips: everything requested is shown (nothing silently dropped), labels short, row not crowded. */
export function chips(layout: LayoutReport, spec: Tunable): Scored {
  const requested = Math.min(spec.chips?.length ?? 0, spec.maxChips ?? 4);
  const shown = new Set(layout.boxes.filter((b) => b.role === "chip").map((b) => b.id)).size;
  if (!requested) return { criterion: crit("chips", "Chips", 100, "no chips"), fixes: [] };
  let score = 100;
  const fixes: Fix[] = [];
  if (shown < requested) {
    score -= 40;
    fixes.push({ field: "maxChips", value: shown, reason: `${requested - shown} chip(s) didn't fit the row and were dropped` });
  }
  const long = (spec.chips ?? []).slice(0, requested).filter((c) => c.length > 18).length;
  score -= long * 15;
  return { criterion: crit("chips", "Chips", clamp(score), `${shown}/${requested} shown${long ? `, ${long} long label(s)` : ""}`), fixes };
}

/** Fixes for the renderer-owned criteria (we reuse their measurements, we only add the remedy). */
export function fixesForRendererCriteria(review: Criterion[], spec: Tunable, layout: LayoutReport): Fix[] {
  const fixes: Fix[] = [];
  for (const c of review) {
    if (c.pass && c.score >= 70) continue;
    if (c.id === "light-contrast") fixes.push({ field: "scrim", value: Math.min(1, (spec.scrim ?? 0) + 0.35), reason: c.summary });
    if (c.id === "safe-zone") {
      const roles = new Set((c.issues as { role?: string }[]).map((i) => i.role));
      if (roles.has("chip")) fixes.push({ field: "maxChips", value: Math.max(0, (spec.chips?.length ?? 1) - 1), reason: c.summary });
      if (roles.has("cta")) fixes.push({ field: "cta", value: null, reason: c.summary });
      if (spec.layout === "text-center") fixes.push({ field: "layout", value: "text-right-photo-left", reason: c.summary });
    }
    if (c.id === "headline-scale" && c.score < 40 && spec.subline && heightLimited(layout))
      fixes.push({ field: "subline", value: null, reason: `${c.summary}; the text column is full` });
  }
  void layout;
  return fixes;
}

export const MY_CRITERIA = [hierarchy, headlineFit, accentChoice, balance, chips];
export type SpecLike = Pick<BannerSpec, "headline">;
