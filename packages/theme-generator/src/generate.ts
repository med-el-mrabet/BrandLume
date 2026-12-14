import { themeTokens, type Theme, type ThemeTokens } from "@banner/templates";
import {
  clampChroma, contrast, hexToOklch, hueDelta, maxChroma, mixOklab, oklchToHex, oklchToRgb, over,
  parseCssColor, wrapHue, type Oklch, type Rgb,
} from "./color";
import { analyzePalette, type BrandAnalysis, type HueFamily, type Swatch } from "./palette";

/** WCAG AA. Normal text 4.5:1; large text (≥ 24px, or ≥ 18.66px bold) 3:1. */
export const AA_TEXT = 4.5;
export const AA_LARGE = 3;

export type ContrastCheck = {
  token: keyof ThemeTokens; against: string; ratio: number; required: number; pass: boolean;
};

export type GeneratedTheme = {
  preset: string;
  mode: "brand" | "neutral";
  brand: BrandAnalysis;
  tokens: ThemeTokens;
  checks: ContrastCheck[];
  /** Human-readable notes on every rule that fired (neon taming, lightness fixes…). */
  notes: string[];
};

/* Structural tokens: L and C come from the preset, H from the brand. */
const STRUCTURAL = ["bgDeep", "bgMid", "glow", "glow2", "streak", "accent", "accentLight"] as const;
type Structural = (typeof STRUCTURAL)[number];
/** Tokens that are light sources; they may get brighter to reach their chroma (see `lift`). */
const LUMINOUS = new Set<Structural>(["glow", "glow2", "streak", "accent", "accentLight"]);

/** Brand chroma at/above which the preset's own chroma is used unchanged. */
const FULL_CHROMA = 0.13;
/**
 * Hue-aware comfort limits. Saturated darks only read as "rich" for cool hues (navy, teal,
 * indigo); orange/yellow darks turn brown and green darks turn "forest/Christmas". The eye is
 * also most sensitive to green/yellow light, so those glows get the lowest ceiling.
 */
const COMFORT: Record<HueFamily, { luminous: number; base: number }> = {
  blue: { luminous: 1, base: 1 }, violet: { luminous: 1, base: 1 }, cyan: { luminous: 0.2, base: 1 },
  magenta: { luminous: 0.2, base: 0.8 }, red: { luminous: 0.2, base: 0.85 },
  orange: { luminous: 0.2, base: 0.6 }, yellow: { luminous: 0.16, base: 0.55 }, green: { luminous: 0.16, base: 0.6 },
};

/**
 * Brand colours + a style preset → the full token set.
 *
 * The preset's STRUCTURE is kept: every token keeps the preset's lightness and (scaled) chroma,
 * and its hue offset from the preset accent; only the hue is swapped for the brand's.
 * Then every text token is pushed to WCAG AA by moving OKLCH lightness only.
 */
