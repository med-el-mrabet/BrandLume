/**
 * Style test matrix: every style × every palette (+ the user's brand colours) × every layout ×
 * 3 profiles (short headline, very long headline, no photo) must pass the deterministic checks
 * (safe zones, light contrast, photo-zone light, text fit, typography). Run: `pnpm test:styles`.
 */
import type { BannerSpecInput } from "./spec";
import { STYLE_PACKS } from "../styles";
import { USER_LAYOUTS } from "../styles/types";

/** A deliberately awkward brand (bright yellow base, light green accent): must be auto-corrected. */
export const MATRIX_BRAND = { name: "Brightside", palette: { base: "#f2c14e", accent: "#7ee081" }, required: [] as [] };

export type MatrixProfile = "short" | "long" | "nophoto";

/** The three profiles. `photo` = URL of a cutout (the committed silhouette in tests). */
export function matrixProfiles(photo: string): Record<MatrixProfile, BannerSpecInput> {
  return {
    short: {
      style: "midnight-glow",
      eyebrow: "Founder",
      headline: [{ t: "Ship" }, { t: "faster.", accent: true }],
      chips: ["AI", "SaaS"],
      logos: ["Northwind", "Contoso", "Fabrikam"],
      cta: "Book a call",
      photo,
    },
    long: {
      style: "midnight-glow",
      eyebrow: "VP Global Supply Chain Transformation",
      quote: "I make complex supply chains simple to run.",
      headline: [
        { t: "Building smarter, more resilient" },
        { t: "logistics", accent: true },
        { t: "networks across Europe and the Middle East" },
      ],
      subline: "20 years leading operations for 3PLs, retailers and manufacturers in 14 countries.",
      chips: ["Network design", "S&OP", "Warehousing", "Procurement"],
      avatars: { count: 120, label: "clients served" },
      stats: [{ value: "14", label: "countries" }, { value: "€2B", label: "spend managed" }],
      cta: "Let's talk",
      photo,
    },
    nophoto: {
      style: "midnight-glow",
      eyebrow: "Senior Analytics Engineer",
      headline: [{ t: "Reliable data." }, { t: "Clear", accent: true }, { t: "dashboards." }],
      subline: "I help logistics teams turn messy pipelines into numbers leadership trusts.",
      chips: ["SQL", "dbt", "Snowflake"],
      avatars: { count: 50, label: "teams supported" },
      stats: [{ value: "+40%", label: "faster reports" }],
      cta: "Book 30 min",
    },
  };
}

export type MatrixJob = { id: string; style: string; palette: string; layout: string; profile: MatrixProfile; spec: BannerSpecInput };

/** Every job of the matrix (optionally only some styles). */
export function styleMatrix(photo: string, only?: string[]): MatrixJob[] {
  const profiles = matrixProfiles(photo);
  const jobs: MatrixJob[] = [];
  for (const pack of STYLE_PACKS) {
    if (only?.length && !only.includes(pack.id)) continue;
    const palettes = [...pack.palettes.map((p) => p.id), "brand"];
    for (const palette of palettes) {
      for (const layout of USER_LAYOUTS) {
        for (const [profile, base] of Object.entries(profiles) as [MatrixProfile, BannerSpecInput][]) {
          const spec: BannerSpecInput = {
            ...base, style: pack.id, layout, palette,
            ...(palette === "brand" ? { brand: MATRIX_BRAND } : {}),
          };
          jobs.push({ id: `${pack.id}--${palette}--${layout}--${profile}`, style: pack.id, palette, layout, profile, spec });
        }
      }
    }
  }
  return jobs;
}
