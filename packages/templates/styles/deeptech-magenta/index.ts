import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#0a0208",
  baseTo: "#3a0a26",
  glow: "#d1246e",
  glow2: "#6b0f3e",
  accent: "#ff5c9e",
  accentLight: "#ffc2dc",
  onAccent: "#25020f",
  text: "#fff2f7",
  textMuted: "rgba(255, 226, 238, 0.74)",
  textSubtle: "rgba(255, 214, 232, 0.54)",
};

/** Wine-black space with a glowing planet horizon (reference: deeptech / space comms kits). */
export const deeptechMagenta: StylePack = {
  id: "deeptech-magenta",
  name: "Deeptech Magenta",
  tagline: { en: "Deep space magenta over a glowing planet horizon.", fr: "Magenta spatial au-dessus d'un horizon planétaire lumineux." },
  polarity: "dark",
  moods: ["bold"],
  industries: ["deeptech", "tech", "ai", "marketing"],
  idealFor: { en: "Deeptech, space, defence, comms", fr: "Deeptech, spatial, défense, communication" },
  keywords: ["deeptech", "space", "spatial", "aerospace", "aérospatial", "defense", "défense", "quantum", "quantique", "robotics", "robotique", "semiconductor", "hardware", "satellite", "communication", "comms", "pr "],
  tokens: {
    glass: { fill: "rgba(255, 230, 242, 0.06)", border: "rgba(255, 190, 220, 0.2)", blur: 14 },
    chip: "glass",
    texture: { grid: "dots" },
  },
  palettes: [
    ownPalette("magenta", { en: "Magenta", fr: "Magenta" }, own),
    derivedPalette("fuchsia", { en: "Fuchsia", fr: "Fuchsia" }, own, "dark", { base: "#a21caf", accent: "#f5a3ff" }),
    derivedPalette("ruby", { en: "Ruby", fr: "Rubis" }, own, "dark", { base: "#9f1239", accent: "#ff8fab" }),
    derivedPalette("orchid", { en: "Orchid night", fr: "Nuit orchidée" }, own, "dark", { base: "#701a75", accent: "#f5b3ff" }),
    derivedPalette("neon", { en: "Neon pink", fr: "Rose néon" }, own, "dark", { base: "#db2777", accent: "#ffc2e2" }),
  ],
  voices: [
    // Signature: condensed caps, accent word in the headline face, coloured only (reference).
    { id: "bold", sans: "sora", display: "big-shoulders", serif: "big-shoulders", weight: 800, tracking: 0.01, lineHeight: 0.98, uppercase: true, maxSize: 92, accent: "colour", accentScale: 1 },
    { id: "modern", sans: "sora", serif: "instrument-serif", weight: 650, tracking: -0.04, accentScale: 1.14 },
    { id: "elegant", sans: "manrope", serif: "fraunces", weight: 600, tracking: -0.03, accentScale: 1.06 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["planet"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [108, 126], hueShift: [-4, 4], lightness: [0.9, 1.08] },
    glows: [
      { color: "glow", x: [28, 36], y: [112, 124], size: [820, 1040], intensity: [0.55, 0.75] },
      { color: "glow2", x: [84, 100], y: [-44, -20], size: [640, 860], intensity: [0.45, 0.66] },
    ],
    band: { x: [35, 40], angle: [-20, -12], width: [280, 380], intensity: [0.3, 0.45] },
    streaks: {
      count: [1, 2], x: [32, 35], angle: [-30, -22], width: [80, 110],
      softness: [0.9, 1.25], intensity: [0.38, 0.52], spacing: [5, 8],
    },
    field: [0.3, 0.42],
    vignette: [0.66, 0.78],
    grain: [0.04, 0.055],
    grid: [0.04, 0.07],
    defaults: {
      seed: null,
      base: { angle: 116, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 32, y: 118, size: 940, intensity: 0.65 },
        { color: "glow2", x: 92, y: -32, size: 760, intensity: 0.56 },
      ],
      band: { x: 38, angle: -16, width: 330, intensity: 0.38 },
      streaks: [{ x: 33, angle: -26, width: 96, softness: 1.1, intensity: 0.45, hero: true }],
      field: 0.36,
      vignette: 0.72,
      grain: 0.048,
      grid: 0.055,
    },
  },
};
