/**
 * Art director: scores a rendered banner against the hard design rules (CLAUDE.md).
 * Each rule is a criterion with a 0–100 score; the review passes only if every criterion passes.
 * Deterministic, measurement-based criteria live here; future criteria (e.g. a vision-model
 * critique) append to `criteria` with the same shape.
 */
import { BANNER_H, BANNER_W, hiddenZones, intrusionDepth, resolveTheme, type BannerSpec, type HiddenZone, type RequiredElement } from "@banner/templates";
import type { LayoutReport, QaBox, TextRun } from "./layout";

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
  /** Soft criteria only rank designs (e.g. picking the 3 best variants); they never fail a review. */
  soft?: boolean;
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

  // RTL banners target RTL profile UIs, where the photo sits bottom-RIGHT (mirrored zones).
  const zones = hiddenZones(layout.dir ?? "ltr");
  for (const b of layout.boxes) {
    for (const z of zones) flag(b, z.id, z.label, intrusionDepth(b, z));
    const off = Math.max(-b.x, -b.y, b.x + b.w - BANNER_W, b.y + b.h - BANNER_H, 0);
    flag(b, "off-canvas", "Outside the canvas", off);
  }
  issues.push(...worst.values());

  const elements = new Set(issues.map((i) => i.element));
  return {
    id: "safe-zone",
    label: `Safe zone (profile photo + mobile crop, ${layout.dir ?? "ltr"})`,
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

/** QA role the template gives each requirable element. */
const REQUIRED_ROLE: Record<RequiredElement, string> = { logo: "brand-logo" };

/**
 * "required elements": everything the brand lock requires (e.g. the company logo) must be
 * measured on the canvas, i.e. actually rendered (a logo that fails to load isn't measured).
 * Visibility on LinkedIn is covered by the safe-zone criterion, which measures the same boxes.
 */
export function requiredElementsCriterion(layout: LayoutReport, required: readonly RequiredElement[]): Criterion<{ element: RequiredElement }> {
  const missing = required.filter((r) => !layout.boxes.some((b) => b.role === REQUIRED_ROLE[r]));
  return {
    id: "required-elements",
    label: "Required brand elements",
    score: missing.length ? 0 : 100,
    pass: missing.length === 0,
    summary: required.length === 0
      ? "no brand requirements"
      : missing.length ? `missing: ${missing.join(", ")}` : `present: ${required.join(", ")}`,
    issues: missing.map((element) => ({ element })),
  };
}

/** Headline at the 78 px maximum scores 100, at the 34 px floor 0. Soft (ranking only). */
/**
 * Fitted headline size → 0–100. The target scales with the text column: with a photo the column
 * is 570 px wide instead of 730 (BannerMidnightGlow COL_LEFT_WITH_PHOTO), so the same words can
 * only reach ~61 px. 34 px (the fit floor) = 0 either way.
 */
export const HEADLINE_FULL_PX = { noPhoto: 78, photo: 61 } as const;
export function headlineScaleCriterion(layout: LayoutReport, spec?: Pick<BannerSpec, "photo">): Criterion {
  const size = layout.headlineSize;
  const full = spec?.photo ? HEADLINE_FULL_PX.photo : HEADLINE_FULL_PX.noPhoto;
  const score = size === undefined ? 50 : Math.round(Math.max(0, Math.min(1, (size - 34) / (full - 34))) * 100);
  return {
    id: "headline-scale",
    label: "Headline scale",
    score,
    pass: true,
    soft: true,
    summary: size === undefined ? "headline size not measured" : `headline fitted at ${size}px (full marks at ${full}px for this column)`,
    issues: [],
  };
}

/* ── Lighting ─────────────────────────────────────────────────── */

/** WCAG contrast thresholds against the brightest 5 % of the background behind the text. */
export const LIGHT_CONTRAST_MIN = { headline: 4.5, accent: 3 } as const;
/**
 * Photo zones: the light's hot spot must not sit under the profile photo. Fails when the
 * brightest 10 % of a photo zone reaches this fraction of the canvas' own peak light.
 */
export const PHOTO_ZONE_MAX_OF_PEAK = 0.75;

function hexLuminance(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export type LightContrastIssue = { element: string; role: string; contrast: number; min: number; bgP95: number };

/**
 * "light-contrast": the light must never sit behind the headline so that it hurts contrast.
 * Measured on the real pixels (content hidden): WCAG contrast of the headline colour vs the
 * p95 background luminance behind each headline line ≥ 4.5, accent word ≥ 3 (large serif).
 */
export function lightContrastCriterion(layout: LayoutReport, spec?: BannerSpec): Criterion<LightContrastIssue> {
  const light = layout.light;
  if (!light || !spec?.style) {
    return { id: "light-contrast", label: "Light vs headline contrast", score: 50, pass: true, summary: "not measured", issues: [] };
  }
  const colors = resolveTheme(spec).colors;
  const textL = { headline: hexLuminance(colors.text), accent: hexLuminance(colors.accent) } as const;
  const issues: LightContrastIssue[] = [];
  let worst = Infinity;
  for (const r of light.regions) {
    if (r.role !== "headline" && r.role !== "accent") continue;
    const min = LIGHT_CONTRAST_MIN[r.role];
    const c = contrast(textL[r.role], r.p95);
    worst = Math.min(worst, c / min);
    if (c < min) issues.push({ element: r.id, role: r.role, contrast: round(c), min, bgP95: round(r.p95 * 1000) / 1000 });
  }
  const measured = light.regions.filter((r) => r.role === "headline" || r.role === "accent");
  const detail = measured.map((r) => `${r.id} ${round(contrast(textL[r.role as "headline" | "accent"], r.p95))}:1`).join(", ");
  return {
    id: "light-contrast",
    label: "Light vs headline contrast",
    // Headroom above the threshold, capped: 2× the minimum (or more) = 100.
    score: issues.length ? 0 : Math.round(Math.min(1, (worst - 1) / 1) * 50 + 50),
    pass: issues.length === 0,
    summary: issues.length ? `low contrast: ${issues.map((i) => `${i.element} ${i.contrast}:1 < ${i.min}`).join("; ")}` : detail,
    issues,
  };
}

/* ── Typography ───────────────────────────────────────────────── */

/**
 * Real font families (name table) the templates may render with. Anything else in the browser's
 * font matching = a glyph fell back to a system font (missing glyph, font failed to load).
 */
export const DESIGN_FONTS = [
  "Geist", "Instrument Serif", "Inter", "Playfair Display", // Latin (Inter + Playfair = Company-mode brand fonts)
  "Alexandria", "Aref Ruqaa", "IBM Plex Sans Arabic", // Arabic
];
/** Ink may poke this far (px) past the line pitch / painted box before it's a defect. */
export const TYPO_TOLERANCE_PX = 1;

export type TypographyIssue = {
  check: "fallback-font" | "arabic-tracking" | "line-collision" | "clipped-glyphs";
  element: string;
  text: string;
  detail: string;
};

/**
 * "typography": shaping + legibility rules that matter most for Arabic, checked on every banner.
 *   fallback-font   — every glyph rendered by a design font (no silent system fallback);
 *   arabic-tracking — letter-spacing on Arabic text breaks the joins between letters → must be 0;
 *   line-collision  — in multi-line Arabic text, the ink of one line (descenders, dots, harakat)
 *                     must not reach into the next: ink ascent + descent ≤ line pitch;
 *   clipped-glyphs  — gradient text (background-clip: text) only paints inside its padding box;
 *                     ink outside it (dots, harakat, italic overhang) disappears.
 */
export function typographyCriterion(layout: LayoutReport): Criterion<TypographyIssue> {
  const runs: TextRun[] = layout.runs ?? [];
  const issues: TypographyIssue[] = [];
  const r1 = (n: number) => Math.round(n * 10) / 10;

  for (const run of runs) {
    // Static instances report "<Family> SemiBold" etc.: match by family prefix.
    const foreign = run.fonts.filter((f) => f.glyphs > 0 && !DESIGN_FONTS.some((d) => f.family === d || f.family.startsWith(`${d} `)));
    if (foreign.length) {
      issues.push({
        check: "fallback-font", element: run.owner, text: run.text,
        detail: `${foreign.map((f) => `${f.family} (${f.glyphs} glyphs)`).join(", ")} not in the design fonts`,
      });
    }
    if (run.arabic && Math.abs(run.letterSpacing) > 0.01) {
      issues.push({
        check: "arabic-tracking", element: run.owner, text: run.text,
        detail: `letter-spacing ${r1(run.letterSpacing)}px on Arabic text (breaks letter joining)`,
      });
    }
    const c = run.clipOverflow;
    if (c && Math.max(c.top, c.bottom, c.inline) > TYPO_TOLERANCE_PX) {
      issues.push({
        check: "clipped-glyphs", element: run.owner, text: run.text,
        detail: `gradient text clipped: top ${r1(c.top)}px, bottom ${r1(c.bottom)}px, inline ${r1(c.inline)}px`,
      });
    }
  }

  // Line collisions in multi-line Arabic text: for every pair of words that sit above each other
  // (horizontal overlap) on consecutive lines, the lower word's ink top must stay below the upper
  // word's ink bottom. Word boxes are conservative (a word's deepest dot may be at its other end).
  // Latin headlines are deliberately set tight and are not checked.
  let minGap = Infinity;
  for (const t of layout.lines ?? []) {
    if (!t.arabic) continue;
    for (let i = 0; i + 1 < t.lines.length; i++) {
      let gap = Infinity;
      for (const up of t.lines[i].words) {
        for (const lo of t.lines[i + 1].words) {
          if (Math.min(up.x1, lo.x1) - Math.max(up.x0, lo.x0) > 0) gap = Math.min(gap, lo.top - up.bottom);
        }
      }
      if (!Number.isFinite(gap)) continue;
      minGap = Math.min(minGap, gap);
      if (gap < -TYPO_TOLERANCE_PX) {
        issues.push({
          check: "line-collision", element: t.owner, text: `${t.lines[i].text} / ${t.lines[i + 1].text}`,
          detail: `line ${i + 1} ink overlaps line ${i + 2} by ${r1(-gap)}px (dots/harakat collide)`,
        });
      }
    }
  }

  // One issue per (check, element): the first is representative.
  const seen = new Set<string>();
  const unique = issues.filter((i) => !seen.has(`${i.check}|${i.element}`) && !!seen.add(`${i.check}|${i.element}`));
  issues.length = 0;
  issues.push(...unique);

  const arabicRuns = runs.filter((r) => r.arabic).length;
  return {
    id: "typography",
    label: "Typography (fonts, Arabic joining, line height, clipping)",
    score: Math.max(0, 100 - issues.length * 25),
    pass: issues.length === 0,
    summary: issues.length
      ? issues.map((i) => `${i.check}: ${i.element} — ${i.detail}`).join("; ")
      : `${runs.length} text runs clean${arabicRuns ? ` (${arabicRuns} Arabic: joined, no clipping${
        Number.isFinite(minGap) ? `, min line gap ${r1(minGap)}px` : ""})` : ""}`,
    issues,
  };
}

export type PhotoZoneLightIssue = { zone: string; p90: number; peak: number; ratio: number };

/** "light-photo-zone": the light's hot spot never sits inside a profile-photo zone. */
export function lightPhotoZoneCriterion(layout: LayoutReport): Criterion<PhotoZoneLightIssue> {
  const light = layout.light;
  if (!light) {
    return { id: "light-photo-zone", label: "Light clear of the profile photo", score: 50, pass: true, summary: "not measured", issues: [] };
  }
  const rows = light.zones.map((z) => ({ zone: z.id, p90: z.p90, peak: light.peak, ratio: z.p90 / Math.max(light.peak, 1e-6) }));
  const issues = rows.filter((r) => r.ratio >= PHOTO_ZONE_MAX_OF_PEAK).map((r) => ({ ...r, ratio: round(r.ratio * 100) / 100 }));
  const worst = Math.max(0, ...rows.map((r) => r.ratio));
  return {
    id: "light-photo-zone",
    label: "Light clear of the profile photo",
    score: issues.length ? 0 : Math.round((1 - worst) * 100),
    pass: issues.length === 0,
    summary: rows.map((r) => `${r.zone} ${Math.round(r.ratio * 100)}% of peak`).join(", "),
    issues,
  };
}

export function reviewLayout(layout: LayoutReport, spec?: Pick<BannerSpec, "brand">): ArtDirectorReview {
  const criteria: Criterion[] = [
    safeZoneCriterion(layout),
    requiredElementsCriterion(layout, spec?.brand?.required ?? []),
    headlineScaleCriterion(layout, spec as BannerSpec | undefined),
    lightContrastCriterion(layout, spec as BannerSpec | undefined),
    lightPhotoZoneCriterion(layout),
    typographyCriterion(layout),
  ];
  return {
    pass: criteria.every((c) => c.pass),
    score: Math.round(criteria.reduce((s, c) => s + c.score, 0) / criteria.length),
    criteria,
  };
}
