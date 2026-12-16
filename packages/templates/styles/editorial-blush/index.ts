import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#fffaf7",
  baseTo: "#f0c8c5",
  glow: "#f2a9ad",
  glow2: "#f7cbbd",
  accent: "#a3153d",
  // Light styles: the HIGHER-contrast end of the accent is the deeper one.
  accentLight: "#7a0e2c",
  onAccent: "#ffffff",
  text: "#2a0c14",
  textMuted: "rgba(42, 12, 20, 0.72)",
  textSubtle: "rgba(42, 12, 20, 0.6)",
};

/** Warm cream to blush, set like a magazine page (reference: coaching / wellness personal brands). */
export const editorialBlush: StylePack = {
  id: "editorial-blush",
  name: "Editorial Blush",
  tagline: { en: "Cream and blush, set like a magazine cover.", fr: "Crème et rose poudré, composé comme une couverture de magazine." },
  polarity: "light",
  moods: ["elegant", "calm", "luxury"],
  industries: ["coaching", "health", "creative", "hr", "education"],
  idealFor: { en: "Coaches, wellness, HR, speakers", fr: "Coachs, bien-être, RH, conférenciers" },
  keywords: ["coach", "wellness", "bien-être", "therapist", "thérapeute", "psychologue", "mindset", "hr", "rh", "people", "talent", "recruiter", "recruteur", "speaker", "conférencier", "author", "auteur", "beauty", "fashion", "mode", "nutrition"],
  tokens: {
    glass: { fill: "rgba(255, 255, 255, 0.62)", border: "rgba(120, 30, 50, 0.14)", blur: 12 },
    chip: "soft",
    texture: { grid: "none" },
  },
  palettes: [
    ownPalette("blush", { en: "Blush", fr: "Rose poudré" }, own),
    derivedPalette("sand", { en: "Sand", fr: "Sable" }, own, "light", { base: "#d6a46a", accent: "#8a4b12" }),
    derivedPalette("sage", { en: "Sage", fr: "Sauge" }, own, "light", { base: "#86a98a", accent: "#2f5d3a" }),
    derivedPalette("raspberry", { en: "Raspberry", fr: "Framboise" }, own, "light", { base: "#e0527d", accent: "#a10f45" }),
    derivedPalette("plum", { en: "Plum", fr: "Prune" }, own, "light", { base: "#c58bb6", accent: "#7a1858" }),
  ],
  voices: [
    // Signature: serif-led headline (Playfair roman + italic accent), sans body.
    { id: "elegant", sans: "inter-tight", display: "playfair", serif: "playfair", weight: 500, tracking: -0.02, lineHeight: 1.04, accentScale: 1 },
    { id: "modern", sans: "dm-sans", serif: "instrument-serif", weight: 650, tracking: -0.04, accentScale: 1.14 },
    { id: "bold", sans: "bricolage", serif: "cormorant", weight: 800, tracking: -0.04, accentScale: 1.2 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["editorial"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [100, 125], hueShift: [-4, 4], lightness: [0.98, 1.02] },
    glows: [
      { color: "glow", x: [18, 34], y: [96, 120], size: [880, 1120], intensity: [0.55, 0.78] },
      { color: "glow2", x: [82, 98], y: [-30, 10], size: [760, 1000], intensity: [0.55, 0.8] },
    ],
    band: { x: [35, 41], angle: [-20, -12], width: [280, 400], intensity: [0.45, 0.65] },
    streaks: {
      count: [1, 2], x: [32, 35], angle: [-30, -21], width: [80, 116],
      softness: [0.9, 1.25], intensity: [0.35, 0.55], spacing: [5, 9],
    },
    field: [0.4, 0.58],
    vignette: [0.06, 0.14],
    grain: [0.02, 0.03],
    grid: [0, 0],
    defaults: {
      seed: null,
      base: { angle: 115, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 26, y: 110, size: 1000, intensity: 0.66 },
        { color: "glow2", x: 90, y: -10, size: 880, intensity: 0.66 },
      ],
      band: { x: 39, angle: -16, width: 340, intensity: 0.55 },
      streaks: [{ x: 33, angle: -26, width: 100, softness: 1, intensity: 0.45, hero: true }],
      field: 0.48,
      vignette: 0.1,
      grain: 0.025,
      grid: 0,
    },
  },
};
