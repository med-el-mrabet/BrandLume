import { ownPalette, shiftedPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#221fa0",
  baseTo: "#5257e2",
  glow: "#9aa0ff",
  glow2: "#4b4fd8",
  accent: "#dfe4ff",
  accentLight: "#ffffff",
  onAccent: "#23238f",
  text: "#ffffff",
  textMuted: "rgba(236, 238, 255, 0.8)",
  textSubtle: "rgba(226, 230, 255, 0.62)",
};

/** Bright periwinkle under frosted glass cards (reference: AI growth creator kits). */
export const periwinkleGlass: StylePack = {
  id: "periwinkle-glass",
  name: "Periwinkle Glass",
  tagline: { en: "Bright periwinkle behind frosted glass. Friendly and modern.", fr: "Pervenche lumineuse derrière du verre dépoli. Moderne et accessible." },
  polarity: "dark",
  moods: ["bold", "calm"],
  industries: ["ai", "marketing", "education", "creative", "tech"],
  idealFor: { en: "Creators, course builders, AI", fr: "Créateurs, formations, IA" },
  keywords: ["course", "formation", "creator", "créateur", "youtube", "newsletter", "ai", "ia", "chatgpt", "prompt", "growth", "audience", "coach", "playbook", "community", "startup"],
  tokens: {
    glass: { fill: "rgba(255, 255, 255, 0.12)", border: "rgba(255, 255, 255, 0.28)", blur: 16 },
    chip: "glass",
    texture: { grid: "none" },
    accentMark: "pill",
  },
  palettes: [
    ownPalette("periwinkle", { en: "Periwinkle", fr: "Pervenche" }, own),
    shiftedPalette("cornflower", { en: "Cornflower", fr: "Bleuet" }, own, { h: -14, l: -2 }),
    shiftedPalette("lilac", { en: "Lilac", fr: "Lilas" }, own, { h: 22 }),
    shiftedPalette("ocean-glass", { en: "Ocean glass", fr: "Verre océan" }, own, { h: -26, l: -20 }),
    shiftedPalette("berry", { en: "Berry", fr: "Baie" }, own, { h: 82, l: -4 }),
  ],
  voices: [
    { id: "bold", sans: "satoshi", serif: "instrument-serif", weight: 900, tracking: -0.05, accentScale: 1.14 },
    { id: "modern", sans: "outfit", serif: "newsreader", weight: 650, tracking: -0.035, accentScale: 1.08 },
    { id: "elegant", sans: "general-sans", serif: "playfair", weight: 600, tracking: -0.03, accentScale: 1.04 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["collage"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [110, 128], hueShift: [-5, 4], lightness: [0.92, 1.06] },
    glows: [
      { color: "glow", x: [30, 36], y: [116, 126], size: [780, 980], intensity: [0.36, 0.5] },
      { color: "glow2", x: [84, 100], y: [-44, -20], size: [640, 860], intensity: [0.4, 0.58] },
    ],
    band: { x: [35, 40], angle: [-20, -12], width: [280, 380], intensity: [0.24, 0.36] },
    streaks: {
      count: [1, 2], x: [32, 35], angle: [-30, -22], width: [80, 108],
      softness: [1, 1.3], intensity: [0.26, 0.38], spacing: [5, 8],
    },
    field: [0.26, 0.36],
    vignette: [0.36, 0.48],
    grain: [0.03, 0.042],
    grid: [0, 0],
    defaults: {
      seed: null,
      base: { angle: 118, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 33, y: 120, size: 880, intensity: 0.44 },
        { color: "glow2", x: 92, y: -32, size: 760, intensity: 0.48 },
      ],
      band: { x: 38, angle: -16, width: 330, intensity: 0.3 },
      streaks: [{ x: 33, angle: -26, width: 96, softness: 1.15, intensity: 0.32, hero: true }],
      field: 0.31,
      vignette: 0.42,
      grain: 0.036,
      grid: 0,
    },
  },
};
