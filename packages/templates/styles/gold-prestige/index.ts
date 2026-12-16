import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  // Deep olive-gold, not black: the whole canvas reads gold (reference #13).
  baseFrom: "#0e0b04",
  baseTo: "#30250c",
  glow: "#b07d1f",
  glow2: "#5c4614",
  accent: "#e8c27a",
  accentLight: "#f8e7c0",
  onAccent: "#1a1206",
  text: "#fbf6ea",
  textMuted: "rgba(248, 238, 214, 0.72)",
  textSubtle: "rgba(244, 230, 200, 0.52)",
};

/** Black with soft golden light from above and floating particles (reference: attribution / prestige kits). */
export const goldPrestige: StylePack = {
  id: "gold-prestige",
  name: "Gold Prestige",
  tagline: { en: "Black and gold, soft light falling from above.", fr: "Noir et or, une lumière douce venue d'en haut." },
  polarity: "dark",
  moods: ["luxury", "elegant"],
  industries: ["coaching", "consulting", "finance", "legal"],
  idealFor: { en: "Coaching, consulting, finance", fr: "Coaching, conseil, finance" },
  keywords: ["coach", "consultant", "conseil", "advisor", "conseiller", "finance", "wealth", "patrimoine", "investment", "investissement", "partner", "associé", "ceo", "executive", "dirigeant", "mentor", "speaker"],
  tokens: {
    glass: { fill: "rgba(255, 246, 225, 0.055)", border: "rgba(248, 228, 180, 0.16)", blur: 14 },
    chip: "outline",
    texture: { grid: "none" },
    labelTag: true,
  },
  palettes: [
    ownPalette("champagne", { en: "Champagne", fr: "Champagne" }, own),
    derivedPalette("bronze", { en: "Bronze", fr: "Bronze" }, own, "dark", { base: "#6b3f1d", accent: "#e0a872" }),
    derivedPalette("rose-gold", { en: "Rose gold", fr: "Or rose" }, own, "dark", { base: "#7a3b3f", accent: "#f0b4a4" }),
    derivedPalette("antique", { en: "Antique gold", fr: "Or antique" }, own, "dark", { base: "#6b5a1e", accent: "#dcbc6a" }),
    derivedPalette("noir", { en: "Champagne noir", fr: "Champagne noir" }, own, "dark", { base: "#2e271a", accent: "#f1d9a0" }),
  ],
  voices: [
    { id: "elegant", sans: "manrope", serif: "playfair", weight: 700, tracking: -0.035, accentScale: 1.04 },
    { id: "modern", sans: "geist", serif: "instrument-serif", weight: 620, tracking: -0.04, accentScale: 1.12 },
    { id: "bold", sans: "satoshi", serif: "dm-serif", weight: 850, tracking: -0.04, accentScale: 1.02 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["particles"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    // Light falls from ABOVE (the beam mask and hotspot sit at the top edge).
    source: "top",
    base: { angle: [150, 175], hueShift: [-4, 4], lightness: [0.9, 1.1] },
    glows: [
      // Golden sky light above the gap between the photo and the text.
      { color: "glow", x: [28, 38], y: [-34, -16], size: [900, 1150], intensity: [0.7, 0.9] },
      // Dim warm floor bounce on the right.
      { color: "glow2", x: [80, 98], y: [112, 130], size: [700, 900], intensity: [0.35, 0.55] },
    ],
    band: { x: [33, 39], angle: [-24, -14], width: [300, 420], intensity: [0.3, 0.46] },
    streaks: {
      count: [2, 3], x: [32, 35], angle: [-30, -20], width: [80, 116],
      softness: [1, 1.4], intensity: [0.42, 0.58], spacing: [4, 7],
    },
    field: [0.24, 0.36],
    vignette: [0.68, 0.8],
    grain: [0.04, 0.052],
    grid: [0, 0],
    defaults: {
      seed: null,
      source: "top",
      base: { angle: 162, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 33, y: -24, size: 1020, intensity: 0.8 },
        { color: "glow2", x: 90, y: 120, size: 800, intensity: 0.45 },
      ],
      band: { x: 36, angle: -19, width: 360, intensity: 0.4 },
      streaks: [
        { x: 33, angle: -25, width: 100, softness: 1.2, intensity: 0.5, hero: true },
        { x: 38.5, angle: -28, width: 36, softness: 1.2, intensity: 0.17, hero: false },
      ],
      field: 0.3,
      vignette: 0.74,
      grain: 0.046,
      grid: 0,
    },
  },
};
