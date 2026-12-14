import { z } from "zod";
import { BannerSpec, HeadlinePart, Photo } from "../spec";
import { ThemeTokens } from "../tokens";

/**
 * KitSpec — one JSON for the whole profile kit. The banner is a BannerSpec; every other item
 * reuses the same style, palette, photo, person and seed so the kit reads as one brand.
 * All copy comes from the user (testimonials especially: never invented).
 */

const Headline = z.array(HeadlinePart).min(1).refine((p) => p.filter((x) => x.accent).length <= 1, {
  message: "at most one accent part",
});

export const KitSpec = z.object({
  style: z.string().min(1),
  palette: ThemeTokens.optional(),
  /** Drives every deterministic variation (calendar days, avatar order…). Same seed ⇒ same kit. */
  seed: z.number().int().nonnegative().default(1),
  photo: Photo.optional(),
  person: z.object({
    name: z.string().min(1).max(40),
    role: z.string().max(60),
    company: z.string().max(40).optional(),
    website: z.url().optional(),
    email: z.email().optional(),
    phone: z.string().max(24).optional(),
    location: z.string().max(40).optional(),
  }),
  /** Banner copy (style/palette/photo come from the kit). */
  banner: BannerSpec.omit({ style: true, palette: true, photo: true }),

  bookCall: z.object({
    headline: Headline,
    subline: z.string().max(90).optional(),
    cta: z.string().max(24).default("Book a call"),
    duration: z.string().max(12).default("30 min"),
  }).optional(),
  website: z.object({
    headline: Headline.optional(),
    cta: z.string().max(24).default("Visit website"),
    /** Filled by the kit builder: Playwright screenshot of person.website (asset URL). */
    screenshot: z.url().optional(),
  }).optional(),
  testimonial: z.object({
    quote: z.string().min(1).max(280),
    author: z.string().min(1).max(40),
    authorRole: z.string().max(60).optional(),
    authorPhoto: z.url().optional(),
    rating: z.number().min(1).max(5).default(5),
  }).optional(),
  guide: z.object({
    kicker: z.string().max(24).default("Free guide"),
    title: z.string().min(1).max(60),
    /** Words of `title` to set in the accent serif (must appear in the title). */
    accent: z.string().max(30).optional(),
    subtitle: z.string().max(90).optional(),
    cta: z.string().max(24).default("Download free"),
  }).optional(),
  posts: z.object({
    quote: z.object({ text: Headline, attribution: z.string().max(60).optional() }).optional(),
    announcement: z.object({
      kicker: z.string().max(24),
      headline: Headline,
      body: z.string().max(220).optional(),
      cta: z.string().max(24).optional(),
      date: z.string().max(24).optional(),
    }).optional(),
  }).default({}),
});

export type KitSpec = z.output<typeof KitSpec>;
export type KitSpecInput = z.input<typeof KitSpec>;

/** Every kit item, its CSS size (exported at 2×) and which spec content it needs. */
export const KIT_ITEMS = {
  "banner": { w: 1584, h: 396, group: "LinkedIn", label: "Banner" },
  "profile-400": { w: 400, h: 400, group: "LinkedIn", label: "Profile photo 400" },
  "profile-800": { w: 800, h: 800, group: "LinkedIn", label: "Profile photo 800" },
  "featured-book-call": { w: 1200, h: 627, group: "Featured", label: "Book a call" },
  "featured-website": { w: 1200, h: 627, group: "Featured", label: "Visit my website" },
  "featured-testimonial": { w: 1200, h: 627, group: "Featured", label: "Testimonial" },
  "featured-guide": { w: 1200, h: 627, group: "Featured", label: "Download my guide" },
  "post-quote": { w: 1080, h: 1350, group: "Posts", label: "Quote post" },
  "post-announcement": { w: 1080, h: 1350, group: "Posts", label: "Announcement post" },
  "video-background": { w: 1920, h: 1080, group: "Video", label: "Video-call background" },
  "email-signature": { w: 600, h: 180, group: "Email", label: "Email signature" },
} as const;
export type KitItemId = keyof typeof KIT_ITEMS;

/** Items this spec can produce (no testimonial without a user-provided quote, etc.). */
export function kitItemsFor(spec: KitSpec): KitItemId[] {
  const has: Record<KitItemId, boolean> = {
    "banner": true,
    "profile-400": !!spec.photo,
    "profile-800": !!spec.photo,
    "featured-book-call": !!spec.bookCall,
    "featured-website": !!spec.website && !!spec.person.website,
    "featured-testimonial": !!spec.testimonial,
    "featured-guide": !!spec.guide,
    "post-quote": !!spec.posts.quote,
    "post-announcement": !!spec.posts.announcement,
    "video-background": true,
    "email-signature": true,
  };
  return (Object.keys(KIT_ITEMS) as KitItemId[]).filter((k) => has[k]);
}

/** Deterministic PRNG (mulberry32): all "random" kit variation derives from spec.seed. */
export function seeded(seed: number, salt = 0) {
  let a = (seed * 2654435761 + salt * 40503) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
