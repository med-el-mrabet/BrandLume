/**
 * Font registry: every face a banner may use (~20, all free for commercial use).
 * Single source for: style-pack voices, the Advanced font list, the app's font loader
 * (apps/web/src/app/fonts.ts must expose each `cssVar`) and the renderer's typography check
 * (`DESIGN_FONT_FAMILIES` = the real family names in the font files).
 *
 * Licences: Google Fonts (SIL OFL) unless noted; Fontshare faces = ITF Free Font License
 * (commercial use + self-hosting allowed, see apps/web/src/app/fonts/FONTSHARE-FFL.txt).
 */
export type FontRole = "sans" | "display" | "serif";

export type FontDef = {
  /** Real family name (name table) — what the renderer's fallback check sees. */
  family: string;
  /** Optical kerning (em) for a closing "." or "," in tight headlines: some faces leave a visible gap. */
  punctKern?: number;
  /** CSS variable set by apps/web/src/app/fonts.ts. */
  cssVar: string;
  role: FontRole;
  /** Plain-language label for the Advanced font list. */
  label: string;
  /** Weight range the loaded file supports (voices are clamped into it). */
  weights: [number, number];
  /** Serif faces used for the accent word must have a true italic. */
  italic: boolean;
  source: "google" | "fontshare";
};

const FALLBACK: Record<FontRole, string> = {
  sans: "system-ui, sans-serif",
  display: "Impact, system-ui, sans-serif",
  serif: "Georgia, serif",
};

export const FONTS = {
  // ── Sans (headline + body) ─────────────────────────────────────
  geist: { family: "Geist", cssVar: "--font-geist", role: "sans", label: "Geist", weights: [400, 800], italic: false, source: "google" },
  inter: { family: "Inter", cssVar: "--font-inter", role: "sans", label: "Inter", weights: [400, 800], italic: false, source: "google" },
  "inter-tight": { family: "Inter Tight", cssVar: "--font-inter-tight", role: "sans", label: "Inter Tight", weights: [400, 800], italic: false, source: "google" },
  manrope: { family: "Manrope", cssVar: "--font-manrope", role: "sans", label: "Manrope", weights: [400, 800], italic: false, source: "google" },
  "general-sans": { family: "General Sans", cssVar: "--font-general-sans", role: "sans", label: "General Sans", weights: [400, 700], italic: false, source: "fontshare" },
  satoshi: { family: "Satoshi", cssVar: "--font-satoshi", role: "sans", label: "Satoshi", weights: [400, 900], italic: false, source: "fontshare" },
  "dm-sans": { family: "DM Sans", cssVar: "--font-dm-sans", role: "sans", label: "DM Sans", weights: [400, 800], italic: false, source: "google" },
  "plus-jakarta": { punctKern: -0.09, family: "Plus Jakarta Sans", cssVar: "--font-plus-jakarta", role: "sans", label: "Plus Jakarta Sans", weights: [400, 800], italic: false, source: "google" },
  "space-grotesk": { family: "Space Grotesk", cssVar: "--font-space-grotesk", role: "sans", label: "Space Grotesk", weights: [400, 700], italic: false, source: "google" },
  sora: { family: "Sora", cssVar: "--font-sora", role: "sans", label: "Sora", weights: [400, 800], italic: false, source: "google" },
  outfit: { family: "Outfit", cssVar: "--font-outfit", role: "sans", label: "Outfit", weights: [400, 800], italic: false, source: "google" },
  bricolage: { family: "Bricolage Grotesque", cssVar: "--font-bricolage", role: "sans", label: "Bricolage Grotesque", weights: [400, 800], italic: false, source: "google" },
  // ── Condensed display (caps headlines) ─────────────────────────
  "big-shoulders": { family: "Big Shoulders", cssVar: "--font-big-shoulders", role: "display", label: "Big Shoulders", weights: [400, 900], italic: false, source: "google" },
  anton: { family: "Anton", cssVar: "--font-anton", role: "display", label: "Anton", weights: [400, 400], italic: false, source: "google" },
  // ── Serif (accent word, editorial headlines) ───────────────────
  "instrument-serif": { family: "Instrument Serif", cssVar: "--font-instrument-serif", role: "serif", label: "Instrument Serif", weights: [400, 400], italic: true, source: "google" },
  playfair: { family: "Playfair Display", cssVar: "--font-playfair", role: "serif", label: "Playfair Display", weights: [400, 700], italic: true, source: "google" },
  "dm-serif": { family: "DM Serif Display", cssVar: "--font-dm-serif", role: "serif", label: "DM Serif Display", weights: [400, 400], italic: true, source: "google" },
  fraunces: { family: "Fraunces", cssVar: "--font-fraunces", role: "serif", label: "Fraunces", weights: [400, 700], italic: true, source: "google" },
  cormorant: { family: "Cormorant Garamond", cssVar: "--font-cormorant", role: "serif", label: "Cormorant Garamond", weights: [400, 700], italic: true, source: "google" },
  newsreader: { family: "Newsreader", cssVar: "--font-newsreader", role: "serif", label: "Newsreader", weights: [400, 700], italic: true, source: "google" },
} as const satisfies Record<string, FontDef>;

export type FontId = keyof typeof FONTS;
export const FONT_IDS = Object.keys(FONTS) as [FontId, ...FontId[]];
export const SANS_FONT_IDS = FONT_IDS.filter((id) => FONTS[id].role !== "serif");
export const SERIF_FONT_IDS = FONT_IDS.filter((id) => FONTS[id].role === "serif");

/** CSS font-family stack for a registered font. */
export function fontStack(id: FontId): string {
  const f: FontDef = FONTS[id];
  return `var(${f.cssVar}), ${FALLBACK[f.role]}`;
}

/** Clamp a requested weight into what the font file provides. */
export function fontWeight(id: FontId, w: number): number {
  const [lo, hi] = (FONTS[id] as FontDef).weights;
  return Math.min(hi, Math.max(lo, w));
}

/** Every real family a banner may render with (Latin registry + Arabic faces in typography.ts). */
export const DESIGN_FONT_FAMILIES: string[] = [
  ...new Set(Object.values(FONTS).map((f) => f.family)),
  "Alexandria", "Aref Ruqaa", "IBM Plex Sans Arabic",
];
