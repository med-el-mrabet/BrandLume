import type { Swatch } from "./palette";

/**
 * Invented brands for QA (not real companies). Each covers one edge case.
 * `logo` is a small SVG mark in the brand colours: it exercises the image pipeline
 * (tests check that extracting from the logo finds the same primary as `colors`).
 */
export type SampleBrand = {
  id: string;
  name: string;
  edgeCase: string;
  colors: Swatch[];
  /** Hex the generator must pick as primary (null = neutral fallback expected). */
  expectPrimary: string | null;
  logo: string;
};

const mark = (bg: string, shapes: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120">` +
  `<rect width="240" height="120" fill="${bg}"/>${shapes}</svg>`;

export const sampleBrands: SampleBrand[] = [
  {
    id: "tidewater",
    name: "Tidewater Analytics",
    edgeCase: "teal primary + navy secondary",
    colors: [
      { hex: "#ffffff", weight: 0.55 }, { hex: "#0e9f9a", weight: 0.25 }, { hex: "#0b2545", weight: 0.2 },
    ],
    expectPrimary: "#0e9f9a",
    logo: mark("#ffffff", `<circle cx="60" cy="60" r="38" fill="#0e9f9a"/><rect x="110" y="44" width="110" height="32" rx="6" fill="#0b2545"/>`),
  },
  {
    id: "emberline",
    name: "Emberline Studio",
    edgeCase: "warm orange on charcoal",
    colors: [{ hex: "#f2661f", weight: 0.35 }, { hex: "#222222", weight: 0.45 }, { hex: "#f7f3ee", weight: 0.2 }],
    expectPrimary: "#f2661f",
    logo: mark("#222222", `<path d="M40 95 L70 25 L100 95 Z" fill="#f2661f"/><rect x="120" y="50" width="100" height="22" rx="4" fill="#f7f3ee"/>`),
  },
  {
    id: "verdant",
    name: "Verdant Labs",
    edgeCase: "green brand (readability)",
    colors: [{ hex: "#1f9d55", weight: 0.4 }, { hex: "#cdefd9", weight: 0.3 }, { hex: "#ffffff", weight: 0.3 }],
    expectPrimary: "#1f9d55",
    logo: mark("#ffffff", `<rect x="20" y="20" width="80" height="80" rx="40" fill="#cdefd9"/><circle cx="60" cy="60" r="26" fill="#1f9d55"/><rect x="120" y="48" width="100" height="24" rx="4" fill="#1f9d55"/>`),
  },
  {
    id: "crimson",
    name: "Crimson Ledger",
    edgeCase: "red brand (readability)",
    colors: [{ hex: "#c8102e", weight: 0.35 }, { hex: "#f5efe6", weight: 0.5 }, { hex: "#1c1c1c", weight: 0.15 }],
    expectPrimary: "#c8102e",
    logo: mark("#f5efe6", `<rect x="24" y="24" width="72" height="72" fill="#c8102e"/><rect x="120" y="48" width="100" height="24" fill="#1c1c1c"/>`),
  },
  {
    id: "voltline",
    name: "Voltline",
    edgeCase: "neon lime + magenta (tame chroma)",
    colors: [{ hex: "#39ff14", weight: 0.4 }, { hex: "#ff00d4", weight: 0.15 }, { hex: "#0a0a0a", weight: 0.45 }],
    expectPrimary: "#39ff14",
    logo: mark("#0a0a0a", `<path d="M30 20 L60 100 L90 20" stroke="#39ff14" stroke-width="18" fill="none"/><rect x="120" y="50" width="100" height="20" fill="#ff00d4"/><rect x="120" y="76" width="60" height="10" fill="#39ff14"/>`),
  },
  {
    id: "monolith",
    name: "Monolith Partners",
    edgeCase: "black/white-only logo (neutral fallback)",
    colors: [{ hex: "#111111", weight: 0.4 }, { hex: "#ffffff", weight: 0.5 }, { hex: "#8a8a8a", weight: 0.1 }],
    expectPrimary: null,
    logo: mark("#ffffff", `<rect x="30" y="20" width="60" height="80" fill="#111111"/><rect x="120" y="48" width="100" height="24" fill="#8a8a8a"/>`),
  },
];
