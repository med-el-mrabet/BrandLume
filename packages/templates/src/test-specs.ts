import type { BannerSpecInput } from "./spec";

/** Fixtures used for design QA. Every style must look right with ALL of them. */
export const testSpecs: Record<string, BannerSpecInput> = {
  default: {
    style: "midnight-glow",
    layout: "text-right-photo-left",
    eyebrow: "Senior Analytics Engineer",
    headline: [{ t: "Reliable data." }, { t: "Clear", accent: true }, { t: "dashboards." }],
    subline: "I help logistics teams turn messy pipelines into numbers leadership trusts.",
    chips: ["SQL", "dbt", "Snowflake"],
    proof: { type: "avatars", count: 50, label: "teams supported" },
    cta: "Book 30 min",
  },
  long: {
    style: "midnight-glow",
    layout: "text-right-photo-left",
    eyebrow: "VP Global Supply Chain Transformation",
    headline: [
      { t: "Building smarter, more resilient" },
      { t: "logistics", accent: true },
      { t: "networks across Europe and the Middle East" },
    ],
    subline: "20 years leading operations for 3PLs, retailers and manufacturers in 14 countries.",
    chips: ["Network design", "S&OP", "Warehousing", "Procurement"],
    proof: { type: "stats", items: [{ value: "14", label: "countries" }, { value: "€2B", label: "spend managed" }] },
    cta: "Let's talk",
  },
  short: {
    style: "midnight-glow",
    layout: "text-right-photo-left",
    eyebrow: "Founder",
    headline: [{ t: "Ship" }, { t: "faster.", accent: true }],
    chips: ["AI", "SaaS"],
    proof: { type: "logos", items: ["Northwind", "Contoso", "Fabrikam"] },
  },
};

/**
 * Deliberately broken fixtures: the safe-zone check MUST flag each one.
 * Not part of the gallery; `pnpm render:test` asserts they fail.
 */
export const brokenTestSpecs: Record<string, BannerSpecInput> = {
  "broken-text-left": {
    ...testSpecs.default,
    layout: "text-left",
  },
};
