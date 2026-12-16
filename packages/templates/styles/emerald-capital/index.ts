import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#020c09",
  baseTo: "#0a2a20",
  glow: "#16805a",
  glow2: "#0b4a36",
  accent: "#43d99b",
  accentLight: "#b8f5da",
  onAccent: "#02170f",
  text: "#f1fbf6",
  textMuted: "rgba(220, 246, 233, 0.72)",
  textSubtle: "rgba(200, 238, 220, 0.52)",
};

/** Deep forest green with one sweeping arc of light (reference: venture / M&A advisory kits). */
export const emeraldCapital: StylePack = {
  id: "emerald-capital",
  name: "Emerald Capital",
  tagline: { en: "Forest green with one confident arc of light.", fr: "Vert forêt et un arc de lumière assuré." },
  polarity: "dark",
  moods: ["calm", "elegant"],
  industries: ["finance", "consulting", "legal", "health"],
  idealFor: { en: "Finance, fundraising, advisory", fr: "Finance, levée de fonds, conseil" },
  keywords: ["finance", "fundraising", "levée", "venture", "vc", "investor", "investisseur", "m&a", "private equity", "cfo", "daf", "advisory", "banking", "banque", "accounting", "comptable", "sustainability", "esg", "climate"],
  tokens: {
    glass: { fill: "rgba(225, 255, 240, 0.055)", border: "rgba(180, 240, 210, 0.15)", blur: 14 },
    chip: "soft",
    texture: { grid: "none" },
    accentMark: "underline",
  },
  palettes: [
    ownPalette("emerald", { en: "Emerald", fr: "Émeraude" }, own),
    derivedPalette("pine", { en: "Pine", fr: "Pin" }, own, "dark", { base: "#14532d", accent: "#86efac" }),
    derivedPalette("jade", { en: "Jade", fr: "Jade" }, own, "dark", { base: "#0f766e", accent: "#5eead4" }),
    derivedPalette("sage-gold", { en: "Sage & gold", fr: "Sauge et or" }, own, "dark", { base: "#3f6212", accent: "#e8c27a" }),
    derivedPalette("forest-cream", { en: "Forest & cream", fr: "Forêt et crème" }, own, "dark", { base: "#1a3d2b", accent: "#f0e4c4" }),
  ],
  voices: [
    { id: "modern", sans: "general-sans", serif: "newsreader", weight: 600, tracking: -0.035, accentScale: 1.08 },
    { id: "elegant", sans: "manrope", serif: "playfair", weight: 650, tracking: -0.03, accentScale: 1.04 },
    { id: "bold", sans: "plus-jakarta", serif: "instrument-serif", weight: 800, tracking: -0.04, accentScale: 1.14 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["curve"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [110, 128], hueShift: [-5, 4], lightness: [0.9, 1.08] },
    glows: [
      { color: "glow", x: [28, 36], y: [112, 124], size: [820, 1040], intensity: [0.52, 0.72] },
      { color: "glow2", x: [84, 100], y: [-44, -20], size: [640, 860], intensity: [0.45, 0.65] },
    ],
    band: { x: [35, 40], angle: [-20, -12], width: [260, 360], intensity: [0.24, 0.38] },
    streaks: {
      count: [1, 1], x: [32, 35], angle: [-30, -22], width: [80, 104],
      softness: [1, 1.3], intensity: [0.26, 0.4], spacing: [5, 8],
    },
    field: [0.3, 0.42],
    vignette: [0.64, 0.76],
    grain: [0.038, 0.05],
    grid: [0, 0],
    defaults: {
      seed: null,
      base: { angle: 118, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 32, y: 118, size: 940, intensity: 0.62 },
        { color: "glow2", x: 92, y: -32, size: 760, intensity: 0.55 },
      ],
      band: { x: 38, angle: -16, width: 310, intensity: 0.31 },
      streaks: [{ x: 33, angle: -26, width: 92, softness: 1.15, intensity: 0.33, hero: true }],
      field: 0.36,
      vignette: 0.7,
      grain: 0.044,
      grid: 0,
    },
  },
};
