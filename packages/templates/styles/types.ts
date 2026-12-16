/**
 * Style pack: everything one style can be, in one folder (packages/templates/styles/<id>/).
 * Templates never read a pack directly: `resolveTheme(spec)` (src/Banner.tsx) turns
 * pack + chosen palette + voice + fonts + brand into ONE resolved `Theme`.
 */
import type { LightingRanges } from "../src/lighting/engine";
import type { Theme } from "../src/themes/types";
import type { FontId } from "./fonts";

export type Polarity = "dark" | "light";
export type Text2 = { en: string; fr: string };

/** Moods, in plain words (gallery filter). */
export const MOODS = ["bold", "elegant", "calm", "luxury"] as const;
export type Mood = (typeof MOODS)[number];

/** Industry filter chips (plain words) — packs list the ones they are ideal for. */
export const INDUSTRIES = [
  "tech", "data", "ai", "finance", "consulting", "coaching", "marketing", "sales",
  "creative", "operations", "legal", "education", "health", "hr", "deeptech", "ecommerce",
] as const;
export type Industry = (typeof INDUSTRIES)[number];

/** Banner layouts a user can pick (spec.layout). "text-left" is a QA fixture, never listed. */
export const USER_LAYOUTS = ["text-right-photo-left", "photo-right", "text-center"] as const;
export type UserLayout = (typeof USER_LAYOUTS)[number];

/** Style-specific background decor (toggle "special" in spec.decor). */
export const SPECIAL_DECORS = [
  "beam-rays", "swirls", "particles", "dashboard", "testimonials", "collage",
  "planet", "sheen", "line-grid", "curve", "color-blocks", "editorial",
] as const;
export type SpecialDecor = (typeof SPECIAL_DECORS)[number];

/** Toggleable details (simple-mode "Details" switches). */
export const DECOR_KEYS = ["logos", "avatars", "stats", "chips", "quote", "cta", "special"] as const;
export type DecorKey = (typeof DECOR_KEYS)[number];

export type ThemeColors = Theme["colors"];

/**
 * A curated colourway. Pre-tested: every palette × layout × test profile passes the
 * deterministic checks (pnpm test:styles). `swatch` = [base, light, accent] for the swatch card.
 */
export type PackPalette = {
  id: string;
  name: Text2;
  colors: ThemeColors;
  swatch: [string, string, string];
};

export const VOICE_IDS = ["modern", "elegant", "bold"] as const;
export type VoiceId = (typeof VOICE_IDS)[number];

/** A curated font pairing, named in plain words (no font names in simple mode). */
export type Voice = {
  id: VoiceId;
  /** Headline + body face. */
  sans: FontId;
  /** Accent-word face (italic serif; or the same display face for condensed caps). */
  serif: FontId;
  weight: number;
  /** em */
  tracking: number;
  /** Headline line-height (default 1.02). */
  lineHeight?: number;
  /** Condensed display voices set the headline in capitals. */
  uppercase?: boolean;
  /** Headline max size (px, default 78): condensed faces can go bigger. */
  maxSize?: number;
  /** Accent word: italic serif (default) or the headline face, coloured only. */
  accent?: "serif-italic" | "colour";
  /** Accent size relative to the headline (default 1.1). */
  accentScale?: number;
  /** Headline face when it differs from the body face (serif-led or condensed display voices). */
  display?: FontId;
};

export type StylePack = {
  id: string;
  name: string;
  tagline: Text2;
  polarity: Polarity;
  moods: Mood[];
  /** Filter chips this style is recommended for (first = strongest match). */
  industries: Industry[];
  /** Plain-language "ideal for" line shown on the card. */
  idealFor: Text2;
  /** Words in a job title / industry that point at this style (recommendations). */
  keywords: string[];
  /** Tokens shared by every palette (glass, chip style, texture). */
  tokens: {
    glass: Theme["glass"];
    chip: Theme["chip"];
    texture: Theme["texture"];
    /** Signature details (see Theme). */
    accentMark?: Theme["accentMark"];
    labelTag?: Theme["labelTag"];
    chipsBar?: Theme["chipsBar"];
  };
  /** 5 curated colourways; the first is the style's own. */
  palettes: PackPalette[];
  /** 3 voices; the first is the style's signature pairing. */
  voices: Voice[];
  /** 3 layouts; the first is the default. */
  layouts: UserLayout[];
  decor: {
    /** Style-specific decor drawn when `decor.special` is on (first = default). */
    specials: SpecialDecor[];
    /** Default toggles (true = shown when the user has that content). */
    defaults: Record<DecorKey, boolean>;
  };
  /** Allowed lighting ranges + canonical defaults ("Shuffle light"). */
  lighting: LightingRanges;
};
