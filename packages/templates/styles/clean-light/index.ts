import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#fbfcff",
  baseTo: "#d2dffb",
  glow: "#93b0ff",
  glow2: "#b5caff",
  accent: "#2450e0",
  // Light styles: the HIGHER-contrast end of the accent is the deeper one.
  accentLight: "#15339e",
  onAccent: "#ffffff",
  text: "#0b1533",
  textMuted: "rgba(11, 21, 51, 0.7)",
  textSubtle: "rgba(11, 21, 51, 0.58)",
};

/** White to soft blue, airy, with a mini dashboard card (reference: e-commerce / ads kits). */
export const cleanLight: StylePack = {
  id: "clean-light",
  name: "Clean Light",
  tagline: { en: "White to soft blue, airy and precise.", fr: "Du blanc au bleu tendre, aérien et précis." },
  polarity: "light",
  moods: ["calm"],
  industries: ["marketing", "ecommerce", "tech", "data", "creative"],
  idealFor: { en: "Marketing, e-commerce, ads", fr: "Marketing, e-commerce, publicité" },
  keywords: ["marketing", "growth", "ads", "ppc", "seo", "sea", "e-commerce", "ecommerce", "shopify", "performance", "acquisition", "media buyer", "brand", "content"],
  tokens: {
    glass: { fill: "rgba(255, 255, 255, 0.66)", border: "rgba(30, 50, 110, 0.12)", blur: 12 },
    chip: "glass",
    texture: { grid: "dots" },
  },
  palettes: [
    ownPalette("sky", { en: "Sky", fr: "Ciel" }, own),
    derivedPalette("mint", { en: "Mint", fr: "Menthe" }, own, "light", { base: "#10b981", accent: "#0f8a63" }),
    derivedPalette("lavender", { en: "Lavender", fr: "Lavande" }, own, "light", { base: "#7c5cff", accent: "#6d4bd8" }),
    derivedPalette("coral", { en: "Coral", fr: "Corail" }, own, "light", { base: "#ff8a65", accent: "#e0573a" }),
    derivedPalette("slate", { en: "Slate", fr: "Ardoise" }, own, "light", { base: "#64748b", accent: "#1e293b" }),
  ],
  voices: [
    { id: "modern", sans: "geist", serif: "instrument-serif", weight: 650, tracking: -0.045, accentScale: 1.12 },
    { id: "elegant", sans: "inter-tight", serif: "newsreader", weight: 560, tracking: -0.032, accentScale: 1.06 },
    { id: "bold", sans: "manrope", serif: "instrument-serif", weight: 800, tracking: -0.045, accentScale: 1.14 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["dashboard"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [100, 125], hueShift: [-5, 5], lightness: [0.98, 1.02] },
    glows: [
      { color: "glow", x: [18, 34], y: [96, 120], size: [900, 1150], intensity: [0.6, 0.82] },
      // Soft blue depth on the end side (reference: white → blue behind the text).
      { color: "glow2", x: [82, 98], y: [-30, 10], size: [760, 1000], intensity: [0.6, 0.85] },
    ],
    band: { x: [35, 41], angle: [-20, -12], width: [280, 400], intensity: [0.5, 0.7] },
    streaks: {
      count: [1, 2], x: [32, 35], angle: [-30, -21], width: [80, 116],
      softness: [0.9, 1.25], intensity: [0.4, 0.6], spacing: [5, 9],
    },
    field: [0.42, 0.6],
    vignette: [0.08, 0.16],
    grain: [0.02, 0.03],
    grid: [0.05, 0.08],
    defaults: {
      seed: null,
      base: { angle: 115, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 26, y: 110, size: 1020, intensity: 0.72 },
        { color: "glow2", x: 90, y: -10, size: 880, intensity: 0.72 },
      ],
      band: { x: 39, angle: -16, width: 340, intensity: 0.6 },
      streaks: [
        { x: 33, angle: -26, width: 100, softness: 1, intensity: 0.5, hero: true },
        { x: 40, angle: -29, width: 36, softness: 1, intensity: 0.18, hero: false },
      ],
      field: 0.5,
      vignette: 0.12,
      grain: 0.025,
      grid: 0.065,
    },
  },
};
