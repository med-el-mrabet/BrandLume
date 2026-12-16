import type { BannerSpecInput } from "./spec";
import { placeholderLogoSvg, svgDataUri } from "./placeholders";

/**
 * Fictional sample profiles for the app's marketing surfaces: ONE per style (landing showcase,
 * style gallery, before/after, sign-in page). Invented names, roles and companies only — never real
 * people or brands. Photos are faceless placeholder busts (apps/web/public/samples/people/*.svg,
 * scripts/people/make-placeholders.mjs); swap in model-released photos with the same file names.
 * Rendered by the real engine: `pnpm samples` → apps/web/public/samples/<id>.webp.
 */
export type ShowcaseSample = {
  /** Sample id (= the style id for the 12 style samples). */
  id: string;
  /** Kept for the "For teams" samples (filter label); style samples filter by their pack. */
  industry: string;
  /** Colourway label shown in galleries. */
  colourway: string;
  /** Fictional person, for profile mockups. `photo` = placeholder bust (public URL). */
  person: { name: string; title: string; location: string; photo?: string };
  spec: BannerSpecInput;
};

/** Bump when the placeholder SVGs change (the renderer caches by spec, not by file contents). */
const PEOPLE_V = 2;
const person = (id: string) => `/samples/people/${id}.svg?v=${PEOPLE_V}`;

const H = (...parts: (string | [string])[]) => parts.map((p) => (Array.isArray(p) ? { t: p[0], accent: true } : { t: p }));

