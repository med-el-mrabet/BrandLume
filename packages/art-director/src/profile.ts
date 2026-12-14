import { z } from "zod";

/** What we know about the person. Pasted by the user or parsed from their LinkedIn PDF export. */
export const Profile = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  role: z.string(),
  company: z.string().optional(),
  industry: z.string(),
  /** BCP-47-ish language code for all generated copy, e.g. "en", "fr". */
  language: z.string().min(2).max(8).default("en"),
  audience: z.string(),
  /** One sentence: what they do and for whom. */
  value: z.string(),
  achievements: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  clients: z.array(z.string()).max(4).optional(),
  clientsCount: z.number().int().positive().optional(),
  stats: z.array(z.object({ value: z.string(), label: z.string() })).max(3).optional(),
  /** Preferred style id; otherwise picked from the industry. */
  style: z.string().optional(),
});
export type Profile = z.output<typeof Profile>;
export type ProfileInput = z.input<typeof Profile>;
