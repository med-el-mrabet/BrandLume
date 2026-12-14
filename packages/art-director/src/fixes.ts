import { z } from "zod";
import type { BannerSpecInput } from "@banner/templates";

/**
 * Every fix is a concrete spec change, so scores → fixes → re-render is fully automatic and
 * every change is logged and replayable.
 */
export const Fix = z.discriminatedUnion("field", [
  z.object({ field: z.literal("headlineScale"), value: z.number().min(0.7).max(1.3), reason: z.string() }),
  z.object({ field: z.literal("accentIndex"), value: z.number().int().min(0).max(7), reason: z.string() }),
  z.object({ field: z.literal("maxChips"), value: z.number().int().min(0).max(4), reason: z.string() }),
  z.object({ field: z.literal("scrim"), value: z.number().min(0).max(1), reason: z.string() }),
  z.object({ field: z.literal("subline"), value: z.null(), reason: z.string() }),
  z.object({ field: z.literal("cta"), value: z.null(), reason: z.string() }),
  z.object({ field: z.literal("layout"), value: z.enum(["text-right-photo-left", "text-center"]), reason: z.string() }),
]);
export type Fix = z.infer<typeof Fix>;
export const FIX_FIELDS = Fix.options.map((o) => o.shape.field.value);

/** Tuning fields the template understands (added to BannerSpec alongside these fixes). */
export type Tunable = Omit<BannerSpecInput, "layout"> & {
  headlineScale?: number;
  maxChips?: number;
  scrim?: number;
  layout?: NonNullable<BannerSpecInput["layout"]> | "text-center";
};

/** Apply fixes in order; later fixes on the same field win. Pure. */
export function applyFixes(spec: Tunable, fixes: Fix[]): Tunable {
  const s: Tunable = structuredClone(spec);
  for (const f of fixes) {
    switch (f.field) {
      case "headlineScale": s.headlineScale = f.value; break;
      case "maxChips": s.maxChips = f.value; s.chips = (s.chips ?? []).slice(0, f.value); break;
      case "scrim": s.scrim = f.value; break;
      case "subline": delete s.subline; break;
      case "cta": delete s.cta; break;
      case "layout": s.layout = f.value; break;
      case "accentIndex": {
        if (f.value < s.headline.length) s.headline = s.headline.map((p, i) => ({ t: p.t, accent: i === f.value }));
        break;
      }
    }
  }
  return s;
}

/** Keep one fix per field (the first, i.e. the most important criterion's) and drop no-ops. */
export function dedupeFixes(spec: Tunable, fixes: Fix[]): Fix[] {
  const seen = new Set<string>();
  return fixes.filter((f) => {
    if (seen.has(f.field)) return false;
    seen.add(f.field);
    const cur = (spec as Record<string, unknown>)[f.field];
    if (f.field === "subline" || f.field === "cta") return cur !== undefined;
    if (f.field === "accentIndex") return !spec.headline[f.value]?.accent;
    return cur !== f.value;
  });
}
