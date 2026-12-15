import { midnightGlow } from "./midnight-glow";
import { generateTheme, type BrandPalette, type FontPair } from "./generator";
import type { Theme } from "./types";

/**
 * Ember Noir and Gold Prestige share Midnight Glow's lighting recipe (ranges, guards) and are
 * recoloured by the theme generator, so they inherit its luminance caps: every colourway passes
 * the renderer's light-contrast criterion by construction. Only their colour + type differ.
 */
const emberNoir: Theme = {
  ...generateTheme(midnightGlow, { palette: { base: "#c2410c", accent: "#ff9a4d" } }),
  id: "ember-noir",
  name: "Ember Noir",
  description: "Charcoal and ember orange, a warm beam through the dark.",
  goodFor: ["Sales", "Marketing", "Creators", "Founders"],
};

const goldPrestige: Theme = {
  ...generateTheme(midnightGlow, { palette: { base: "#8a5a12", accent: "#e8c27a" }, fonts: { sans: "inter", serif: "playfair" } }),
  id: "gold-prestige",
  name: "Gold Prestige",
  description: "Warm near-black lit by soft golden light; champagne accent.",
  goodFor: ["Finance", "Consulting", "Legal", "Executive"],
};

export const themes: Record<string, Theme> = {
  [midnightGlow.id]: midnightGlow,
  [emberNoir.id]: emberNoir,
  [goldPrestige.id]: goldPrestige,
};

export function getTheme(id: string): Theme {
  return themes[id] ?? midnightGlow;
}

/** Curated choices per preset (Studio: Colours tab + font pairing). The first palette = the preset's own. */
export type PresetPalette = { id: string; name: string; palette?: BrandPalette; swatch: [string, string] };
export type PresetOptions = { palettes: PresetPalette[]; fontPairs: (FontPair & { name: string })[] };

export const PRESET_OPTIONS: Record<string, PresetOptions> = {
  "midnight-glow": {
    palettes: [
      { id: "original", name: "Electric", swatch: ["#0a1a6e", "#5b8cff"] },
      { id: "emerald", name: "Emerald", palette: { base: "#0b6e4f", accent: "#3ee0a1" }, swatch: ["#0b3d2c", "#3ee0a1"] },
      { id: "violet", name: "Violet", palette: { base: "#4c1d95", accent: "#b794ff" }, swatch: ["#2a1260", "#b794ff"] },
      { id: "teal", name: "Deep teal", palette: { base: "#0e5a6b", accent: "#5fd4e8" }, swatch: ["#0b3540", "#5fd4e8"] },
    ],
    fontPairs: [
      { name: "Geist · Instrument", sans: "geist", serif: "instrument-serif" },
      { name: "Inter · Instrument", sans: "inter", serif: "instrument-serif" },
      { name: "Geist · Playfair", sans: "geist", serif: "playfair" },
    ],
  },
  "ember-noir": {
    palettes: [
      { id: "original", name: "Ember", swatch: ["#3a1204", "#ff9a4d"] },
      { id: "crimson", name: "Crimson", palette: { base: "#9f1239", accent: "#ff8fa3" }, swatch: ["#3d0716", "#ff8fa3"] },
      { id: "copper", name: "Copper", palette: { base: "#7c2d12", accent: "#f6b17a" }, swatch: ["#331306", "#f6b17a"] },
      { id: "magenta", name: "Magenta", palette: { base: "#86198f", accent: "#f0a6ff" }, swatch: ["#360a3a", "#f0a6ff"] },
    ],
    fontPairs: [
      { name: "Geist · Instrument", sans: "geist", serif: "instrument-serif" },
      { name: "Inter · Playfair", sans: "inter", serif: "playfair" },
      { name: "Inter · Instrument", sans: "inter", serif: "instrument-serif" },
    ],
  },
  "gold-prestige": {
    palettes: [
      { id: "original", name: "Champagne", swatch: ["#2a1c0a", "#e8c27a"] },
      { id: "bronze", name: "Bronze", palette: { base: "#6b3f1d", accent: "#e0a872" }, swatch: ["#2a170a", "#e0a872"] },
      { id: "olive", name: "Olive gold", palette: { base: "#4d5a12", accent: "#d9d27a" }, swatch: ["#1f2507", "#d9d27a"] },
      { id: "navy-gold", name: "Navy gold", palette: { base: "#1e3a8a", accent: "#e8c27a" }, swatch: ["#0c1a40", "#e8c27a"] },
    ],
    fontPairs: [
      { name: "Inter · Playfair", sans: "inter", serif: "playfair" },
      { name: "Geist · Playfair", sans: "geist", serif: "playfair" },
      { name: "Geist · Instrument", sans: "geist", serif: "instrument-serif" },
    ],
  },
};

export type { Theme };
