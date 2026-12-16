import { packTheme, STYLE_PACKS, getPack } from "../../styles";
import type { BrandPalette, FontPair } from "./generator";
import type { Theme } from "./types";

/**
 * Every style's canonical theme (own palette + signature voice). Styles are defined as style
 * packs in packages/templates/styles/<id>/ — this map is derived from them.
 */
export const themes: Record<string, Theme> = Object.fromEntries(STYLE_PACKS.map((p) => [p.id, packTheme(p)]));

export function getTheme(id: string): Theme {
  return themes[id] ?? themes[getPack(id).id];
}

/**
 * Compatibility view of the packs for the current Studio panels (curated palettes + font voices).
 * A curated palette is applied with `spec.palette = id`; `palette` (generator seed) is unused now.
 */
export type PresetPalette = { id: string; name: string; palette?: BrandPalette; swatch: [string, string] };
export type PresetOptions = { palettes: PresetPalette[]; fontPairs: (FontPair & { name: string; voice: string })[] };

export const PRESET_OPTIONS: Record<string, PresetOptions> = Object.fromEntries(STYLE_PACKS.map((p) => [p.id, {
  palettes: p.palettes.map((pal) => ({ id: pal.id, name: pal.name.en, swatch: [pal.swatch[0], pal.swatch[2]] as [string, string] })),
  fontPairs: p.voices.map((v) => ({ name: v.id[0].toUpperCase() + v.id.slice(1), voice: v.id, sans: v.sans as FontPair["sans"], serif: v.serif as FontPair["serif"] })),
}]));

export type { Theme };
