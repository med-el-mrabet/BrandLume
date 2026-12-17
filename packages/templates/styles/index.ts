/**
 * Style-pack registry. A style = one folder (`styles/<id>/index.ts` exporting a `StylePack`),
 * registered here. Everything else (gallery, palettes, voices, layouts, test matrix, review grids)
 * is derived from this list.
 */
import type { Theme } from "../src/themes/types";
import { generateColors, type BrandPalette } from "../src/themes/generator";
import { FONTS, fontStack, fontWeight, type FontDef, type FontId } from "./fonts";
import type { DecorKey, PackPalette, StylePack, Voice, VoiceId } from "./types";
import { midnightGlow } from "./midnight-glow";
import { emberNoir } from "./ember-noir";
import { goldPrestige } from "./gold-prestige";
import { cleanLight } from "./clean-light";
import { deeptechMagenta } from "./deeptech-magenta";
import { crimsonGrid } from "./crimson-grid";
import { emeraldCapital } from "./emerald-capital";
import { violetPulse } from "./violet-pulse";
import { arcticTeal } from "./arctic-teal";
import { tealCopper } from "./teal-copper";
import { periwinkleGlass } from "./periwinkle-glass";
import { editorialBlush } from "./editorial-blush";

/** Gallery order. */
export const STYLE_PACKS: StylePack[] = [
  midnightGlow, emberNoir, deeptechMagenta, crimsonGrid, goldPrestige, emeraldCapital,
  violetPulse, arcticTeal, tealCopper, periwinkleGlass, cleanLight, editorialBlush,
];
export const PACKS: Record<string, StylePack> = Object.fromEntries(STYLE_PACKS.map((p) => [p.id, p]));
export const DEFAULT_STYLE = midnightGlow.id;

export function getPack(id: string): StylePack {
  return PACKS[id] ?? midnightGlow;
}

/** "brand" = the user's own colours (theme generator, auto-corrected for readability). */
export const BRAND_PALETTE_ID = "brand";

export function getPalette(pack: StylePack, id?: string): PackPalette {
  return pack.palettes.find((p) => p.id === id) ?? pack.palettes[0];
}

export function getVoice(pack: StylePack, id?: VoiceId | string): Voice {
  return pack.voices.find((v) => v.id === id) ?? pack.voices[0];
}

export type ThemeChoice = {
  palette?: string;
  /** Brand colours (logo / website / colour picker) — generated, wins over `palette`. */
  brandPalette?: BrandPalette;
  voice?: VoiceId | string;
  /** Advanced: any registry font (overrides the voice's faces). */
  fonts?: { sans?: FontId; serif?: FontId };
  /** Style-specific decor on/off + intensity (0–1). */
  special?: boolean;
  specialIntensity?: number;
};

/** Pack + choices → the ONE resolved Theme templates read. */
export function packTheme(pack: StylePack, choice: ThemeChoice = {}): Theme {
  const own = pack.palettes[0].colors;
  const colors = choice.brandPalette
    ? (({ contrast: _c, ...c }) => c)(generateColors(choice.brandPalette, { polarity: pack.polarity, ref: own }))
    : getPalette(pack, choice.palette).colors;
  const voice = getVoice(pack, choice.voice);
  const sansId = choice.fonts?.sans ?? voice.sans;
  const serifId = choice.fonts?.serif ?? voice.serif;
  const sansOverridden = sansId !== voice.sans;
  const display = FONTS[sansId].role === "display";
  const specialOn = choice.special ?? pack.decor.defaults.special;
  return {
    id: pack.id,
    name: pack.name,
    description: pack.tagline.en,
    goodFor: pack.idealFor.en.split(/,\s*/),
    polarity: pack.polarity,
    colors,
    fonts: {
      sans: fontStack(sansId),
      // An advanced font override replaces the whole voice: headline = the chosen face.
      display: !sansOverridden && voice.display ? fontStack(voice.display) : undefined,
      serif: fontStack(serifId),
      headlineWeight: fontWeight(!sansOverridden && voice.display ? voice.display : sansId, sansOverridden ? (display ? 800 : 650) : voice.weight),
      headlineTracking: sansOverridden ? (display ? 0.005 : -0.035) : voice.tracking,
      punctKern: (FONTS[!sansOverridden && voice.display ? voice.display : sansId] as FontDef).punctKern,
      lineHeight: sansOverridden ? (display ? 0.98 : undefined) : voice.lineHeight,
      uppercase: sansOverridden ? display : voice.uppercase,
      maxSize: sansOverridden ? (display ? 92 : undefined) : voice.maxSize,
      // A serif override always means an italic-serif accent; otherwise the voice decides.
      accentMode: choice.fonts?.serif ? "serif-italic" : voice.accent,
      accentScale: choice.fonts?.serif ? 1.1 : voice.accentScale,
    },
    lighting: pack.lighting,
    glass: pack.tokens.glass,
    chip: pack.tokens.chip,
    texture: pack.tokens.texture,
    accentMark: pack.tokens.accentMark,
    labelTag: pack.tokens.labelTag,
    chipsBar: pack.tokens.chipsBar,
    special: specialOn && pack.decor.specials[0]
      ? { kind: pack.decor.specials[0], intensity: Math.min(1, Math.max(0, choice.specialIntensity ?? 0.7)) }
      : undefined,
  };
}

/** Is a detail shown by default in this style (when the user has that content)? */
export const decorDefault = (pack: StylePack, key: DecorKey) => pack.decor.defaults[key];

export * from "./types";
export * from "./fonts";
