import { MOODS, newLightSeed, STYLE_PACKS, type Industry as PackIndustry, type Mood, type StylePack, type VoiceId } from "@banner/templates";
import type { Industry } from "./types";

/**
 * Style discovery shared by the quick start gallery and the Studio Style panel:
 * recommendations from the user's industry, mood filtering and "Surprise me".
 */

/** The intake form's industries → the packs' industry vocabulary. */
const INTAKE_TO_PACK: Record<Industry, PackIndustry | null> = {
  tech: "tech", data: "data", saas: "tech", sales: "sales", marketing: "marketing", design: "creative",
  finance: "finance", consulting: "consulting", legal: "legal", health: "health", education: "education", other: null,
};

/**
 * Packs ranked for an industry: packs that list it come first, in the order they list it
 * (a pack's first industries are the ones it was designed for). Others keep the catalogue order.
 */
export function rankStyles(industry: Industry | undefined): StylePack[] {
  const want = industry ? INTAKE_TO_PACK[industry] : null;
  const score = (p: StylePack) => {
    const i = want ? (p.industries as readonly string[]).indexOf(want) : -1;
    return i < 0 ? 100 : i;
  };
  return STYLE_PACKS.map((p, order) => ({ p, s: score(p), order })).sort((a, b) => a.s - b.s || a.order - b.order).map((x) => x.p);
}

/** The top pick for an industry (Midnight Glow when nothing matches). */
export function recommendedStyle(industry: Industry | undefined): string {
  const want = industry ? INTAKE_TO_PACK[industry] : null;
  if (!want) return "midnight-glow";
  return rankStyles(industry)[0]?.id ?? "midnight-glow";
}

export const MOOD_FILTERS = ["all", ...MOODS] as const;
export type MoodFilter = "all" | Mood;
export const matchesMood = (p: StylePack, mood: MoodFilter) => mood === "all" || p.moods.includes(mood);

/** "Surprise me": a random style (never the current one), palette, voice and light. */
export function surprise(current?: string): { style: string; palette: string; voice: VoiceId; lightSeed: number } {
  const pool = STYLE_PACKS.filter((p) => p.id !== current);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
  const pack = pick(pool);
  return { style: pack.id, palette: pick(pack.palettes).id, voice: pick(pack.voices).id, lightSeed: newLightSeed() };
}
