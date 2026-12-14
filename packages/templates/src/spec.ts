import { z } from "zod";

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
 * "text-left" exists ONLY as a QA fixture: it puts the text over the profile photo so the
 * renderer's safe-zone check has a known-bad case to flag. Never offer it to users.
 */
export const Layout = z.enum(["text-right-photo-left", "text-left"]);

/**
 * Output of the vision service's POST /process-photo (only the fields templates need;
 * extra fields are stripped). The cutout canvas follows the photo rules: eyes at canvas.eyesY,
 * head top at canvas.headTopY, eyes centred at canvas.eyesX.
 */
export const ProcessedPhoto = z.object({
  id: z.string(),
  files: z.object({
    cutout: z.url(),
    relit: z.url(),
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

/** Either a plain image URL (treated as an already-aligned cutout) or a processed photo. */
export const Photo = z.union([z.url(), ProcessedPhoto]);

export const BannerSpec = z.object({
  style: z.string().min(1),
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
  proof: Proof.optional(),
  cta: z.string().max(24).optional(),
  /** Processed cutout from services/vision (preferred) or a cutout URL. */
  photo: Photo.optional(),
});

/** Parsed spec (defaults applied). */
export type BannerSpec = z.output<typeof BannerSpec>;
/** Spec as authored (defaults optional). */
export type BannerSpecInput = z.input<typeof BannerSpec>;
export type HeadlinePart = z.infer<typeof HeadlinePart>;
export type Proof = z.infer<typeof Proof>;
export type Layout = z.infer<typeof Layout>;
export type ProcessedPhoto = z.infer<typeof ProcessedPhoto>;
export type Photo = z.infer<typeof Photo>;
