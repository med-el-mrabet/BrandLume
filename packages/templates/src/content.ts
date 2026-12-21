/**
 * What a banner SHOWS = the user's content × the detail toggles (spec.decor) × the style's
 * defaults. Content never depends on the style, so switching styles keeps everything; a style
 * only decides which details are on by default.
 */
import type { BannerSpec } from "./spec";
import { getPack } from "../styles";
import type { DecorKey } from "../styles/types";

export type AvatarsContent = { count: number; label: string; initials?: string[] };
export type StatItem = { value: string; label: string };

export type BannerContent = {
  avatars?: AvatarsContent;
  logos?: string[];
  stats?: StatItem[];
  chips: string[];
  quote?: string;
  cta?: string;
  /**
   * Where the avatar proof sits: "lead" (above the headline, the role moves to a top-left pill)
   * or "row" (bottom row) when the client logos already take the top-left zone.
   */
  avatarsAt: "lead" | "row";
};

/** A client logo is an uploaded/linked IMAGE (http(s) or data:image URL) or else a NAME set in type. */
export const isLogoImage = (s: string) => /^(https?:\/\/|data:image\/)/i.test(s.trim());

/** The user's content, whatever the style (legacy `proof` merged in). */
export function rawContent(spec: Pick<BannerSpec, "proof" | "avatars" | "logos" | "stats">) {
  const p = spec.proof;
  return {
    avatars: spec.avatars ?? (p?.type === "avatars" ? { count: p.count, label: p.label, initials: p.initials } : undefined),
    logos: spec.logos ?? (p?.type === "logos" ? p.items : undefined),
    stats: spec.stats ?? (p?.type === "stats" ? p.items : undefined),
  };
}

export function isDecorOn(spec: Pick<BannerSpec, "style" | "decor">, key: DecorKey): boolean {
  return spec.decor?.[key] ?? getPack(spec.style).decor.defaults[key];
}

export function bannerContent(spec: BannerSpec): BannerContent {
  const raw = rawContent(spec);
  const on = (k: DecorKey) => isDecorOn(spec, k);
  const logos = on("logos") && raw.logos?.length ? raw.logos.slice(0, 4) : undefined;
  const avatars = on("avatars") ? raw.avatars : undefined;
  return {
    avatars,
    logos,
    stats: on("stats") && raw.stats?.length ? raw.stats.slice(0, 3) : undefined,
    chips: on("chips") ? spec.chips : [],
    quote: on("quote") && spec.quote?.trim() ? spec.quote.trim() : undefined,
    cta: on("cta") && spec.cta?.trim() ? spec.cta : undefined,
    avatarsAt: logos ? "row" : "lead",
  };
}
