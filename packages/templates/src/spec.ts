import { z } from "zod";
import { LANGS, langDir, type Dir } from "./i18n";
import { SANS_FONT_IDS, SERIF_FONT_IDS, type FontId } from "../styles/fonts";
import { VOICE_IDS } from "../styles/types";

/**
 * BannerSpec — the ONE JSON document every design renders from.
 * The style supplies the look; the spec supplies everything personal.
 */

export const HeadlinePart = z.object({
  t: z.string().min(1),
  accent: z.boolean().optional(),
});

export const Proof = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("avatars"),
    count: z.number().int().nonnegative(),
    label: z.string(),
    initials: z.array(z.string().max(3)).max(4).optional(),
  }),
  z.object({
    type: z.literal("logos"),
    items: z.array(z.string()).min(1).max(4),
  }),
  z.object({
    type: z.literal("stats"),
    items: z.array(z.object({ value: z.string(), label: z.string() })).min(1).max(3),
  }),
]);

/**
 * User layouts (each style pack offers 3, see styles/types.ts USER_LAYOUTS):
 *   "text-right-photo-left" — Classic: the person between the profile photo and the text;
 *   "photo-right"           — Spotlight: text in the middle, the person on the right;
 *   "text-center"           — Text only: the stack centred on the right two-thirds, no cutout.
 * "text-left" exists ONLY as a QA fixture: it puts the text over the profile photo so the
 * renderer's safe-zone check has a known-bad case to flag. Never offer it to users.
 */
export const Layout = z.enum(["text-right-photo-left", "photo-right", "text-center", "text-left"]);

/**
 * Output of the vision service's POST /process-photo (only the fields templates need;
 * extra fields are stripped). The cutout canvas follows the photo rules: eyes at canvas.eyesY,
 * head top at canvas.headTopY, eyes centred at canvas.eyesX.
 */
export const ProcessedPhoto = z.object({
  id: z.string(),
  files: z.object({
    /** The person, background removed, untouched (photo-fidelity rule). The only file templates show. */
    cutout: z.url(),
    /** Deprecated (pipeline ≤ v6 relit the person). Still accepted on old projects, never displayed. */
    relit: z.url().optional(),
    relit_rtl: z.url().optional(),
    relit_norim: z.url().optional(),
    /** Aligned photo WITHOUT the matte (profile photo "blurred studio" background, touch-up). */
    aligned: z.url().optional(),
    profile_800: z.url().optional(),
    profile_400: z.url().optional(),
  }),
  canvas: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
    eyesY: z.number().min(0).max(1),
    headTopY: z.number().min(0).max(1),
    eyesX: z.number().min(0).max(1).default(0.5),
    bottomCut: z.number().min(0).max(1).nullable().optional(),
  }),
});

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "expected #rrggbb");

/** Any face of the font registry (styles/fonts.ts), loaded by apps/web/src/app/fonts.ts. */
export const SansFont = z.enum(SANS_FONT_IDS as [FontId, ...FontId[]]);
export const SerifFont = z.enum(SERIF_FONT_IDS as [FontId, ...FontId[]]);

/** Elements a brand lock can require on every banner; checked by the art director. */
export const RequiredElement = z.enum(["logo"]);

/**
 * Company branding layered on top of a style preset (Company mode). The palette is fed through
 * `generateTheme` (themes/generator.ts) so a brand is two colours, never hand-written tokens.
 */
export const Brand = z.object({
  name: z.string().min(1).max(60),
  /** Company logo (light/white artwork on transparent works best). Shown top-left. */
  logo: z.url().optional(),
  palette: z.object({ base: Hex, accent: Hex }).optional(),
  fonts: z.object({ sans: SansFont.optional(), serif: SerifFont.optional() }).optional(),
  required: z.array(RequiredElement).default([]),
});

/** Same-origin path ("/samples/people/alex.svg"): resolves on whatever host serves the app. */
const RootPath = z.string().regex(/^\/(?!\/)[\w\-./?=&%]+$/, "root-relative path");

/** Either a plain image URL / same-origin path (treated as an already-aligned cutout) or a processed photo. */
export const Photo = z.union([z.url(), RootPath, ProcessedPhoto]);

export const LangSchema = z.enum(LANGS);
export const Direction = z.enum(["ltr", "rtl"]);

