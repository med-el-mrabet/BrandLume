import type { BannerSpecInput } from "./spec";
import { placeholderLogoSvg, svgDataUri } from "./placeholders";

/**
 * Fictional sample profiles for the app's marketing surfaces (landing marquee, before/after,
 * style gallery). Generic roles and invented company names only — never real people or brands.
 * Rendered by the real engine (`pnpm samples` → apps/web/public/samples/<id>.png).
 * Colourways use the brand theme generator; omitted palette = the preset's own colours.
 */
export type ShowcaseSample = {
  id: string;
  /** Industry tag used by the landing gallery filter. */
  industry: "tech" | "data" | "sales" | "consulting" | "creative" | "finance" | "health";
  /** Colourway label shown in galleries. */
  colourway: string;
  /** Fictional person, for the profile mockup (initials avatar only). */
  person: { name: string; title: string; location: string };
  spec: BannerSpecInput;
};

const base = { style: "midnight-glow", layout: "text-right-photo-left" } as const;

export const showcaseSamples: ShowcaseSample[] = [
  {
    id: "analytics",
    industry: "data",
    colourway: "Original",
    person: { name: "Alex Laurent", title: "Senior Analytics Engineer", location: "Lyon, France" },
    spec: {
      ...base, lang: "en", lightSeed: 1252453030,
      eyebrow: "Senior Analytics Engineer",
      headline: [{ t: "Reliable data." }, { t: "Clear", accent: true }, { t: "dashboards." }],
      subline: "I help logistics teams turn messy pipelines into numbers leadership trusts.",
      chips: ["SQL", "dbt", "Snowflake"],
      proof: { type: "avatars", count: 50, label: "teams supported", initials: ["AL", "MR", "JS", "KD"] },
      cta: "Book 30 min",
    },
  },
  {
    id: "founder",
    industry: "tech",
    colourway: "Violet",
    person: { name: "Sam Okafor", title: "Founder", location: "Berlin, Germany" },
    spec: {
      ...base, lang: "en", lightSeed: 401,
      eyebrow: "Founder · Devtools",
      headline: [{ t: "Ship" }, { t: "faster", accent: true }, { t: "with fewer meetings." }],
      subline: "Building the async review tool engineering teams actually enjoy.",
      chips: ["DevEx", "AI", "SaaS"],
      proof: { type: "logos", items: ["Northwind", "Contoso", "Fabrikam"] },
      brand: { name: "Sample", palette: { base: "#3b1f8f", accent: "#c4a1ff" }, fonts: { sans: "geist", serif: "instrument-serif" } },
    },
  },
  {
    id: "sales",
    industry: "sales",
    colourway: "Emerald",
    person: { name: "Jordan Meyer", title: "Head of Sales", location: "Amsterdam, NL" },
    spec: {
      ...base, lang: "en", lightSeed: 9031,
      eyebrow: "Head of Sales · B2B SaaS",
      headline: [{ t: "Pipelines that close," }, { t: "quarter", accent: true }, { t: "after quarter." }],
      subline: "I build outbound teams that hit plan without burning out.",
      chips: ["Outbound", "MEDDICC", "Enablement"],
      proof: { type: "stats", items: [{ value: "3×", label: "pipeline" }, { value: "40", label: "reps hired" }] },
      cta: "Let's talk",
      brand: { name: "Sample", palette: { base: "#0b6e4f", accent: "#f2c14e" }, fonts: { sans: "inter", serif: "playfair" } },
    },
  },
  {
    id: "consultant-fr",
    industry: "consulting",
    colourway: "Bordeaux",
    person: { name: "Camille Roche", title: "Consultante en stratégie", location: "Paris, France" },
    spec: {
      ...base, lang: "fr", lightSeed: 77120,
      eyebrow: "Consultante en stratégie",
      headline: [{ t: "Des décisions" }, { t: "claires,", accent: true }, { t: "plus vite." }],
      subline: "J'accompagne les comités de direction dans leurs choix de croissance.",
      chips: ["Stratégie", "M&A", "Pricing"],
      proof: { type: "avatars", count: 120, label: "dirigeants accompagnés", initials: ["CR", "LM", "PB", "AT"] },
      cta: "Prendre rendez-vous",
      brand: { name: "Sample", palette: { base: "#6d1b2f", accent: "#f0b6a0" }, fonts: { sans: "inter", serif: "playfair" } },
    },
  },
  {
    id: "designer",
    industry: "creative",
    colourway: "Ember",
    person: { name: "Riley Chen", title: "Product Designer", location: "London, UK" },
    spec: {
      ...base, lang: "en", lightSeed: 31337,
      eyebrow: "Product Designer",
      headline: [{ t: "Interfaces people" }, { t: "remember.", accent: true }],
      subline: "Design systems and onboarding flows for fintech and health apps.",
      chips: ["Figma", "Design systems", "UX research"],
      proof: { type: "stats", items: [{ value: "12", label: "apps shipped" }, { value: "4.8", label: "store rating" }] },
      brand: { name: "Sample", palette: { base: "#7a2e0e", accent: "#ffb36b" }, fonts: { sans: "geist", serif: "instrument-serif" } },
    },
  },
  {
    id: "finance",
    industry: "finance",
    colourway: "Teal",
    person: { name: "Morgan Diallo", title: "CFO", location: "Brussels, Belgium" },
    spec: {
      ...base, lang: "en", lightSeed: 5150,
      eyebrow: "CFO · Scale-ups",
      headline: [{ t: "Finance that funds" }, { t: "growth.", accent: true }],
      subline: "From Series A to profitability: forecasting, fundraising, controls.",
      chips: ["FP&A", "Fundraising", "M&A"],
      proof: { type: "stats", items: [{ value: "€80M", label: "raised" }, { value: "5", label: "exits" }] },
      cta: "Book a call",
      brand: { name: "Sample", palette: { base: "#0d5c63", accent: "#7ee0d0" }, fonts: { sans: "inter", serif: "instrument-serif" } },
    },
  },
  {
    id: "health-fr",
    industry: "health",
    colourway: "Original",
    person: { name: "Nora Benali", title: "Directrice des soins", location: "Montréal, Canada" },
    spec: {
      ...base, lang: "fr", lightSeed: 2024,
      eyebrow: "Directrice des soins infirmiers",
      headline: [{ t: "Des équipes soignantes" }, { t: "sereines.", accent: true }],
      subline: "Organisation, qualité des soins et fidélisation des talents à l'hôpital.",
      chips: ["Qualité", "Management", "Santé"],
      proof: { type: "avatars", count: 300, label: "soignants formés", initials: ["NB", "EL", "MS", "TR"] },
    },
  },
  {
    id: "ml",
    industry: "tech",
    colourway: "Indigo",
    person: { name: "Taylor Novak", title: "ML Engineer", location: "Zurich, Switzerland" },
    spec: {
      ...base, lang: "en", lightSeed: 88001,
      eyebrow: "Machine Learning Engineer",
      headline: [{ t: "Models that hold up in" }, { t: "production.", accent: true }],
      subline: "Evaluation, retrieval and MLOps for teams moving past the demo.",
      chips: ["PyTorch", "RAG", "MLOps", "Evals"],
      proof: { type: "logos", items: ["Contoso", "Fabrikam", "Tailspin"] },
      cta: "Say hello",
      brand: { name: "Sample", palette: { base: "#26206e", accent: "#8fa8ff" }, fonts: { sans: "geist", serif: "instrument-serif" } },
    },
  },
];

