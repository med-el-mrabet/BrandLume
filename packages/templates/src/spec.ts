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

export const Layout = z.enum(["text-right-photo-left"]);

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
  /** URL of a background-removed cutout (transparent PNG). */
  photo: z.string().optional(),
});

/** Parsed spec (defaults applied). */
export type BannerSpec = z.output<typeof BannerSpec>;
/** Spec as authored (defaults optional). */
export type BannerSpecInput = z.input<typeof BannerSpec>;
export type HeadlinePart = z.infer<typeof HeadlinePart>;
export type Proof = z.infer<typeof Proof>;
export type Layout = z.infer<typeof Layout>;
