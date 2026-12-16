import { derivedPalette, ownPalette } from "../helpers";
import type { StylePack, ThemeColors } from "../types";

const own: ThemeColors = {
  baseFrom: "#070505",
  baseTo: "#1f0707",
  glow: "#b3141c",
  glow2: "#4d0a0d",
  accent: "#ff4a4a",
  accentLight: "#ffb3ad",
  onAccent: "#1f0202",
  text: "#fff4f2",
  textMuted: "rgba(255, 228, 224, 0.72)",
  textSubtle: "rgba(255, 214, 208, 0.52)",
};

/** Black with a red glow and a faint technical line grid (reference: funnel / acquisition kits). */
export const crimsonGrid: StylePack = {
  id: "crimson-grid",
  name: "Crimson Grid",
  tagline: { en: "Black and crimson on a precise line grid.", fr: "Noir et cramoisi sur une grille de lignes précise." },
  polarity: "dark",
  moods: ["bold"],
  industries: ["sales", "marketing", "ecommerce", "operations"],
  idealFor: { en: "Sales, funnels, growth, agencies", fr: "Vente, tunnels, croissance, agences" },
  keywords: ["sales", "vente", "funnel", "tunnel", "acquisition", "growth", "closer", "setter", "lead", "prospection", "outbound", "agency", "agence", "crm", "revenue", "revops"],
  tokens: {
    glass: { fill: "rgba(255, 236, 232, 0.05)", border: "rgba(255, 200, 190, 0.16)", blur: 14 },
    chip: "outline",
    texture: { grid: "lines" },
    chipsBar: true,
  },
  palettes: [
    ownPalette("crimson", { en: "Crimson", fr: "Cramoisi" }, own),
    derivedPalette("scarlet", { en: "Scarlet", fr: "Écarlate" }, own, "dark", { base: "#c2410c", accent: "#ff8a5c" }),
    derivedPalette("garnet", { en: "Garnet", fr: "Grenat" }, own, "dark", { base: "#881337", accent: "#ff7aa0" }),
    derivedPalette("oxblood", { en: "Oxblood", fr: "Sang-de-bœuf" }, own, "dark", { base: "#5c0a12", accent: "#ff5a52" }),
    derivedPalette("black-cherry", { en: "Black cherry", fr: "Cerise noire" }, own, "dark", { base: "#4a0420", accent: "#ff6b95" }),
  ],
  voices: [
    { id: "modern", sans: "inter-tight", serif: "instrument-serif", weight: 560, tracking: -0.035, accentScale: 1.12 },
    { id: "bold", sans: "satoshi", serif: "instrument-serif", weight: 900, tracking: -0.045, accentScale: 1.14 },
    { id: "elegant", sans: "dm-sans", serif: "playfair", weight: 600, tracking: -0.03, accentScale: 1.04 },
  ],
  layouts: ["text-right-photo-left", "photo-right", "text-center"],
  decor: {
    specials: ["line-grid"],
    defaults: { logos: true, avatars: true, stats: true, chips: true, quote: false, cta: true, special: true },
  },
  lighting: {
    base: { angle: [112, 132], hueShift: [-4, 3], lightness: [0.9, 1.08] },
    glows: [
      { color: "glow", x: [28, 36], y: [112, 124], size: [820, 1020], intensity: [0.5, 0.7] },
      { color: "glow2", x: [86, 102], y: [-46, -24], size: [620, 840], intensity: [0.4, 0.6] },
    ],
    band: { x: [35, 40], angle: [-20, -12], width: [260, 360], intensity: [0.26, 0.4] },
    streaks: {
      count: [1, 1], x: [32, 35], angle: [-30, -22], width: [80, 104],
      softness: [1, 1.3], intensity: [0.3, 0.44], spacing: [5, 8],
    },
    field: [0.26, 0.36],
    vignette: [0.72, 0.84],
    grain: [0.04, 0.055],
    grid: [0.05, 0.08],
    defaults: {
      seed: null,
      base: { angle: 122, hueShift: 0, lightness: 1 },
      glows: [
        { color: "glow", x: 32, y: 118, size: 920, intensity: 0.6 },
        { color: "glow2", x: 94, y: -34, size: 730, intensity: 0.5 },
      ],
      band: { x: 38, angle: -16, width: 310, intensity: 0.33 },
      streaks: [{ x: 33, angle: -26, width: 92, softness: 1.15, intensity: 0.37, hero: true }],
      field: 0.31,
      vignette: 0.78,
      grain: 0.048,
      grid: 0.065,
    },
  },
};
