import { z } from "zod";
import { LANGS, type HeadlinePart } from "@banner/templates";

/** What the user tells us about themselves (intake form or their own LinkedIn PDF export). */
export const Profile = z.object({
  name: z.string().max(80).optional(),
  role: z.string().min(1).max(120),
  industry: z.string().max(120).optional(),
  skills: z.array(z.string().max(40)).max(12).default([]),
  achievements: z.array(z.string().max(200)).max(8).default([]),
  audience: z.string().max(200).optional(),
  /** What the banner should make people do ("book a call", "hire me", …). */
  goal: z.string().max(200).optional(),
  /** Text extracted from the user's LinkedIn PDF export, if provided. */
  pdfText: z.string().max(20_000).optional(),
});

export const CopyRequest = z.object({
  profile: Profile,
  /** Language of the banner copy. The profile itself may be in any language. */
  lang: z.enum(LANGS),
});

export type Profile = z.input<typeof Profile>;
export type CopyRequest = z.input<typeof CopyRequest>;

/**
 * What the model returns (structured output). A headline is before + ONE accent word + after,
 * so "at most one accent" holds by construction. No length/count constraints here: they are
 * enforced by rules.ts, which can explain a violation back to the model.
 */
export const ModelCopy = z.object({
  headlines: z.array(z.object({
    before: z.string().describe("Words before the accent word (may be empty)."),
    accent: z.string().describe("Exactly ONE word, the emotional/value word that gets the accent font."),
    after: z.string().describe("Words after the accent word (may be empty)."),
  })).describe("Exactly 3 distinct headline options."),
  eyebrow: z.string().describe("The person's role as a short label."),
  subline: z.string().describe("One supporting sentence."),
  chips: z.array(z.string()).describe("2 to 4 short skill/topic labels."),
  cta: z.string().describe("Short call to action."),
  style: z.string().describe("Recommended style id from the list given."),
  styleReason: z.string().describe("One short sentence, in the banner language."),
});
export type ModelCopy = z.infer<typeof ModelCopy>;

/** Final copy: headlines in BannerSpec shape, ready to drop into a spec. */
export type Copy = {
  lang: CopyRequest["lang"];
  headlines: HeadlinePart[][];
  eyebrow: string;
  subline: string;
  chips: string[];
  cta: string;
  style: string;
  styleReason: string;
};

export const toHeadlineParts = (h: ModelCopy["headlines"][number]): HeadlinePart[] =>
  [{ t: h.before.trim() }, { t: h.accent.trim(), accent: true }, { t: h.after.trim() }].filter((p) => p.t.length > 0);
