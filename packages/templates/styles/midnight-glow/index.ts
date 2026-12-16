import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#02041a",
  baseTo: "#0a1a6e",
  glow: "#2e55ff",
  glow2: "#1631b8",
  accent: "#5b8cff",
  accentLight: "#c3d6ff",
  onAccent: "#050b1f",
  text: "#f3f6ff",
  textMuted: "rgba(226, 234, 255, 0.72)",
  textSubtle: "rgba(206, 220, 255, 0.52)",
};

/** Navy to electric blue, lit by a single diagonal beam (reference: TVAREET / data-engineer kits). */
export const midnightGlow: StylePack = {
  id: "midnight-glow",
  name: "Midnight Glow",
  tagline: { en: "Navy to electric blue, lit by one cool beam.", fr: "Du bleu nuit au bleu électrique, traversé d'un faisceau froid." },
  polarity: "dark",
  moods: ["bold", "calm"],
  industries: ["tech", "data", "ai", "operations", "ecommerce"],
  idealFor: { en: "Tech, data, SaaS, logistics", fr: "Tech, data, SaaS, logistique" },
  keywords: ["engineer", "developer", "data", "analytics", "saas", "software", "cloud", "product", "logistics", "supply", "it ", "tech", "ingénieur", "développeur", "données", "logistique"],
  tokens: {
    glass: { fill: "rgba(255, 255, 255, 0.055)", border: "rgba(255, 255, 255, 0.14)", blur: 14 },
    chip: "glass",
    texture: { grid: "dots" },
  },
  palettes: [
    ownPalette("electric", { en: "Electric", fr: "Électrique" }, own),
    derivedPalette("cobalt", { en: "Cobalt", fr: "Cobalt" }, own, "dark", { base: "#1e3a8a", accent: "#8fb0ff" }),
    derivedPalette("sapphire", { en: "Sapphire", fr: "Saphir" }, own, "dark", { base: "#0b4f9c", accent: "#7cc4ff" }),
    derivedPalette("ultramarine", { en: "Ultramarine", fr: "Outremer" }, own, "dark", { base: "#2a2fb8", accent: "#aab8ff" }),
    derivedPalette("deep-navy", { en: "Deep navy", fr: "Marine profond" }, own, "dark", { base: "#172554", accent: "#9cc8ff" }),
  ],
  voices: [
    { id: "modern", sans: "geist", serif: "instrument-serif", weight: 650, tracking: -0.042 },
    { id: "elegant", sans: "inter-tight", serif: "playfair", weight: 560, tracking: -0.03, accentScale: 1.02 },
    { id: "bold", sans: "satoshi", serif: "instrument-serif", weight: 850, tracking: -0.045, accentScale: 1.14 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["testimonials"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: false },
  },
  lighting: {
    // hueShift > +2 drifts violet (off-style); the references are pure electric blue.
    base: { angle: [105, 125], hueShift: [-6, 2], lightness: [0.9, 1.12] },
    glows: [
      // Floor light rising from below the photo/beam gap.
      // x < 27 / y < 110 pool light under the mobile photo; x > 37 lifts the floor behind the headline.
      { color: "glow", x: [27, 37], y: [110, 122], size: [880, 1120], intensity: [0.72, 0.92] },
      // Cool sky light off the top-right corner.
      { color: "glow2", x: [84, 100], y: [-42, -18], size: [640, 880], intensity: [0.45, 0.68] },
    ],
    // band x > 41 puts the brightest band behind the headline's first word.
    band: { x: [35, 41], angle: [-20, -12], width: [300, 420], intensity: [0.45, 0.62] },
    streaks: {
      // hero x < 32 drops its bottom hotspot into the mobile photo zone; width > 122 floods the text edge.
      count: [1, 3], x: [32, 35], angle: [-30, -21], width: [90, 122],
      softness: [0.85, 1.25], intensity: [0.5, 0.68], spacing: [5, 9],
    },
    field: [0.34, 0.48],
    vignette: [0.62, 0.76],
    grain: [0.038, 0.052],
    grid: [0.05, 0.085],
    defaults: {
      seed: null,
      base: { angle: 115, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 30, y: 112, size: 1000, intensity: 0.85 },
        { color: "glow2", x: 92, y: -30, size: 760, intensity: 0.6 },
      ],
      band: { x: 40, angle: -16, width: 360, intensity: 0.55 },
      streaks: [
        { x: 33, angle: -26, width: 110, softness: 1, intensity: 0.6, hero: true },
        { x: 40, angle: -29, width: 40, softness: 1, intensity: 0.21, hero: false },
      ],
      field: 0.42,
      vignette: 0.7,
      grain: 0.045,
      grid: 0.07,
    },
  },
};
