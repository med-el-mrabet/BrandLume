import type { Theme } from "./themes/types";
import { hasArabic, LANG_META, type Dir, type Lang } from "./i18n";

/**
 * Script-specific typography. Templates read type settings ONLY from here, so the Arabic rules
 * (no tracking, taller leading, contrasting accent face, clip-safe accent box) can't be forgotten
 * in one component. Fonts are loaded by apps/web/src/app/fonts.ts and exposed as CSS variables.
 */
export type ScriptTypography = {
  script: "latin" | "arabic";
  headline: {
    family: string;
    weight: number;
    /** em; MUST be 0 for Arabic (letter-spacing breaks the joins between letters). */
    tracking: number;
    lineHeight: number;
    maxSize: number;
    minSize: number;
    /** Condensed display voices set the headline in capitals (never Arabic). */
    transform: "uppercase" | "none";
  };
  /** The ONE accent word: italic serif in Latin, a contrasting calligraphic face in Arabic. */
  accent: {
    family: string;
    style: "normal" | "italic";
    weight: number;
    /** Size relative to the headline. */
    scale: number;
    tracking: number;
    /** Line-height of the accent span (Latin tucks it in; Arabic inherits the headline's). */
    lineHeight: number | "inherit";
    /**
     * Padding around the gradient-clipped accent (em). `background-clip: text` paints only inside
     * the padding box, so ascenders, descenders, dots and harakat outside it would vanish.
     */
    padBlock: number;
    /** Start side: italic descenders (p, f, j) hang left of the first letter. */
    padStart: number;
    padEnd: number;
    /** Net space after the accent word (em) = padEnd + the negative end margin. Default 0. */
    gapEnd?: number;
  };
  /** Subline, chips, stats, CTA, labels. */
  body: { family: string };
  subline: { size: number; lineHeight: number };
  /** Small labels (eyebrow, role pill, proof line). Arabic has no case: no uppercase, no tracking. */
  label: { size: number; tracking: number; transform: "uppercase" | "none" };
};

/** Arabic faces (Google Fonts, free for commercial use). Override per theme via `theme.fonts.arabic`. */
export const ARABIC_FONTS = {
  /** Display: geometric, very heavy weights, clean joins at large sizes. */
  display: "var(--font-ar-display), var(--font-ar-body), var(--font-geist), sans-serif",
  displayWeight: 700,
  /** Accent: Ruqaa calligraphy — the Arabic counterpart of the italic serif's hand-made contrast. */
  accent: "var(--font-ar-accent), var(--font-instrument-serif), serif",
  accentWeight: 700,
  /** Body/UI: IBM Plex Sans Arabic, made for screen text, pairs with Geist's Latin. */
  body: "var(--font-ar-body), var(--font-geist), sans-serif",
} as const;

export function scriptTypography(theme: Theme, lang: Lang): ScriptTypography {
  const f = theme.fonts;
  if (LANG_META[lang].script === "arabic") {
    const ar = { ...ARABIC_FONTS, ...f.arabic };
    return {
      script: "arabic",
      // 1.5: two lines of dots below + hamza/harakat above need the room (checked by the art director).
      headline: { family: ar.display, weight: ar.displayWeight, tracking: 0, lineHeight: 1.5, maxSize: 70, minSize: 32, transform: "none" },
      accent: {
        family: ar.accent, style: "normal", weight: ar.accentWeight, scale: 1.12, tracking: 0,
        lineHeight: "inherit", padBlock: 0.3, padStart: 0.06, padEnd: 0.06,
      },
      body: { family: ar.body },
      subline: { size: 22, lineHeight: 1.6 },
      label: { size: 19, tracking: 0, transform: "none" },
    };
  }
  const colourAccent = f.accentMode === "colour";
  return {
    script: "latin",
    headline: {
      family: f.display ?? f.sans, weight: f.headlineWeight, tracking: f.headlineTracking, lineHeight: f.lineHeight ?? 1.02,
      maxSize: f.maxSize ?? 78, minSize: f.uppercase ? 38 : 34, transform: f.uppercase ? "uppercase" : "none",
    },
    accent: colourAccent
      ? { family: f.display ?? f.sans, style: "normal", weight: f.headlineWeight, scale: f.accentScale ?? 1, tracking: f.headlineTracking, lineHeight: "inherit", padBlock: 0, padStart: 0.04, padEnd: 0.04 }
      : {
        family: f.serif, style: "italic", weight: 400, scale: f.accentScale ?? 1.1, tracking: -0.01,
        // Wide end padding: some italics (Newsreader, Fraunces) overhang far past their advance.
        lineHeight: 0.9, padBlock: 0, padStart: 0.24, padEnd: 0.22, gapEnd: 0.04,
      },
    body: { family: f.sans },
    // Supporting text is read at LinkedIn's 0.51 (desktop) scale: 23 px canvas ≈ 11.7 CSS px.
    subline: { size: 23, lineHeight: 1.34 },
    label: { size: 19, tracking: 0.12, transform: "uppercase" },
  };
}

/**
 * Direction for a short snippet that must not be reordered by its surroundings (chip, logo,
 * stat value): an English brand name inside Arabic text, "+40%" inside RTL, etc.
 */
export const isolateDir = (s: string): Dir => (hasArabic(s) ? "rtl" : "ltr");

/**
 * Language-specific micro-typography, applied at render time so authored/AI copy never has to
 * get invisible characters right:
 *   fr — narrow no-break space before ; ! ? and no-break space before : and inside « » (no orphaned
 *        punctuation at a line start);
 *   ar — Arabic comma/semicolon/question mark after Arabic words (، ؛ ؟).
 */
export function typeset<T extends string | undefined>(text: T, lang: Lang): T {
  if (!text) return text;
  if (lang === "fr") {
    return text
      .replace(/[ \u00A0\u202F]*([;!?])/g, (m, p, i) => (i === 0 ? m : `\u202F${p}`))
      .replace(/(\S)[ \u00A0]*:(?=\s|$)/g, "$1\u00A0:")
      .replace(/«[ \u00A0]*/g, "«\u00A0")
      .replace(/[ \u00A0]*»/g, "\u00A0»") as T;
  }
  if (lang === "ar") {
    return text.replace(/([\u0600-\u06FF])(\s*)([,;?])/g, (_, a, sp, p) => a + sp + ({ ",": "\u060C", ";": "\u061B", "?": "\u061F" } as Record<string, string>)[p]) as T;
  }
  return text;
}
