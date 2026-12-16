import { z } from "zod";
import type { BrandInput, HeadlinePart } from "@banner/templates";

/** Fields an admin can unlock for employees (mirrors the brand_locks.unlocked check). */
export const UNLOCKABLE = ["photo", "preset", "tagline", "claim", "chips", "cta"] as const;
export type Unlockable = (typeof UNLOCKABLE)[number];

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** Approved headline: BannerSpec parts with EXACTLY one accent part (hard design rule 1). */
export const Tagline = z
  .array(z.object({ t: z.string().min(1).max(80), accent: z.boolean().optional() }))
  .min(1)
  .refine((p) => p.filter((x) => x.accent).length === 1, { message: "a tagline needs exactly one *accent* word" });

/** brand_locks row as stored (snake_case, see supabase/migrations). */
export const BrandLockRow = z.object({
  org_id: z.uuid(),
  name: z.string(),
  logo_path: z.string().nullable(),
  palette: z.object({ base: Hex, accent: Hex }).nullable(),
  fonts: z.object({ sans: z.enum(["geist", "inter"]), serif: z.enum(["instrument-serif", "playfair"]) }),
  allowed_presets: z.array(z.string()).min(1),
  taglines: z.array(Tagline),
  claims: z.array(z.string().max(140)),
  chips: z.array(z.string().max(28)).max(4),
  cta: z.string().max(24).nullable(),
  required_elements: z.array(z.enum(["logo"])),
  unlocked: z.array(z.enum(UNLOCKABLE)),
});
export type BrandLockRow = z.infer<typeof BrandLockRow>;

/**
 * Editing syntax for taglines: the accent word is wrapped in asterisks.
 *   "Moving freight *faster*."  →  [{t:"Moving freight"},{t:"faster.",accent:true}]
 */
export function parseTagline(src: string): HeadlinePart[] {
  const parts: HeadlinePart[] = [];
  const re = /\*([^*]+)\*/g;
  let last = 0;
  for (let m; (m = re.exec(src)); ) {
    const before = src.slice(last, m.index).trim();
    if (before) parts.push({ t: before });
    parts.push({ t: m[1].trim(), accent: true });
    last = m.index + m[0].length;
  }
  const rest = src.slice(last).trim();
  if (rest) {
    // Punctuation glued to the accent word ("*faster*.") stays with it.
    if (/^[.,!?;:]+$/.test(rest) && parts.length && parts[parts.length - 1].accent) parts[parts.length - 1].t += rest;
    else parts.push({ t: rest });
  }
  return Tagline.parse(parts);
}

export const formatTagline = (parts: HeadlinePart[]) => parts.map((p) => (p.accent ? `*${p.t}*` : p.t)).join(" ");

/** Brand block for the BannerSpec. `logoUrl` is resolved by the worker (asset server). */
export function brandSpec(lock: BrandLockRow, logoUrl?: string): BrandInput {
  return {
    name: lock.name || "Company",
    logo: logoUrl,
    palette: lock.palette ?? undefined,
    fonts: lock.fonts,
    required: lock.required_elements,
  };
}

/** Employee choices for unlocked fields (kits.overrides, validated again by the DB guard). */
export const Overrides = z.object({
  preset: z.string().optional(),
  tagline: z.number().int().nonnegative().optional(),
  claim: z.number().int().nonnegative().optional(),
  chips: z.array(z.string().min(1).max(28)).max(4).optional(),
  cta: z.string().min(1).max(24).optional(),
});
export type Overrides = z.infer<typeof Overrides>;