export function generateTheme(preset: Theme, colors: (Swatch | string)[] | BrandAnalysis): GeneratedTheme {
  const brand = Array.isArray(colors) ? analyzePalette(colors) : colors;
  const notes: string[] = [];
  const P = themeTokens(preset);
  const p = Object.fromEntries(STRUCTURAL.map((k) => [k, hexToOklch(P[k])])) as Record<Structural, Oklch>;
  const anchorHue = p.accent.h;

  const neutral = brand.kind === "neutral" || !brand.primary;
  const family: HueFamily | null = neutral ? null : brand.family;
  const hue = neutral ? anchorHue : brand.primary!.h;
  if (neutral) notes.push("no brand hue (black/white/grey palette) → neutral variant of the preset");

  // How colourful the theme may be, relative to the preset.
  let factor = neutral ? 0.12 : Math.min(1, Math.max(0.4, brand.primary!.c / FULL_CHROMA));
  if (brand.neon) { factor *= 0.8; notes.push(`neon brand colour (C ${brand.primary!.c.toFixed(3)}) → chroma tamed`); }
  const comfort = family ? COMFORT[family] : { luminous: 1, base: 1 };
  if (comfort.base < 1) notes.push(`${family} hue → base chroma ×${comfort.base} (keeps dark bases from going brown/forest)`);

  const out = {} as Record<Structural, Oklch>;
  for (const k of STRUCTURAL) {
    const src = p[k];
    // Preserve the preset's hue relationships (e.g. a slightly cooler secondary glow), bounded.
    const offset = src.c < 0.02 ? 0 : Math.max(-30, Math.min(30, hueDelta(anchorHue, src.h)));
    const h = wrapHue(hue + offset);
    let c: number;
    if (LUMINOUS.has(k)) {
      c = Math.min(src.c * factor, comfort.luminous);
    } else {
      // Bases: keep the preset's *relative* chroma (share of what this hue can hold at this
      // lightness). Absolute chroma would just be gamut-clipped and ignore the comfort factor.
      const rel = src.c / Math.max(1e-6, maxChroma(src.l, src.h));
      c = Math.min(1, rel) * maxChroma(src.l, h) * factor * comfort.base;
    }
    out[k] = { l: src.l, c, h };
  }

  if (neutral) {
    // Platinum / champagne accent: the italic serif word stays distinct by lightness, not hue.
    out.accent = { l: 0.84, c: 0.03, h: anchorHue };
    out.accentLight = { l: 0.96, c: 0.012, h: anchorHue };
    out.streak = { l: 0.95, c: 0.015, h: anchorHue };
  } else {
    // Accent leans toward the brand's own lightness, so it is recognisably *their* colour.
    const b = brand.primary!;
    const shift = Math.max(-0.06, Math.min(0.12, (b.l - p.accent.l) * 0.4));
    out.accent.l += shift;
    out.accentLight.l = Math.min(0.97, out.accentLight.l + shift * 0.5);
  }

  // Light sources: if this hue can't carry the chroma at the preset's lightness (dark yellow =
  // olive), let it get brighter rather than greyer. Bases are never lifted (they stay deep).
  for (const k of STRUCTURAL) {
    if (LUMINOUS.has(k)) out[k] = lift(out[k]);
    out[k] = clampChroma(out[k]);
  }

  // Text: near-white tinted with the brand hue. Red/green tints are kept very low so body
  // text never reads as "error red" / "success green".
  const tintC = neutral ? 0.006 : family === "red" || family === "green" ? 0.006 : 0.014;
  const text = {
    textPrimary: clampChroma({ l: 0.975, c: tintC, h: hue }),
    textMuted: clampChroma({ l: 0.87, c: tintC * 1.6, h: hue }),
    textSubtle: clampChroma({ l: 0.78, c: tintC * 2, h: hue }),
  };

  // Glass: the preset's alpha, tinted with the brand hue.
  const fillA = alphaOf(P.chipBg), borderA = alphaOf(P.chipBorder);
  const glassRgb = oklchToRgb({ l: 0.97, c: neutral ? 0.004 : 0.018, h: hue });
  const chipBg = rgba(glassRgb, fillA);
  const chipBorder = rgba(glassRgb, borderA);

  /* ── Contrast (AA), lightness only ───────────────────────── */
  // Worst-case backdrop behind the text column: the mid base lit by the ambient glow field.
  const backdrop = oklchToRgb(mixOklab(out.bgMid, out.glow, 0.4));
  const chipBackdrop = over(glassRgb, fillA, backdrop);
  const checks: ContrastCheck[] = [];
  const fix = (name: keyof ThemeTokens, c: Oklch, bgs: [string, Rgb][], required: number, dir: 1 | -1) => {
    const before = c.l;
    const res = ensureContrast(c, bgs.map((b) => b[1]), required, dir);
    if (Math.abs(res.l - before) > 0.004) {
      notes.push(`${name}: L ${before.toFixed(3)} → ${res.l.toFixed(3)} for ${required}:1 (hue kept)`);
    }
    return res;
  };

  for (const k of ["textPrimary", "textMuted", "textSubtle"] as const) {
    text[k] = fix(k, text[k], [["backdrop", backdrop], ["chip", chipBackdrop]], AA_TEXT, 1);
  }
  // Accent word is headline-size (large text) → 3:1. Red/green need 4.5:1: lightness contrast is
  // all a colour-blind viewer gets, so the accent must separate from the base by lightness alone.
  const accentReq = family === "red" || family === "green" ? AA_TEXT : AA_LARGE;
  out.accent = fix("accent", out.accent, [["backdrop", backdrop]], accentReq, 1);
  // accentLight colours small text ("+50") → 4.5:1.
  out.accentLight = fix("accentLight", out.accentLight, [["backdrop", backdrop]], AA_TEXT, 1);

  // CTA: dark label on the accent pill (and the accentLight arrow on the dark disc).
  let onAccent = clampChroma({ l: 0.2, c: Math.min(0.05, out.accent.c * 0.4), h: out.accent.h });
  onAccent = fix("onAccent", onAccent, [["accent", oklchToRgb(out.accent)], ["accentLight", oklchToRgb(out.accentLight)]], AA_TEXT, -1);
  if (contrast(oklchToRgb(onAccent), oklchToRgb(out.accent)) < AA_TEXT) {
    // Label is already as dark as it goes: brighten the pill instead.
    out.accent = fix("accent", out.accent, [["onAccent", oklchToRgb(onAccent)]], AA_TEXT, 1);
  }

  const tokens: ThemeTokens = {
    bgDeep: oklchToHex(out.bgDeep),
    bgMid: oklchToHex(out.bgMid),
    glow: oklchToHex(out.glow),
    glow2: oklchToHex(out.glow2),
    streak: oklchToHex(out.streak),
    accent: oklchToHex(out.accent),
    accentLight: oklchToHex(out.accentLight),
    onAccent: oklchToHex(onAccent),
    textPrimary: oklchToHex(text.textPrimary),
    textMuted: oklchToHex(text.textMuted),
    textSubtle: oklchToHex(text.textSubtle),
    chipBg,
    chipBorder,
  };

  // Final report, computed from the rounded hex values that actually ship.
  const rgb = (k: keyof ThemeTokens) => parseCssColor(tokens[k])!;
  const add = (token: keyof ThemeTokens, against: string, bg: Rgb, required: number) => {
    const ratio = contrast(rgb(token), bg);
    checks.push({ token, against, ratio: +ratio.toFixed(2), required, pass: ratio >= required - 1e-9 });
  };
  for (const k of ["textPrimary", "textMuted", "textSubtle"] as const) {
    add(k, "backdrop", backdrop, AA_TEXT);
    add(k, "chip", chipBackdrop, AA_TEXT);
  }
  add("accent", "backdrop", backdrop, accentReq);
  add("accentLight", "backdrop", backdrop, AA_TEXT);
  add("onAccent", "accent", rgb("accent"), AA_TEXT);
  add("onAccent", "accentLight", rgb("accentLight"), AA_TEXT);

  return { preset: preset.id, mode: neutral ? "neutral" : "brand", brand, tokens, checks, notes };
}

