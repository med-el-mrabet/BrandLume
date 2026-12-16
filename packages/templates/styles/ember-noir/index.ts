import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#060302",
  baseTo: "#1c0a04",
  glow: "#c9420c",
  glow2: "#5a1e06",
  accent: "#ff8a3d",
  accentLight: "#ffd2ad",
  onAccent: "#1a0800",
  text: "#fff5ee",
  textMuted: "rgba(255, 232, 214, 0.72)",
  textSubtle: "rgba(255, 224, 200, 0.52)",
};

/** Near-black with warm orange light swirls (reference: AI/automation freelancer kits). */
export const emberNoir: StylePack = {
  id: "ember-noir",
  name: "Ember Noir",
  tagline: { en: "Near-black, lit by warm orange light swirls.", fr: "Presque noir, traversé de volutes de lumière orange." },
  polarity: "dark",
  moods: ["bold"],
  industries: ["ai", "tech", "creative", "sales", "marketing"],
  idealFor: { en: "AI, developers, freelancers", fr: "IA, développeurs, freelances" },
  keywords: ["ai", "ia", "automation", "automatisation", "freelance", "indépendant", "developer", "développeur", "full-stack", "fullstack", "no-code", "nocode", "maker", "builder", "founder", "fondateur"],
  tokens: {
    glass: { fill: "rgba(255, 240, 230, 0.06)", border: "rgba(255, 220, 200, 0.15)", blur: 14 },
    chip: "glass",
    texture: { grid: "none" },
  },
  palettes: [
    ownPalette("ember", { en: "Ember", fr: "Braise" }, own),
    derivedPalette("rust", { en: "Rust", fr: "Rouille" }, own, "dark", { base: "#9a3412", accent: "#fdba74" }),
    derivedPalette("copper", { en: "Copper", fr: "Cuivre" }, own, "dark", { base: "#7c2d12", accent: "#f6b17a" }),
    derivedPalette("amber", { en: "Amber", fr: "Ambre" }, own, "dark", { base: "#92400e", accent: "#fbbf24" }),
    derivedPalette("smoke", { en: "Smoke & ember", fr: "Fumée et braise" }, own, "dark", { base: "#44342c", accent: "#ff8a3d" }),
  ],
  voices: [
    { id: "modern", sans: "general-sans", serif: "instrument-serif", weight: 600, tracking: -0.035, accentScale: 1.12 },
    { id: "elegant", sans: "manrope", serif: "cormorant", weight: 500, tracking: -0.03, accentScale: 1.16 },
    { id: "bold", sans: "satoshi", serif: "instrument-serif", weight: 900, tracking: -0.045, accentScale: 1.14 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["swirls"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [108, 128], hueShift: [-5, 4], lightness: [0.9, 1.1] },
    glows: [
      // Warm floor light behind the person / gap (same safe geometry as Midnight Glow).
      { color: "glow", x: [27, 36], y: [112, 124], size: [860, 1080], intensity: [0.6, 0.8] },
      // Ember sky light off the top-right corner, kept dim: orange is brighter than blue.
      { color: "glow2", x: [86, 102], y: [-44, -22], size: [620, 820], intensity: [0.4, 0.6] },
    ],
    band: { x: [34, 40], angle: [-22, -14], width: [280, 380], intensity: [0.36, 0.5] },
    streaks: {
      count: [1, 2], x: [32, 35], angle: [-32, -22], width: [80, 112],
      softness: [0.9, 1.3], intensity: [0.42, 0.58], spacing: [5, 8],
    },
    field: [0.26, 0.38],
    vignette: [0.7, 0.82],
    grain: [0.04, 0.055],
    grid: [0, 0],
    defaults: {
      seed: null,
      base: { angle: 118, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 31, y: 116, size: 980, intensity: 0.72 },
        { color: "glow2", x: 94, y: -32, size: 720, intensity: 0.5 },
      ],
      band: { x: 38, angle: -18, width: 330, intensity: 0.44 },
      streaks: [
        { x: 33, angle: -27, width: 100, softness: 1.1, intensity: 0.52, hero: true },
      ],
      field: 0.32,
      vignette: 0.76,
      grain: 0.048,
      grid: 0,
    },
  },
};
