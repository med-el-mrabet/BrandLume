import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#0a3540",
  baseTo: "#1b6675",
  glow: "#2a93a3",
  glow2: "#8a4a17",
  accent: "#f2a65a",
  accentLight: "#ffdcb8",
  onAccent: "#2a1203",
  text: "#f6fbfc",
  textMuted: "rgba(224, 242, 246, 0.74)",
  textSubtle: "rgba(206, 232, 238, 0.54)",
};

/** Deep teal warmed by copper light, framed like a magazine (reference: tax / advisory personal brands). */
export const tealCopper: StylePack = {
  id: "teal-copper",
  name: "Teal & Copper",
  tagline: { en: "Deep teal warmed by copper light. Trustworthy, human.", fr: "Un bleu canard réchauffé par une lumière cuivrée. Fiable et humain." },
  polarity: "dark",
  moods: ["elegant", "calm"],
  industries: ["finance", "coaching", "consulting", "education", "legal"],
  idealFor: { en: "Accountants, advisors, educators", fr: "Comptables, conseillers, formateurs" },
  keywords: ["tax", "fiscal", "fiscalité", "accountant", "comptable", "expert-comptable", "bookkeeping", "advisor", "conseiller", "teacher", "formateur", "trainer", "education", "éducation", "insurance", "assurance", "real estate", "immobilier", "notaire"],
  tokens: {
    glass: { fill: "rgba(235, 250, 252, 0.06)", border: "rgba(242, 190, 140, 0.24)", blur: 12 },
    chip: "outline",
    texture: { grid: "none" },
  },
  palettes: [
    ownPalette("teal-copper", { en: "Teal & copper", fr: "Canard et cuivre" }, own),
    derivedPalette("petrol-copper", { en: "Petrol & copper", fr: "Pétrole et cuivre" }, own, "dark", { base: "#0e4a52", accent: "#e0915a" }),
    derivedPalette("forest-amber", { en: "Forest & amber", fr: "Forêt et ambre" }, own, "dark", { base: "#14532d", accent: "#fbbf24" }),
    derivedPalette("plum-peach", { en: "Plum & peach", fr: "Prune et pêche" }, own, "dark", { base: "#6b2152", accent: "#fdba8c" }),
    derivedPalette("sea-terracotta", { en: "Sea & terracotta", fr: "Mer et terre cuite" }, own, "dark", { base: "#155e63", accent: "#f08a5d" }),
  ],
  voices: [
    { id: "elegant", sans: "dm-sans", serif: "fraunces", weight: 650, tracking: -0.03, accentScale: 1.06 },
    { id: "modern", sans: "manrope", serif: "instrument-serif", weight: 700, tracking: -0.035, accentScale: 1.14 },
    { id: "bold", sans: "bricolage", serif: "dm-serif", weight: 800, tracking: -0.035, accentScale: 1.02 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["color-blocks"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [112, 130], hueShift: [-5, 4], lightness: [0.92, 1.08] },
    glows: [
      { color: "glow", x: [28, 36], y: [112, 124], size: [820, 1040], intensity: [0.45, 0.65] },
      // Copper warmth off the top-right corner.
      { color: "glow2", x: [86, 102], y: [-46, -22], size: [640, 860], intensity: [0.5, 0.7] },
    ],
    band: { x: [35, 40], angle: [-20, -12], width: [260, 360], intensity: [0.22, 0.36] },
    streaks: {
      count: [1, 1], x: [32, 35], angle: [-30, -22], width: [80, 104],
      softness: [1, 1.3], intensity: [0.24, 0.38], spacing: [5, 8],
    },
    field: [0.34, 0.46],
    vignette: [0.58, 0.7],
    grain: [0.038, 0.05],
    grid: [0, 0],
    defaults: {
      seed: null,
      base: { angle: 120, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 32, y: 118, size: 920, intensity: 0.56 },
        { color: "glow2", x: 94, y: -34, size: 760, intensity: 0.6 },
      ],
      band: { x: 38, angle: -16, width: 310, intensity: 0.29 },
      streaks: [{ x: 33, angle: -26, width: 92, softness: 1.15, intensity: 0.31, hero: true }],
      field: 0.4,
      vignette: 0.64,
      grain: 0.044,
      grid: 0,
    },
  },
};
