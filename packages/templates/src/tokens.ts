import { z } from "zod";
import type { Theme } from "./themes/types";

/** 6-digit hex: templates append 2-digit alpha suffixes to these (`${c.glow}66`). */
const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "expected #rrggbb");
/** Hex or rgba() — only plain colour syntax ever reaches a style attribute. */
const CssColor = z.string().regex(
  /^(#[0-9a-fA-F]{6}|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(,\s*[\d.]+\s*)?\))$/,
  "expected #rrggbb or rgba()",
);

/**
 * The colour token set a style is rendered with. A preset's own colours map onto these, and
 * @banner/theme-generator produces them for a brand (spec.palette).
 */
export const ThemeTokens = z.object({
  bgDeep: Hex,
  bgMid: Hex,
  glow: Hex,
  glow2: Hex,
  streak: Hex,
  accent: Hex,
  accentLight: Hex,
  onAccent: Hex,
  textPrimary: CssColor,
  textMuted: CssColor,
  textSubtle: CssColor,
  chipBg: CssColor,
  chipBorder: CssColor,
});
export type ThemeTokens = z.infer<typeof ThemeTokens>;

/** A preset's colours as tokens. */
export function themeTokens(theme: Theme): ThemeTokens {
  const c = theme.colors;
  return {
    bgDeep: c.baseFrom, bgMid: c.baseTo, glow: c.glow, glow2: c.glow2, streak: c.streak,
    accent: c.accent, accentLight: c.accentLight, onAccent: c.onAccent,
    textPrimary: c.text, textMuted: c.textMuted, textSubtle: c.textSubtle,
    chipBg: theme.glass.fill, chipBorder: theme.glass.border,
  };
}

/** Recolour a style: tokens replace every colour, everything else (light, layout, fonts) is kept. */
export function applyTokens(theme: Theme, t: ThemeTokens | undefined): Theme {
  if (!t) return theme;
  return {
    ...theme,
    colors: {
      baseFrom: t.bgDeep, baseTo: t.bgMid, glow: t.glow, glow2: t.glow2, streak: t.streak,
      accent: t.accent, accentLight: t.accentLight, onAccent: t.onAccent,
      text: t.textPrimary, textMuted: t.textMuted, textSubtle: t.textSubtle,
    },
    glass: { ...theme.glass, fill: t.chipBg, border: t.chipBorder },
  };
}
