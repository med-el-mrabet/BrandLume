import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#020a0b",
  baseTo: "#0a2a2f",
  glow: "#138a9a",
  glow2: "#0a4652",
  accent: "#5fd8ea",
  accentLight: "#c4f3fa",
  onAccent: "#021a1f",
  text: "#f0fbfd",
  textMuted: "rgba(214, 244, 250, 0.72)",
  textSubtle: "rgba(196, 236, 244, 0.52)",
};

/** Near-black teal with cool light and a receding perspective floor (reference: freight / logistics kits). */
export const arcticTeal: StylePack = {
  id: "arctic-teal",
  name: "Arctic Teal",
  tagline: { en: "Cold teal light over a deep, quiet black.", fr: "Une lumière turquoise froide sur un noir profond et calme." },
  polarity: "dark",
  moods: ["calm", "bold"],
  industries: ["operations", "tech", "data", "sales", "health"],
  idealFor: { en: "Logistics, ops, B2B services", fr: "Logistique, opérations, services B2B" },
  keywords: ["freight", "fret", "logistics", "logistique", "transport", "shipping", "supply", "operations", "opérations", "industrial", "industrie", "manufacturing", "energy", "énergie", "maritime", "aviation", "health", "santé", "medtech"],
  tokens: {
    glass: { fill: "rgba(225, 252, 255, 0.055)", border: "rgba(180, 236, 244, 0.16)", blur: 14 },
    chip: "glass",
    texture: { grid: "none" },
  },
  palettes: [
    ownPalette("arctic", { en: "Arctic", fr: "Arctique" }, own),
    derivedPalette("deep-sea", { en: "Deep sea", fr: "Grand large" }, own, "dark", { base: "#134e5e", accent: "#7ee8e0" }),
    derivedPalette("lagoon", { en: "Lagoon", fr: "Lagon" }, own, "dark", { base: "#115e59", accent: "#99f6e4" }),
    derivedPalette("mint-ice", { en: "Mint ice", fr: "Menthe glacée" }, own, "dark", { base: "#0f5e57", accent: "#a7f3d0" }),
    derivedPalette("aurora", { en: "Aurora", fr: "Aurore" }, own, "dark", { base: "#134e4a", accent: "#bef264" }),
  ],
  voices: [
    { id: "modern", sans: "plus-jakarta", serif: "instrument-serif", weight: 650, tracking: -0.035, accentScale: 1.14 },
    { id: "bold", sans: "space-grotesk", serif: "instrument-serif", weight: 700, tracking: -0.04, accentScale: 1.16 },
    { id: "elegant", sans: "inter-tight", serif: "cormorant", weight: 560, tracking: -0.03, accentScale: 1.16 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["sheen"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [110, 128], hueShift: [-5, 5], lightness: [0.9, 1.08] },
    glows: [
      { color: "glow", x: [28, 36], y: [112, 124], size: [820, 1040], intensity: [0.5, 0.7] },
      { color: "glow2", x: [84, 100], y: [-44, -20], size: [640, 860], intensity: [0.42, 0.62] },
    ],
    band: { x: [35, 40], angle: [-20, -12], width: [280, 380], intensity: [0.3, 0.44] },
    streaks: {
      count: [1, 3], x: [32, 35], angle: [-30, -22], width: [80, 108],
      softness: [0.9, 1.25], intensity: [0.36, 0.5], spacing: [5, 9],
    },
    field: [0.3, 0.42],
    vignette: [0.66, 0.78],
    grain: [0.04, 0.052],
    grid: [0, 0],
    defaults: {
      seed: null,
      base: { angle: 118, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 32, y: 118, size: 930, intensity: 0.6 },
        { color: "glow2", x: 92, y: -32, size: 760, intensity: 0.52 },
      ],
      band: { x: 38, angle: -16, width: 330, intensity: 0.37 },
      streaks: [
        { x: 33, angle: -26, width: 96, softness: 1.1, intensity: 0.43, hero: true },
        { x: 40, angle: -29, width: 34, softness: 1, intensity: 0.15, hero: false },
      ],
      field: 0.36,
      vignette: 0.72,
      grain: 0.046,
      grid: 0,
    },
  },
};