export const showcaseSamples: ShowcaseSample[] = [
  {
    id: "midnight-glow", industry: "data", colourway: "Electric",
    person: { name: "Alex Laurent", title: "Senior Analytics Engineer", location: "Lyon, France", photo: person("alex") },
    spec: {
      style: "midnight-glow", lang: "en", lightSeed: 1252453030, photo: person("alex"),
      eyebrow: "Senior Analytics Engineer",
      headline: H("Reliable data.", ["Clear"], "dashboards."),
      subline: "I help logistics teams turn messy pipelines into numbers leadership trusts.",
      chips: ["SQL", "dbt", "Snowflake"],
      avatars: { count: 50, label: "teams supported", initials: ["AL", "MR", "JS", "KD"] },
      cta: "Book 30 min",
    },
  },
  {
    id: "ember-noir", industry: "ai", colourway: "Ember",
    person: { name: "Sam Okafor", title: "AI Automation Engineer", location: "Berlin, Germany", photo: person("sam") },
    spec: {
      style: "ember-noir", lang: "en", lightSeed: 401, photo: person("sam"),
      eyebrow: "AI automation · Full-stack",
      headline: H("Your processes,", ["automated"], "end to end."),
      subline: "Reliable AI systems for growing teams, from first audit to production.",
      chips: ["n8n", "Python", "OpenAI"],
      stats: [{ value: "40+", label: "systems shipped" }],
      cta: "Book a call",
    },
  },
  {
    id: "deeptech-magenta", industry: "deeptech", colourway: "Magenta",
    person: { name: "Camille Roy", title: "Directrice communication", location: "Toulouse, France", photo: person("camille") },
    spec: {
      style: "deeptech-magenta", lang: "fr", layout: "photo-right", lightSeed: 7713, photo: person("camille"),
      eyebrow: "Communication deeptech externalisée",
      quote: "Je fais entendre les deeptech qui le méritent.",
      headline: H("La deeptech,", "enfin", ["comprise."]),
      chips: ["Spatial", "Défense", "Tech souveraine"],
      logos: ["Orbitale", "Quantix", "Nexum"],
      cta: "Réserver un appel",
    },
  },
  {
    id: "crimson-grid", industry: "sales", colourway: "Crimson",
    person: { name: "Theo Martin", title: "Revenue Systems Lead", location: "Brussels, Belgium", photo: person("theo") },
    spec: {
      style: "crimson-grid", lang: "en", lightSeed: 3301, photo: person("theo"),
      eyebrow: "Funnels · RevOps",
      headline: H("Take back control of your", ["pipeline."]),
      stats: [{ value: "€1.4M", label: "pipeline a year" }, { value: "5 days", label: "to deploy" }],
      avatars: { count: 50, label: "systems implemented", initials: ["TM", "LB", "AR", "CJ"] },
      cta: "Get the audit",
    },
  },
  {
    id: "gold-prestige", industry: "coaching", colourway: "Champagne",
    person: { name: "Noor Haddad", title: "Executive Coach", location: "Dubai, UAE", photo: person("noor") },
    spec: {
      style: "gold-prestige", lang: "en", lightSeed: 2207, photo: person("noor"),
      eyebrow: "Executive coach",
      headline: H("Lead with", ["calm"], "under pressure."),
      subline: "Coaching for founders and C-level leaders facing their next big decision.",
      chips: ["Leadership", "Decisions", "Boards"],
      avatars: { count: 120, label: "leaders coached", initials: ["NH", "PB", "EL", "MK"] },
      cta: "Book a session",
    },
  },
  {
    id: "emerald-capital", industry: "finance", colourway: "Emerald",
    person: { name: "Jordan Meyer", title: "Fundraising Advisor", location: "Amsterdam, NL", photo: person("jordan") },
    spec: {
      style: "emerald-capital", lang: "en", lightSeed: 9031, photo: person("jordan"),
      eyebrow: "Fundraising & M&A advisor",
      headline: H("Raise your next round with", ["confidence."]),
      subline: "Get your free fundraising readiness checklist.",
      stats: [{ value: "20+", label: "countries" }, { value: "1K+", label: "decks reviewed" }],
      cta: "Get the checklist",
    },
  },
  {
    id: "violet-pulse", industry: "marketing", colourway: "Violet",
    person: { name: "Lucas Moreau", title: "Fondateur, agence B2B", location: "Paris, France", photo: person("lucas") },
    spec: {
      style: "violet-pulse", lang: "fr", layout: "photo-right", lightSeed: 5150, photo: person("lucas"),
      eyebrow: "Fondateur · Studio d'acquisition",
      headline: H("Un système", ["d'acquisition"], "B2B pour PME."),
      subline: "Prospection, contenu et automatisations qui remplissent votre agenda.",
      chips: ["LinkedIn", "Outbound", "CRM"],
      cta: "Échanger en visio",
    },
  },
  {
    id: "arctic-teal", industry: "operations", colourway: "Arctic",
    person: { name: "Amara Diallo", title: "Freight Growth Partner", location: "Rotterdam, NL", photo: person("amara") },
    spec: {
      style: "arctic-teal", lang: "en", lightSeed: 8128, photo: person("amara"),
      eyebrow: "Freight growth partner",
      headline: H("More qualified", ["shippers,"], "every month."),
      subline: "LinkedIn outbound and content built for freight forwarders.",
      chips: ["Deal flow", "Outbound", "Freight brand"],
      avatars: { count: 30, label: "forwarders supported", initials: ["AD", "RV", "KS", "MO"] },
      cta: "Schedule a call",
    },
  },
  {
    id: "teal-copper", industry: "finance", colourway: "Teal & copper",
    person: { name: "Maria Castelo", title: "Tax Advisor", location: "Lisbon, Portugal", photo: person("maria") },
    spec: {
      style: "teal-copper", lang: "en", layout: "photo-right", lightSeed: 6402, photo: person("maria"),
      eyebrow: "Tax advisor for small businesses",
      headline: H("I make taxes make", ["sense."]),
      subline: "Clarity first. Strategy second. No jargon.",
      chips: ["Tax strategy", "Small business", "Education"],
      logos: ["Keepwell", "Ledgerly", "Taxwise"],
      cta: "Free clarity call",
    },
  },
  {
    id: "periwinkle-glass", industry: "creative", colourway: "Periwinkle",
    person: { name: "Kai Bennett", title: "Creator & Course Builder", location: "London, UK", photo: person("kai") },
    spec: {
      style: "periwinkle-glass", lang: "en", lightSeed: 1188, photo: person("kai"),
      eyebrow: "Creator · Weekly AI playbooks",
      headline: H("Growth on LinkedIn, made", ["simple."]),
      subline: "Practical playbooks for founders who want an audience without the grind.",
      avatars: { count: 80, label: "founders trust me", initials: ["KB", "SN", "TF", "LM"] },
      logos: ["Northwind", "Contoso", "Fabrikam"],
      cta: "Get the playbook",
    },
  },
  {
    id: "clean-light", industry: "ecommerce", colourway: "Sky",
    person: { name: "Ines Garcia", title: "Ads Strategist for Shopify brands", location: "Madrid, Spain", photo: person("ines") },
    spec: {
      style: "clean-light", lang: "en", lightSeed: 4040, photo: person("ines"),
      eyebrow: "For Shopify e-commerce brands",
      headline: H("Grow your store with", ["smarter"], "ads."),
      chips: ["Google Ads", "Meta", "Shopify"],
      stats: [{ value: "$742K", label: "revenue managed" }],
      cta: "Visit my website",
    },
  },
  {
    id: "editorial-blush", industry: "coaching", colourway: "Blush",
    person: { name: "Elena Rossi", title: "Mindset Coach & Speaker", location: "Milan, Italy", photo: person("elena") },
    spec: {
      style: "editorial-blush", lang: "en", lightSeed: 2626, photo: person("elena"),
      eyebrow: "Mindset coach · Keynote speaker",
      headline: H("Reclaim your", ["confidence"], "at work."),
      subline: "Coaching for women leaders stuck between ambition and burnout.",
      chips: ["Keynotes", "1:1 coaching", "Workshops"],
      cta: "Book a session",
    },
  },
];

const base = { style: "midnight-glow", layout: "text-right-photo-left" } as const;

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
      ...base, lang: "en", lightSeed: 610, photo: person("ines"), brand: { ...teamBrand, required: [...teamBrand.required] },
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
      ...base, lang: "en", lightSeed: 1987, photo: person("kai"), brand: { ...teamBrand, required: [...teamBrand.required] },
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
      ...base, lang: "fr", lightSeed: 4242, photo: person("elena"), brand: { ...teamBrand, required: [...teamBrand.required] },
      eyebrow: "Responsable marketing",
      headline: [{ t: "Des marques qu'on" }, { t: "retient.", accent: true }],
      subline: "Contenu, lancements et communauté pour la logistique durable.",
      chips: ["Contenu", "Lancements", "SEO"],
      proof: { type: "stats", items: [{ value: "12k", label: "abonnés" }, { value: "6", label: "lancements" }] },
    },
  },
];
