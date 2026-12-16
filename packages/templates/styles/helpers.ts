import { generateColors, hexToHsl, hexToRgb, hslToHex, type BrandPalette } from "../src/themes/generator";
import type { PackPalette, Polarity, Text2, ThemeColors } from "./types";

/** The style's own, hand-tuned colourway. */
export function ownPalette(id: string, name: Text2, colors: ThemeColors): PackPalette {
  return { id, name, colors, swatch: [colors.baseFrom, colors.glow, colors.accent] };
}

/**
 * A colourway derived through the theme generator from the style's own colours, so it inherits
 * the style's light levels (contrast proven by construction, re-checked by pnpm test:styles).
 * `tweak` patches individual tokens after generation (hand finishing).
 */
export function derivedPalette(
  id: string, name: Text2, own: ThemeColors, polarity: Polarity, seed: BrandPalette, tweak: Partial<ThemeColors> = {},
): PackPalette {
  const { contrast: _c, ...colors } = generateColors(seed, { polarity, ref: own });
  const out = { ...colors, ...tweak };
  return { id, name, colors: out, swatch: [out.baseFrom, out.glow, out.accent] };
}

/**
 * A colourway made by shifting the style's OWN colours in HSL (hue°, saturation and lightness
 * points): keeps the style's exact structure and brightness family — for bright mid-tone styles
 * the generator (which caps lit levels for dark bases) would turn dark. Re-checked by test:styles.
 */
export function shiftedPalette(
  id: string, name: Text2, own: ThemeColors, shift: { h?: number; s?: number; l?: number }, tweak: Partial<ThemeColors> = {},
): PackPalette {
  const move = (hex: string) => {
    const c = hexToHsl(hex);
    return hslToHex({ h: (c.h + (shift.h ?? 0) + 360) % 360, s: clamp(c.s + (shift.s ?? 0)), l: clamp(c.l + (shift.l ?? 0)) });
  };
  const moveAny = (v: string) => {
    if (/^#[0-9a-f]{6}$/i.test(v)) return move(v);
    const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(v);
    if (!m) return v;
    const hex = `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
    const [r, g, b] = hexToRgb(move(hex));
    return `rgba(${r}, ${g}, ${b}, ${m[4]})`;
  };
  const colors = Object.fromEntries(Object.entries(own).map(([k, v]) => [k, moveAny(v)])) as ThemeColors;
  const out = { ...colors, ...tweak };
  return { id, name, colors: out, swatch: [out.baseFrom, out.glow, out.accent] };
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));
