/**
 * Shared Studio types (client + server). One StudioDoc per project = ONE brand state: every
 * artboard (banner, profile photo, featured cards, posts) reads style, palette, fonts and light
 * from `doc.banner`, so a change on one artboard updates all of them.
 */
import type { BannerSpecInput, FeaturedContent, HeadlinePart, PostContent, ProfileArt } from "@banner/templates";

export type { ProfileArt };

export const UI_LANGS = ["en", "fr"] as const;
export type CopyLang = (typeof UI_LANGS)[number];

export const INDUSTRIES = [
  "tech", "data", "saas", "sales", "marketing", "consulting", "finance", "health", "design", "education", "legal", "other",
] as const;
export type Industry = (typeof INDUSTRIES)[number];

export type About = {
  name: string;
  role: string;
  company: string;
  industry: Industry;
  /** Who they help. */
  audience: string;
  /** One sentence: what they do and for whom. */
  value: string;
  skills: string[];
  achievements: string[];
  language: CopyLang;
  clientsCount?: number;
  clients?: string[];
  stats?: { value: string; label: string }[];
};

export type PhotoWarning = { code: string; message: string };

/** POST /process-photo result (vision service), stored with the project. */
export type ProcessedPhotoResult = {
  id: string;
  style: string;
  /** `cutout` = the person, untouched (photo-fidelity rule). `relit*`: deprecated, old projects only. */
  files: { cutout: string; relit?: string; relit_norim?: string; aligned?: string; profile_800?: string; profile_400?: string };
  canvas: { width: number; height: number; eyesY: number; headTopY: number; eyesX: number; bottomCut?: number | null };
  face: { sizePx: number; upscaled: boolean };
  warnings: PhotoWarning[];
};

export type PhotoAsset = {
  originalKey: string;
  originalUrl: string;
  width: number;
  height: number;
  processed?: ProcessedPhotoResult;
  /** Set after a background touch-up (new cutout/relit files in storage). */
  touchedUp?: boolean;
  /** Demo mode: the sample person's ready-made cutout (no original upload, no touch-up). */
  sample?: boolean;
};

export type FeaturedCard = FeaturedContent & { id: string };
export type PostDoc = PostContent & { id: string };

export type StudioDoc = {
  v: 1;
  banner: BannerSpecInput;
  /** "original" | curated palette id | "custom" | "brand" (from logo/URL). */
  paletteId: string;
  /** Headline suggestions (3) from the copywriter; "Regenerate" replaces them. */
  copy?: { options: HeadlinePart[][]; source: string };
  profile: ProfileArt;
  featured: FeaturedCard[];
  posts: PostDoc[];
};

export type CriterionDTO = { id: string; label: string; score: number; pass: boolean; soft?: boolean; summary: string };

export type VariantDTO = {
  id: string;
  spec: BannerSpecInput;
  /** null = not scored (engine down → rule-based fallback). */
  score: number | null;
  hardFail: boolean;
  /** Rendered PNG; null for fallback variants (shown live instead). */
  png: string | null;
  criteria: CriterionDTO[];
};

export type ProjectDTO = {
  id: string;
  name: string;
  stage: "start" | "studio";
  about: About | null;
  photo: PhotoAsset | null;
  doc: StudioDoc | null;
  variants: VariantDTO[] | null;
  thumb: string | null;
  createdAt: number;
  updatedAt: number;
};

export type VersionDTO = { id: string; name: string; kind: "manual" | "auto"; createdAt: number; doc: StudioDoc };
