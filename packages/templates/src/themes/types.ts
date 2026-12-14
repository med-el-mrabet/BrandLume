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
    /** Hot core of the light band / diagonal streak (the brightest light in the scene). */
    streak: string;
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
  };

  effects: {
    /** Diagonal light streak. */
    beam: { angle: number; opacity: number; x: number; width: number };
    /** Wide soft light band (the dominant light shape). */
    band: { angle: number; opacity: number; x: number; width: number };
    /** Opacity of the ambient light field behind the text column. */
    field: number;
    /** Glow centre as % of canvas. */
    glowPos: { x: number; y: number; size: number };
    glow2Pos: { x: number; y: number; size: number };
    /** 0–1 darkness of edge vignette. */
    vignette: number;
    /** 0–1 film grain opacity (keep 0.02–0.05). */
    grain: number;
    /** Faint dot-grid overlay opacity, 0 to disable. */
    grid: number;
    /** Edge the diagonal light enters from. Default "bottom". */
    lightFrom?: "bottom" | "top";
  };

  glass: {
    fill: string;
    border: string;
    blur: number;
  };
};
