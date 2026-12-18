import { APP_ORIGIN } from "./storage";
import type { About, PhotoAsset } from "@/lib/studio/types";

/**
 * "Try with a sample profile": a fictional person (no real data) with a ready-made cutout that
 * follows the photo rules (1024×1280, head top 12 %, eyes 38 %), so every style shows a face
 * without waiting for the photo pipeline. Uploading a real photo replaces it.
 */
const PEOPLE = {
  en: {
    photo: "alex",
    about: {
      name: "Alex Laurent", role: "Senior Analytics Engineer", company: "Northwind Analytics", industry: "data",
      audience: "product and finance teams", value: "I turn messy data into dashboards leaders actually trust.",
      skills: ["SQL", "dbt", "Snowflake", "Looker"], achievements: ["Cut reporting time from 3 days to 2 hours", "Supported 50+ teams"],
      language: "en", clientsCount: 50, stats: [{ value: "50+", label: "teams supported" }],
    },
  },
  fr: {
    photo: "camille",
    about: {
      name: "Camille Roy", role: "Directrice communication", company: "Maison Lumen", industry: "marketing",
      audience: "les marques B2B", value: "J'aide les marques B2B à raconter une histoire claire, qui fait signer.",
      skills: ["Stratégie", "Relations presse", "Contenu"], achievements: ["120 lancements accompagnés", "Prix Effie 2025"],
      language: "fr", stats: [{ value: "120", label: "lancements" }],
    },
  },
} satisfies Record<"en" | "fr", { photo: string; about: About }>;

export function demoProfile(locale: string): { about: About; photo: PhotoAsset } {
  const p = locale === "fr" ? PEOPLE.fr : PEOPLE.en;
  const url = `${APP_ORIGIN}/samples/people/${p.photo}.webp?v=4`;
  return {
    about: p.about,
    photo: {
      originalKey: `sample:${p.photo}`, originalUrl: url, width: 1024, height: 1280, sample: true,
      processed: {
        id: `sample-${p.photo}`, style: "midnight-glow",
        files: { cutout: url, relit: url },
        canvas: { width: 1024, height: 1280, eyesY: 0.38, headTopY: 0.12, eyesX: 0.5 },
        face: { sizePx: 640, upscaled: false }, warnings: [],
      },
    },
  };
}