export const BannerSpec = z.object({
  style: z.string().min(1),
  /** Language of every text field. "ar" → right-to-left, mirrored layout, Arabic typography. */
  lang: LangSchema.default("en"),
  /**
   * Layout direction override. Default = the language's direction. "ltr" on an Arabic spec keeps
   * the photo on the left for viewers whose LinkedIn UI is LTR (text stays Arabic, right-aligned).
   */
  dir: Direction.optional(),
  layout: Layout.default("text-right-photo-left"),
  eyebrow: z.string().max(60),
  headline: z
    .array(HeadlinePart)
    .min(1)
    .refine((parts) => parts.filter((p) => p.accent).length <= 1, {
      message: "headline may contain at most one accent part",
    }),
  subline: z.string().max(140).optional(),
  chips: z.array(z.string().max(28)).max(4).default([]),
  /** Legacy single proof; still accepted. The fields below can ALL be present at once. */
  proof: Proof.optional(),
  /** Social proof content (each shown when present unless its `decor` toggle is off). */
  avatars: z.object({ count: z.number().int().nonnegative(), label: z.string().max(40), initials: z.array(z.string().max(3)).max(4).optional() }).optional(),
  logos: z.array(z.string()).min(1).max(5).optional(),
  stats: z.array(z.object({ value: z.string().max(12), label: z.string().max(28) })).min(1).max(3).optional(),
  /** One short line in the user's voice ("I make deeptech stories heard."), shown above the headline. */
  quote: z.string().max(90).optional(),
  /** Screenshots of the user's work (1–3) for the "collage" decor. */
  screenshots: z.array(z.url()).max(3).optional(),
  cta: z.string().max(24).optional(),
  /* ── Style choices (all optional: absent = the style's own palette / voice / details) ── */
  /** Curated palette id of the style pack ("brand" = `brand.palette`, generated). */
  palette: z.string().optional(),
  /** Font voice of the style pack ("modern" | "elegant" | "bold"). */
  voice: z.enum(VOICE_IDS).optional(),
  /** Advanced: any registry font, overriding the voice. */
  fonts: z.object({ sans: SansFont.optional(), serif: SerifFont.optional() }).optional(),
  /** Details on/off (absent = the style's default) + decor intensity (Advanced). */
  decor: z.object({
    logos: z.boolean().optional(),
    avatars: z.boolean().optional(),
    stats: z.boolean().optional(),
    chips: z.boolean().optional(),
    quote: z.boolean().optional(),
    cta: z.boolean().optional(),
    special: z.boolean().optional(),
    intensity: z.number().min(0).max(1).optional(),
  }).optional(),
  /** Processed cutout from services/vision (preferred) or a cutout URL. */
  photo: Photo.optional(),
  /** Company brand lock (logo, generated palette, fonts, required elements). */
  brand: Brand.optional(),
  /**
   * Seed for the background lighting ("Shuffle light" = new seed). Same seed → same light.
   * Omitted → the style's canonical lighting. See lighting/engine.ts.
   */
  lightSeed: z.number().int().nonnegative().max(2 ** 32 - 1).optional(),
  /* ── Tuning knobs (set by the art director's fixes; all optional, defaults = canonical look) ── */
  /** Multiplies the headline's max/min fitted size (0.7–1.3). */
  headlineScale: z.number().min(0.7).max(1.3).optional(),
  /** Caps how many chips are shown (0–4). */
  maxChips: z.number().int().min(0).max(4).optional(),
  /** Vertical rhythm of the text column (gaps between label, headline, subline, row): 0.75–1.3. */
  spacing: z.number().min(0.75).max(1.3).optional(),
  /** Extra darkening behind the text column for contrast (0–1). */
  scrim: z.number().min(0).max(1).optional(),
  /* ── Studio controls (all optional; absent = canonical look, pixels unchanged) ── */
  /**
   * Photo nudge from the ideal placement (banner px) + zoom. Clamped by the Studio guardrails so
   * the head never leaves the gap between the profile-photo zone and the text.
   */
  photoAdjust: z.object({
    dx: z.number().min(-90).max(90).default(0),
    dy: z.number().min(-40).max(60).default(0),
    zoom: z.number().min(0.85).max(1.2).default(1),
  }).optional(),
  /**
   * The person is never edited (photo-fidelity rule). `rim` = Studio light: a soft glow in the
   * style's colour drawn BEHIND the person (on by default). `match` = Match lighting: a very subtle
   * exposure/white-balance gain on the person, OFF by default, chosen by the user after a
   * before/after. `relight` is deprecated (old projects) and ignored.
   */
  photoLight: z.object({
    relight: z.number().min(0).max(1).optional(),
    rim: z.boolean().default(true),
    match: z.boolean().default(false),
  }).optional(),
  /**
   * Light knobs as POSITIONS inside the preset's allowed ranges (0 = min, 1 = max), so a user
   * can never push the light outside what the style allows. See lighting/engine.ts adjustLighting.
   */
  light: z.object({
    glow: z.number().min(0).max(1).optional(),
    angle: z.number().min(0).max(1).optional(),
  }).optional(),
});

/** Parsed spec (defaults applied). */
export type BannerSpec = z.output<typeof BannerSpec>;
/** Spec as authored (defaults optional). */
export type BannerSpecInput = z.input<typeof BannerSpec>;
export type HeadlinePart = z.infer<typeof HeadlinePart>;
export type Proof = z.infer<typeof Proof>;
export type Layout = z.infer<typeof Layout>;
export type ProcessedPhoto = z.infer<typeof ProcessedPhoto>;
export type PhotoAdjust = z.output<typeof BannerSpec>["photoAdjust"];
export type Photo = z.infer<typeof Photo>;
export type Brand = z.output<typeof Brand>;
export type BrandInput = z.input<typeof Brand>;
export type RequiredElement = z.infer<typeof RequiredElement>;

/** Layout direction of a parsed spec (explicit override, else the language's direction). */
export const specDir = (spec: Pick<BannerSpec, "lang" | "dir">): Dir => spec.dir ?? langDir(spec.lang);
