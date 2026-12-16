/**
 * Theme generator: two brand colours → a full, rule-compliant Theme.
 *
 * The preset supplies the lighting recipe (effects, glass); the generator only recolours it,
 * so a brand theme can never break the hard design rules:
 *  - base is pushed DEEP (lighting, not flat colour) whatever lightness the brand colour has;
 *  - accent is lifted until it has ≥ 4.5:1 contrast on the base (accent word, chip dots, CTA);
 *  - text is near-white tinted towards the base hue.
 */
import type { Theme } from "./types";
import { fontStack, SANS_FONT_IDS, SERIF_FONT_IDS, type FontId } from "../../styles/fonts";

export type BrandPalette = { base: string; accent: string };
export type SansFontId = Exclude<FontId, "instrument-serif" | "playfair" | "dm-serif" | "fraunces" | "cormorant" | "newsreader">;
export type SerifFontId = Extract<FontId, "instrument-serif" | "playfair" | "dm-serif" | "fraunces" | "cormorant" | "newsreader">;
export type FontPair = { sans: SansFontId; serif: SerifFontId };

type Hsl = { h: number; s: number; l: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`invalid hex colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
}

export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const S = clamp(s, 0, 100) / 100;
  const L = clamp(l, 0, 100) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

/** WCAG relative luminance. */
function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours (1–21). */
export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function rgba(hex: string, alpha: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Legacy name → stack map (Company-mode brand fonts); every registry font is accepted. */
export const FONT_STACKS = {
  sans: Object.fromEntries(SANS_FONT_IDS.map((id) => [id, fontStack(id)])) as Record<SansFontId, string>,
  serif: Object.fromEntries(SERIF_FONT_IDS.map((id) => [id, fontStack(id)])) as Record<SerifFontId, string>,
};

export type GeneratedColors = Theme["colors"];

/** Darkest-first: lower L until the colour's relative luminance is ≤ maxLum. */
function capLuminance(h: number, s: number, l: number, maxLum: number) {
  let hex = hslToHex({ h, s, l });
  while (luminance(hex) > maxLum && l > 1) hex = hslToHex({ h, s, l: (l -= 1) });
  return hex;
}

export function luminanceOf(hex: string) {
  return luminance(hex);
}

/** Lightest-first: raise L until the colour's relative luminance is ≥ minLum. */
function floorLuminance(h: number, s: number, l: number, minLum: number) {
  let hex = hslToHex({ h, s, l });
  while (luminance(hex) < minLum && l < 99) hex = hslToHex({ h, s, l: (l += 1) });
  return hex;
}

/** Midnight Glow's lit levels: the reference when a style gives none. */
const DARK_REF = { baseFrom: 0.004, baseTo: 0.016, glow: 0.14, glow2: 0.045 };

export type GenerateOptions = {
  polarity?: "dark" | "light";
  /**
   * The style's own colours: lit colours are capped at THEIR luminance (dark) or floored at it
   * (light), so a recoloured style keeps its light levels and its proven contrast.
   */
  ref?: Theme["colors"];
};

/** Pure colour derivation; exported so the UI can show swatches + contrast. */
export function generateColors(palette: BrandPalette, opts: GenerateOptions = {}): GeneratedColors & { contrast: number } {
  return opts.polarity === "light" ? generateLight(palette, opts.ref) : generateDark(palette, opts.ref);
}

function generateDark(palette: BrandPalette, ref?: Theme["colors"]): GeneratedColors & { contrast: number } {
  const base = hexToHsl(palette.base);
  const acc = hexToHsl(palette.accent);
  // Greys stay grey; anything with colour gets enough saturation to glow.
  const baseSat = base.s < 8 ? base.s : clamp(base.s, 55, 95);
  const accSat = acc.s < 8 ? acc.s : clamp(acc.s, 65, 100);
  const lv = ref
    ? {
      baseFrom: Math.max(0.002, luminance(ref.baseFrom)), baseTo: Math.max(0.006, luminance(ref.baseTo)),
      glow: Math.min(0.2, luminance(ref.glow)), glow2: Math.min(0.08, luminance(ref.glow2)),
    }
    : DARK_REF;

  // HSL lightness lies about brightness (green/yellow at L 50 % is far brighter than blue), so
  // the lit colours are capped by LUMINANCE at the style's levels: whatever the hue, the light
  // behind the headline stays dark enough for the text (art director "light-contrast").
  // Yellows, olives and limes can't be dark without turning khaki/brown ("swamp"). For them the
  // background is the style's own (or a deep warm neutral) and the brand lives in the accent.
  const muddy = baseSat >= 8 && base.h >= 38 && base.h <= 105;
  const baseFrom = muddy ? (ref?.baseFrom ?? capLuminance(30, 10, 5, lv.baseFrom)) : capLuminance(base.h, baseSat, 5, lv.baseFrom);
  const baseTo = muddy ? (ref?.baseTo ?? capLuminance(30, 10, 20, lv.baseTo)) : capLuminance(base.h, baseSat, 20, lv.baseTo);
  const glow = muddy ? (ref?.glow ?? capLuminance(30, 14, 52, lv.glow)) : capLuminance(base.h, clamp(baseSat + 10, 0, 100), 52, lv.glow);
  const glow2 = muddy ? (ref?.glow2 ?? capLuminance(30, 10, 36, lv.glow2)) : capLuminance(base.h, baseSat, 36, lv.glow2);

  // Lift the accent until it reads on the deep base (≥ 4.5:1 against the lighter end).
  let accL = clamp(acc.l, 55, 80);
  let accent = hslToHex({ h: acc.h, s: accSat, l: accL });
  while (contrastRatio(accent, baseTo) < 4.5 && accL < 92) accent = hslToHex({ h: acc.h, s: accSat, l: (accL += 2) });
  const accentLight = hslToHex({ h: acc.h, s: accSat, l: Math.max(88, accL + 10) });
  const onAccent = contrastRatio(accent, "#ffffff") >= 4.5 ? "#ffffff" : hslToHex({ h: acc.h, s: 60, l: 7 });

  const textHue = muddy ? hexToHsl(baseTo).h : base.h;
  const textSat = muddy ? Math.min(hexToHsl(baseTo).s, 60) : baseSat;
  const textBase = hslToHex({ h: textHue, s: Math.min(textSat, 80), l: 90 });
  return {
    baseFrom,
    baseTo,
    glow,
    glow2,
    accent,
    accentLight,
    onAccent,
    text: hslToHex({ h: textHue, s: Math.min(textSat, 100), l: 97.5 }),
    textMuted: rgba(textBase, 0.72),
    textSubtle: rgba(textBase, 0.52),
    contrast: Math.round(contrastRatio(accent, baseTo) * 10) / 10,
  };
}

/**
 * Light styles: a pale tinted base, soft tinted glows, near-black text tinted to the base hue,
 * and an accent DEEPENED until it has ≥ 4.5:1 on the base (accentLight = an even deeper end).
 */
function generateLight(palette: BrandPalette, ref?: Theme["colors"]): GeneratedColors & { contrast: number } {
  const base = hexToHsl(palette.base);
  const acc = hexToHsl(palette.accent);
  const baseSat = base.s < 8 ? base.s : clamp(base.s, 40, 90);
  const accSat = acc.s < 8 ? acc.s : clamp(acc.s, 60, 95);
  const lv = ref
    ? { baseFrom: luminance(ref.baseFrom), baseTo: luminance(ref.baseTo), glow: luminance(ref.glow), glow2: luminance(ref.glow2) }
    : { baseFrom: 0.95, baseTo: 0.78, glow: 0.5, glow2: 0.66 };

  const baseFrom = floorLuminance(base.h, Math.min(baseSat, 70), 96, lv.baseFrom);
  const baseTo = floorLuminance(base.h, baseSat, 86, lv.baseTo);
  const glow = floorLuminance(base.h, clamp(baseSat + 10, 0, 100), 70, lv.glow);
  const glow2 = floorLuminance(base.h, baseSat, 80, lv.glow2);

  let accL = clamp(acc.l, 25, 55);
  let accent = hslToHex({ h: acc.h, s: accSat, l: accL });
  while (contrastRatio(accent, baseTo) < 4.5 && accL > 8) accent = hslToHex({ h: acc.h, s: accSat, l: (accL -= 2) });
  const accentLight = hslToHex({ h: acc.h, s: accSat, l: Math.max(10, accL - 12) });
  const onAccent = contrastRatio(accent, "#ffffff") >= 4.5 ? "#ffffff" : hslToHex({ h: acc.h, s: 60, l: 8 });

  const ink = hslToHex({ h: base.h, s: Math.min(baseSat, 60), l: 11 });
  return {
    baseFrom,
    baseTo,
    glow,
    glow2,
    accent,
    accentLight,
    onAccent,
    text: ink,
    textMuted: rgba(ink, 0.7),
    textSubtle: rgba(ink, 0.56),
    contrast: Math.round(contrastRatio(accent, baseTo) * 10) / 10,
  };
}

/** Recolour a preset with a brand palette and/or font pair. */
export function generateTheme(preset: Theme, opts: { palette?: BrandPalette; fonts?: Partial<FontPair>; id?: string; name?: string }): Theme {
  let colors = preset.colors;
  if (opts.palette) {
    const { contrast: _c, ...generated } = generateColors(opts.palette, { polarity: preset.polarity, ref: preset.colors });
    colors = generated;
  }
  return {
    ...preset,
    id: opts.id ?? preset.id,
    name: opts.name ?? preset.name,
    colors,
    fonts: {
      ...preset.fonts,
      sans: opts.fonts?.sans ? FONT_STACKS.sans[opts.fonts.sans] : preset.fonts.sans,
      serif: opts.fonts?.serif ? FONT_STACKS.serif[opts.fonts.serif] : preset.fonts.serif,
    },
  };
}