const teamBrand = {
  name: "Northwind",
  logo: svgDataUri(placeholderLogoSvg("Northwind")),
  palette: { base: "#0b6e4f", accent: "#f2c14e" },
  fonts: { sans: "inter", serif: "playfair" },
  required: ["logo"],
} as const;

/** Company mode demo: one fictional brand lock, three employees (landing "For teams"). */
export const teamSamples: ShowcaseSample[] = [
  {
    id: "team-cs", industry: "sales", colourway: "Northwind",
    person: { name: "Lee Moreau", title: "Customer Success Lead", location: "Lisbon, Portugal" },
    spec: {
      ...base, lang: "en", lightSeed: 610, brand: { ...teamBrand, required: [...teamBrand.required] },
      eyebrow: "Customer Success Lead",
      headline: [{ t: "Onboarding that" }, { t: "sticks.", accent: true }],
      subline: "Helping 300+ customers go live in under 30 days.",
      chips: ["Onboarding", "Renewals"],
      proof: { type: "avatars", count: 300, label: "customers onboarded", initials: ["LM", "AR", "JT", "PK"] },
      cta: "Say hello",
    },
  },
  {
    id: "team-eng", industry: "tech", colourway: "Northwind",
    person: { name: "Kai Andersen", title: "Staff Engineer", location: "Copenhagen, Denmark" },
    spec: {
      ...base, lang: "en", lightSeed: 1987, brand: { ...teamBrand, required: [...teamBrand.required] },
      eyebrow: "Staff Engineer · Platform",
      headline: [{ t: "Infrastructure you never" }, { t: "notice.", accent: true }],
      subline: "Keeping 40 product teams shipping on a calm, boring platform.",
      chips: ["Kubernetes", "Go", "SRE"],
      cta: "Join the team",
    },
  },
  {
    id: "team-mkt", industry: "creative", colourway: "Northwind",
    person: { name: "Inès Garnier", title: "Responsable marketing", location: "Nantes, France" },
    spec: {
      ...base, lang: "fr", lightSeed: 4242, brand: { ...teamBrand, required: [...teamBrand.required] },
      eyebrow: "Responsable marketing",
      headline: [{ t: "Des marques qu'on" }, { t: "retient.", accent: true }],
      subline: "Contenu, lancements et communauté pour la logistique durable.",
      chips: ["Contenu", "Lancements", "SEO"],
      proof: { type: "stats", items: [{ value: "12k", label: "abonnés" }, { value: "6", label: "lancements" }] },
    },
  },
];
