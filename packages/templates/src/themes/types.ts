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
  /** "dark" = light text on a deep base; "light" = dark text on a pale base (lighting inverts). */
  polarity: "dark" | "light";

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
    /**
     * The HIGHER-CONTRAST end of the accent (accent-word gradient, "+N", small accent text):
     * lighter than `accent` on dark styles, deeper than it on light styles.
     */
    accentLight: string;
    /** Text on accent backgrounds (CTA). */
    onAccent: string;
    text: string;
    textMuted: string;
    textSubtle: string;
  };

  fonts: {
    /** CSS font-family for the heavy sans (body; and headline unless `display` is set). */
    sans: string;
    /** CSS font-family for the headline when it differs from the body (serif-led / condensed voices). */
    display?: string;
    /** CSS font-family for the italic serif accent word. */
    serif: string;
    headlineWeight: number;
    /** Optical kerning (em) before closing "." / "," in the headline (from the headline face). */
    punctKern?: number;
    /** em */
    headlineTracking: number;
    /** Headline line-height (default 1.02). */
    lineHeight?: number;
    /** Condensed display voices: headline in capitals. */
    uppercase?: boolean;
    /** Headline max fitted size, px (default 78). */
    maxSize?: number;
    /** Accent word: italic serif (default) or the headline face in the accent colour only. */
    accentMode?: "serif-italic" | "colour";
    /** Accent size relative to the headline (default 1.1). */
    accentScale?: number;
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

  /** Chip look: frosted glass pill, thin outline, or soft tinted fill. */
  chip: "glass" | "outline" | "soft";
  /** Background texture drawn by the lighting layer. */
  texture: { grid: "dots" | "lines" | "none" };
  /**
   * Signature details that make a style recognisable beyond colour:
   *   accentMark "pill"      — a glass highlight pill behind the accent word (Periwinkle Glass);
   *   accentMark "underline" — a hand-drawn accent swoosh under it (Emerald Capital);
   *   labelTag               — eyebrow/role as a solid accent tag instead of a label (Gold Prestige);
   *   chipsBar               — chips grouped in ONE glass bar with dividers (Crimson Grid).
   */
  accentMark?: "pill" | "underline";
  labelTag?: boolean;
  chipsBar?: boolean;
  /** Style-specific decor (resolved from the pack + spec.decor), drawn behind the content. */
  special?: { kind: import("../../styles/types").SpecialDecor; intensity: number };
};