/** Brighten a light-source colour until its hue can hold ≥ 75% of the wanted chroma (max +0.18 L). */
function lift(c: Oklch): Oklch {
  if (c.c < 0.03) return c;
  let l = c.l;
  while (maxChroma(l, c.h) < c.c * 0.75 && l < Math.min(0.95, c.l + 0.18)) l += 0.01;
  return { ...c, l };
}

/**
 * Move lightness (only) in `dir` until `fg` reaches `ratio` against every background.
 * Chroma is re-fitted to the gamut at each step; hue is never touched.
 */
export function ensureContrast(fg: Oklch, bgs: Rgb[], ratio: number, dir: 1 | -1): Oklch {
  let c = clampChroma(fg);
  const ok = (x: Oklch) => bgs.every((bg) => contrast(oklchToRgb(x), bg) >= ratio + 0.02);
  while (!ok(c) && (dir > 0 ? c.l < 1 : c.l > 0)) {
    c = clampChroma({ ...c, c: fg.c, l: Math.min(1, Math.max(0, c.l + 0.005 * dir)) });
  }
  return c;
}

function alphaOf(css: string): number {
  const m = css.match(/rgba\([^)]*,\s*([\d.]+)\s*\)$/);
  return m ? parseFloat(m[1]) : 1;
}

function rgba({ r, g, b }: Rgb, a: number): string {
  const x = (v: number) => Math.round(v * 255);
  return `rgba(${x(r)}, ${x(g)}, ${x(b)}, ${+a.toFixed(3)})`;
}
