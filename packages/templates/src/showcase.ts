import type { BannerSpecInput } from "./spec";
import { placeholderLogoSvg, svgDataUri } from "./placeholders";

/**
 * Fictional sample profiles for the app's marketing surfaces: ONE per style (landing showcase,
 * style gallery, before/after, sign-in page). Invented names, roles and companies only — never real
 * people or brands. Photos are free-licence stock portraits (Pexels licence, see
 * apps/web/public/samples/people/SOURCES.md) cut out by services/vision: transparent 1024×1280
 * WebP that follow the photo rules. The faces belong to models, not to the invented profiles.
 * Rendered by the real engine: `pnpm samples` → apps/web/public/samples/<id>.webp.
 */
export type ShowcaseSample = {
  /** Sample id (= the style id for the 12 style samples). */
  id: string;
  /** Kept for the "For teams" samples (filter label); style samples filter by their pack. */
  industry: string;
  /** Colourway label shown in galleries. */
  colourway: string;
  /** Fictional person, for profile mockups. `photo` = stock-portrait cutout (public URL). */
  person: { name: string; title: string; location: string; photo?: string };
  spec: BannerSpecInput;
};

/** Bump when the people cutouts change (the renderer caches by spec, not by file contents). */
const PEOPLE_V = 5; // 5: rebuilt with the photo-fidelity pipeline (untouched, lossless)
const person = (id: string) => `/samples/people/${id}.webp?v=${PEOPLE_V}`;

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
    person: { name: "Nour El Amrani", title: "Executive Coach", location: "Dubai, UAE", photo: person("nour") },
    spec: {
      style: "gold-prestige", lang: "en", lightSeed: 2207, photo: person("nour"),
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
    person: { name: "Karim Benali", title: "Fondateur, agence B2B", location: "Paris, France", photo: person("karim") },
    spec: {
      style: "violet-pulse", lang: "fr", layout: "photo-right", lightSeed: 5150, photo: person("karim"),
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
    person: { name: "Kai Chen", title: "Creator & Course Builder", location: "London, UK", photo: person("kai") },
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
    person: { name: "Elena Volkova", title: "Mindset Coach & Speaker", location: "Geneva, Switzerland", photo: person("elena") },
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
    person: { name: "Mina Lee", title: "Customer Success Lead", location: "Lisbon, Portugal", photo: person("mina") },
    spec: {
      ...base, lang: "en", lightSeed: 610, photo: person("mina"), brand: { ...teamBrand, required: [...teamBrand.required] },
      eyebrow: "Customer Success Lead",
      headline: [{ t: "Onboarding that" }, { t: "sticks.", accent: true }],
      subline: "Helping 300+ customers go live in under 30 days.",
      chips: ["Onboarding", "Renewals"],
      proof: { type: "avatars", count: 300, label: "customers onboarded", initials: ["ML", "AR", "JT", "PK"] },
      cta: "Say hello",
    },
  },
  {
    id: "team-eng", industry: "tech", colourway: "Northwind",
    person: { name: "Nils Andersen", title: "Staff Engineer", location: "Copenhagen, Denmark", photo: person("nils") },
    spec: {
      ...base, lang: "en", lightSeed: 1987, photo: person("nils"), brand: { ...teamBrand, required: [...teamBrand.required] },
      eyebrow: "Staff Engineer · Platform",
      headline: [{ t: "Infrastructure you never" }, { t: "notice.", accent: true }],
      subline: "Keeping 40 product teams shipping on a calm, boring platform.",
      chips: ["Kubernetes", "Go", "SRE"],
      cta: "Join the team",
    },
  },
  {
    id: "team-mkt", industry: "creative", colourway: "Northwind",
    person: { name: "Inès Garnier", title: "Responsable marketing", location: "Nantes, France", photo: person("garnier") },
    spec: {
      ...base, lang: "fr", lightSeed: 4242, photo: person("garnier"), brand: { ...teamBrand, required: [...teamBrand.required] },
      eyebrow: "Responsable marketing",
      headline: [{ t: "Des marques qu'on" }, { t: "retient.", accent: true }],
      subline: "Contenu, lancements et communauté pour la logistique durable.",
      chips: ["Contenu", "Lancements", "SEO"],
      proof: { type: "stats", items: [{ value: "12k", label: "abonnés" }, { value: "6", label: "lancements" }] },
    },
  },
];

