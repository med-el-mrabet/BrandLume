import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#07021a",
  baseTo: "#2a0a5e",
  glow: "#7b2cf0",
  glow2: "#5b1dc4",
  accent: "#c08bff",
  accentLight: "#ead9ff",
  onAccent: "#14032e",
  text: "#f7f2ff",
  textMuted: "rgba(236, 226, 255, 0.74)",
  textSubtle: "rgba(224, 210, 255, 0.54)",
};

/** Ultra-violet with pulsing light rays from the corner (reference: B2B acquisition agency kits). */
export const violetPulse: StylePack = {
  id: "violet-pulse",
  name: "Violet Pulse",
  tagline: { en: "Ultra-violet, with rays of light pulsing from the corner.", fr: "Ultra-violet, des rayons de lumière qui pulsent depuis le coin." },
  polarity: "dark",
  moods: ["bold", "luxury"],
  industries: ["marketing", "sales", "creative", "coaching", "tech"],
  idealFor: { en: "Agencies, B2B growth, creators", fr: "Agences, croissance B2B, créateurs" },
  keywords: ["agency", "agence", "b2b", "acquisition", "creator", "créateur", "content", "contenu", "linkedin", "ghostwriter", "copywriter", "personal brand", "social media", "community", "influence"],
  tokens: {
    glass: { fill: "rgba(240, 230, 255, 0.06)", border: "rgba(220, 200, 255, 0.18)", blur: 14 },
    chip: "glass",
    texture: { grid: "lines" },
  },
  palettes: [
    ownPalette("violet", { en: "Violet", fr: "Violet" }, own),
    derivedPalette("orchid", { en: "Orchid", fr: "Orchidée" }, own, "dark", { base: "#86198f", accent: "#f0abfc" }),
    derivedPalette("amethyst", { en: "Amethyst", fr: "Améthyste" }, own, "dark", { base: "#6b21a8", accent: "#e9b8ff" }),
    derivedPalette("ultra", { en: "Ultra & lime", fr: "Ultra et citron" }, own, "dark", { base: "#4c1d95", accent: "#d9f99d" }),
    derivedPalette("plum", { en: "Plum", fr: "Prune" }, own, "dark", { base: "#701a75", accent: "#fda4af" }),
  ],
  voices: [
    { id: "elegant", sans: "satoshi", serif: "playfair", weight: 700, tracking: -0.035, accentScale: 1.04 },
    { id: "modern", sans: "outfit", serif: "instrument-serif", weight: 600, tracking: -0.035, accentScale: 1.14 },
    { id: "bold", sans: "plus-jakarta", serif: "dm-serif", weight: 800, tracking: -0.04, accentScale: 1.04 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["beam-rays"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [110, 128], hueShift: [-4, 5], lightness: [0.9, 1.1] },
    glows: [
      { color: "glow", x: [28, 36], y: [112, 124], size: [840, 1060], intensity: [0.58, 0.78] },
      // Signature: violet light rising from the bottom-right corner, below the text.
      { color: "glow2", x: [94, 104], y: [112, 126], size: [620, 780], intensity: [0.7, 0.9] },
    ],
    band: { x: [35, 40], angle: [-20, -12], width: [280, 380], intensity: [0.32, 0.48] },
    streaks: {
      count: [1, 2], x: [32, 35], angle: [-30, -22], width: [84, 112],
      softness: [0.9, 1.25], intensity: [0.4, 0.56], spacing: [5, 8],
    },
    field: [0.32, 0.44],
    vignette: [0.62, 0.74],
    grain: [0.04, 0.052],
    grid: [0.07, 0.1],
    defaults: {
      seed: null,
      base: { angle: 118, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 32, y: 118, size: 960, intensity: 0.68 },
        { color: "glow2", x: 99, y: 118, size: 700, intensity: 0.8 },
      ],
      band: { x: 38, angle: -16, width: 330, intensity: 0.4 },
      streaks: [
        { x: 33, angle: -26, width: 100, softness: 1.05, intensity: 0.48, hero: true },
        { x: 40, angle: -29, width: 36, softness: 1, intensity: 0.17, hero: false },
      ],
      field: 0.38,
      vignette: 0.68,
      grain: 0.046,
      grid: 0.085,
    },
  },
};
