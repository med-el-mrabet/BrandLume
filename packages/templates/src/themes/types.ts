import type { LightingRanges } from "../lighting/engine";

/**
 * A theme is the entire "look" of a style preset. Templates read ONLY from
 * these tokens, so a new style is a new token file, not new layout code.
 */
export type Theme = {
  id: string;
  name: string;
  description: string;
  goodFor: string[];

  colors: {
    /** Deep base, top-left → bottom-right. */
    baseFrom: string;
    baseTo: string;
    /** Main soft glow. */
    glow: string;
    /** Secondary, cooler/warmer glow for depth. */
    glow2: string;
    /** The ONE accent colour: accent word, chips dot, CTA. */
    accent: string;
    /** Lighter end of the accent, used in the accent-word gradient. */
    accentLight: string;
    /** Text on accent backgrounds (CTA). */
    onAccent: string;
    text: string;
    textMuted: string;
    textSubtle: string;
  };

  fonts: {
    /** CSS font-family for the heavy sans. */
    sans: string;
    /** CSS font-family for the italic serif accent word. */
    serif: string;
    headlineWeight: number;
    /** em */
    headlineTracking: number;
    /** Optional Arabic overrides; defaults in typography.ts (ARABIC_FONTS). */
    arabic?: Partial<{ display: string; displayWeight: number; accent: string; accentWeight: number; body: string }>;
  };

  /**
   * Seeded lighting: allowed range per parameter + the canonical default.
   * See packages/templates/src/lighting/engine.ts.
   */
  lighting: LightingRanges;

  glass: {
    fill: string;
    border: string;
    blur: number;
  };
};
