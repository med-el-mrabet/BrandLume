/**
 * Art director: scores a rendered banner against the hard design rules (CLAUDE.md).
 * Each rule is a criterion with a 0–100 score; the review passes only if every criterion passes.
 * Deterministic, measurement-based criteria live here; future criteria (e.g. a vision-model
 * critique) append to `criteria` with the same shape.
 */
import { BANNER_H, BANNER_W, HIDDEN_ZONES, intrusionDepth, type HiddenZone } from "@banner/templates";
import type { LayoutReport, QaBox } from "./layout";

/** Intrusions up to this depth (banner px) are anti-aliasing, not a layout problem. */
export const SAFE_ZONE_TOLERANCE_PX = 1;

export type SafeZoneIssue = {
  element: string;
  role: string;
  text: string;
  zone: HiddenZone["id"] | "off-canvas";
  zoneLabel: string;
  /** How far (banner px) the element reaches into the zone. */
  depth: number;
  box: { x: number; y: number; w: number; h: number };
};

export type Criterion<I = unknown> = {
  id: string;
  label: string;
  score: number;
  pass: boolean;
  summary: string;
  issues: I[];
};

export type ArtDirectorReview = {
  pass: boolean;
  /** Mean of criterion scores. */
  score: number;
  criteria: Criterion[];
};

const round = (n: number) => Math.round(n * 10) / 10;

/**
 * "safe zone": no text, logo, chip, stat or CTA may enter an area LinkedIn hides
 * (desktop photo, mobile photo, mobile side crops) or leave the canvas.
 * Hard rule → any intrusion scores 0 (failing); a clean layout scores 100.
 */
export function safeZoneCriterion(layout: LayoutReport): Criterion<SafeZoneIssue> {
  const issues: SafeZoneIssue[] = [];
  const worst = new Map<string, SafeZoneIssue>(); // one issue per (element, zone): deepest box wins

  const flag = (b: QaBox, zone: SafeZoneIssue["zone"], zoneLabel: string, depth: number) => {
    if (depth <= SAFE_ZONE_TOLERANCE_PX) return;
    const key = `${b.id}|${zone}`;
    const prev = worst.get(key);
    if (prev && prev.depth >= depth) return;
    worst.set(key, {
      element: b.id, role: b.role, text: b.text, zone, zoneLabel, depth: round(depth),
      box: { x: round(b.x), y: round(b.y), w: round(b.w), h: round(b.h) },
    });
  };

  for (const b of layout.boxes) {
    for (const z of HIDDEN_ZONES) flag(b, z.id, z.label, intrusionDepth(b, z));
    const off = Math.max(-b.x, -b.y, b.x + b.w - BANNER_W, b.y + b.h - BANNER_H, 0);
    flag(b, "off-canvas", "Outside the canvas", off);
  }
  issues.push(...worst.values());

  const elements = new Set(issues.map((i) => i.element));
  return {
    id: "safe-zone",
    label: "Safe zone (profile photo + mobile crop)",
    score: issues.length ? 0 : 100,
    pass: issues.length === 0,
    summary: issues.length
      ? `${elements.size} element(s) hidden on LinkedIn: ` +
        [...elements].map((e) => {
          const zs = issues.filter((i) => i.element === e).map((i) => i.zone);
          return `${e} → ${zs.join(", ")}`;
        }).join("; ")
      : `all ${new Set(layout.boxes.map((b) => b.id)).size} text/logo elements clear of hidden zones`,
    issues,
  };
}

export function reviewLayout(layout: LayoutReport): ArtDirectorReview {
  const criteria: Criterion[] = [safeZoneCriterion(layout)];
  return {
    pass: criteria.every((c) => c.pass),
    score: Math.round(criteria.reduce((s, c) => s + c.score, 0) / criteria.length),
    criteria,
  };
}
