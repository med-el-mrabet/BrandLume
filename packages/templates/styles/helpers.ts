import { generateColors, type BrandPalette } from "../src/themes/generator";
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