/**
 * The same samples in the other UI language (the landing never mixes languages): copy + person
 * title. `pnpm samples` renders both → /samples/<id>.webp (EN) and /samples/<id>.fr.webp (FR).
 */
type Translation = { title: string; spec: Partial<BannerSpecInput> };
const T = (title: string, spec: Partial<BannerSpecInput>): Translation => ({ title, spec });

const SAMPLE_TRANSLATIONS: Record<string, Translation> = {
  // EN samples → FR
  "midnight-glow": T("Analytics engineer senior", {
    eyebrow: "Analytics engineer senior",
    headline: H("Des données fiables.", "Des tableaux", ["clairs."]),
    subline: "J'aide les équipes logistiques à transformer leurs pipelines en chiffres fiables.",
    avatars: { count: 50, label: "équipes accompagnées", initials: ["AL", "MR", "JS", "KD"] },
    cta: "Réserver 30 min",
  }),
  "ember-noir": T("Ingénieur automatisation IA", {
    eyebrow: "Automatisation IA · Full-stack",
    headline: H("Vos process,", ["automatisés"], "de bout en bout."),
    subline: "Des systèmes IA fiables pour les équipes en croissance, de l'audit à la production.",
    stats: [{ value: "40+", label: "systèmes livrés" }],
    cta: "Réserver un appel",
  }),
  "crimson-grid": T("Responsable systèmes revenus", {
    eyebrow: "Funnels · RevOps",
    headline: H("Reprenez le contrôle de votre", ["pipeline."]),
    stats: [{ value: "1,4 M€", label: "de pipeline par an" }, { value: "5 jours", label: "pour déployer" }],
    avatars: { count: 50, label: "systèmes déployés", initials: ["TM", "LB", "AR", "CJ"] },
    cta: "Obtenir l'audit",
  }),
  "gold-prestige": T("Coach de dirigeants", {
    eyebrow: "Coach de dirigeants",
    headline: H("Diriger avec", ["calme"], "sous pression."),
    subline: "Coaching pour fondateurs et dirigeants face à leur prochaine grande décision.",
    chips: ["Leadership", "Décisions", "Conseils"],
    avatars: { count: 120, label: "dirigeants coachés", initials: ["NH", "PB", "EL", "MK"] },
    cta: "Réserver une séance",
  }),
  "emerald-capital": T("Conseiller levée de fonds", {
    eyebrow: "Conseil levée de fonds & M&A",
    headline: H("Levez votre prochain tour en", ["confiance."]),
    subline: "Recevez votre checklist gratuite de préparation à la levée.",
    stats: [{ value: "20+", label: "pays" }, { value: "1K+", label: "decks relus" }],
    cta: "Obtenir la checklist",
  }),
  "arctic-teal": T("Partenaire croissance fret", {
    eyebrow: "Partenaire croissance fret",
    headline: H("Plus de chargeurs", ["qualifiés,"], "chaque mois."),
    subline: "Prospection LinkedIn et contenu pensés pour les commissionnaires de transport.",
    chips: ["Deal flow", "Outbound", "Marque fret"],
    avatars: { count: 30, label: "transitaires accompagnés", initials: ["AD", "RV", "KS", "MO"] },
    cta: "Planifier un appel",
  }),
  "teal-copper": T("Conseillère fiscale", {
    eyebrow: "Conseillère fiscale pour TPE",
    headline: H("Je rends la fiscalité", ["claire."]),
    subline: "La clarté d'abord. La stratégie ensuite. Sans jargon.",
    chips: ["Stratégie fiscale", "TPE", "Pédagogie"],
    cta: "Appel découverte offert",
  }),
  "periwinkle-glass": T("Créateur & formateur", {
    eyebrow: "Créateur · Méthodes IA chaque semaine",
    headline: H("Grandir sur LinkedIn, en toute", ["simplicité."]),
    subline: "Des méthodes concrètes pour bâtir une audience sans s'épuiser.",
    avatars: { count: 80, label: "fondateurs me suivent", initials: ["KB", "SN", "TF", "LM"] },
    cta: "Recevoir la méthode",
  }),
  "clean-light": T("Stratège pub pour marques Shopify", {
    eyebrow: "Pour les marques e-commerce Shopify",
    headline: H("Faites grandir votre boutique avec des pubs plus", ["malignes."]),
    stats: [{ value: "742 K$", label: "de CA géré" }],
    cta: "Voir mon site",
  }),
  "editorial-blush": T("Coach mindset & conférencière", {
    eyebrow: "Coach mindset · Conférencière",
    headline: H("Retrouvez votre", ["confiance"], "au travail."),
    subline: "Coaching pour les femmes leaders entre ambition et épuisement.",
    chips: ["Conférences", "Coaching 1:1", "Ateliers"],
    cta: "Réserver une séance",
  }),
  "team-cs": T("Responsable Customer Success", {
    eyebrow: "Responsable Customer Success",
    headline: [{ t: "Un onboarding qui" }, { t: "dure.", accent: true }],
    subline: "300+ clients mis en production en moins de 30 jours.",
    chips: ["Onboarding", "Renouvellements"],
    proof: { type: "avatars", count: 300, label: "clients accompagnés", initials: ["ML", "AR", "JT", "PK"] },
    cta: "Dire bonjour",
  }),
  "team-eng": T("Staff engineer", {
    eyebrow: "Staff engineer · Plateforme",
    headline: [{ t: "Une infrastructure qu'on ne" }, { t: "remarque", accent: true }, { t: "pas." }],
    subline: "40 équipes produit qui livrent sur une plateforme calme et fiable.",
    cta: "Rejoindre l'équipe",
  }),
  // FR samples → EN
  "deeptech-magenta": T("Head of Communications", {
    eyebrow: "Outsourced deeptech communications",
    quote: "I give deeptech the voice it deserves.",
    headline: H("Deeptech,", "finally", ["understood."]),
    chips: ["Space", "Defense", "Sovereign tech"],
    cta: "Book a call",
  }),
  "violet-pulse": T("Founder, B2B agency", {
    eyebrow: "Founder · Acquisition studio",
    headline: H("A B2B", ["acquisition"], "system for SMEs."),
    subline: "Prospecting, content and automations that fill your calendar.",
    chips: ["LinkedIn", "Outbound", "CRM"],
    cta: "Book a video call",
  }),
  "team-mkt": T("Marketing Lead", {
    eyebrow: "Marketing Lead",
    headline: [{ t: "Brands people" }, { t: "remember.", accent: true }],
    subline: "Content, launches and community for sustainable logistics.",
    chips: ["Content", "Launches", "SEO"],
    proof: { type: "stats", items: [{ value: "12k", label: "followers" }, { value: "6", label: "launches" }] },
  }),
};

export type SampleLang = "en" | "fr";

/** The sample in a UI language: its own copy when it matches, otherwise its translation. */
export function localizedSample(s: ShowcaseSample, lang: SampleLang): ShowcaseSample {
  if ((s.spec.lang ?? "en") === lang) return s;
  const tr = SAMPLE_TRANSLATIONS[s.id];
  if (!tr) return s;
  return { ...s, person: { ...s.person, title: tr.title }, spec: { ...s.spec, ...tr.spec, lang } };
}

/** Public URL of the pre-rendered sample (EN = /samples/<id>.webp, FR = /samples/<id>.fr.webp). */
export const sampleImage = (id: string, lang: string) => `/samples/${id}${lang === "fr" ? ".fr" : ""}.webp`;
