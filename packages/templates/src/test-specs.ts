import type { BannerSpecInput } from "./spec";
import { placeholderLogoSvg, svgDataUri } from "./placeholders";

import type { Lang } from "./i18n";

const demoLogo = svgDataUri(placeholderLogoSvg("Northwind"));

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
  /** Company mode: generated brand palette + required logo. */
  brand: {
    style: "midnight-glow",
    layout: "text-right-photo-left",
    eyebrow: "Customer Success Lead",
    headline: [{ t: "Onboarding that" }, { t: "sticks.", accent: true }],
    subline: "Helping 300+ customers go live in under 30 days.",
    chips: ["Onboarding", "Renewals", "Playbooks"],
    proof: { type: "avatars", count: 300, label: "customers onboarded" },
    cta: "Say hello",
    brand: {
      name: "Northwind",
      logo: demoLogo,
      palette: { base: "#0b6e4f", accent: "#f2c14e" },
      fonts: { sans: "inter", serif: "playfair" },
      required: ["logo"],
    },
  },
};

/**
 * The SAME profile (the three fixtures above) in every banner language. `pnpm render:test`
 * renders each × every style to out/i18n. The Arabic copy deliberately mixes Latin brand names,
 * Western digits and harakat (shadda, tanwin) to exercise shaping, bidi and line height.
 */
export const i18nTestSpecs: Record<Lang, Record<string, BannerSpecInput>> = {
  en: Object.fromEntries(Object.entries(testSpecs).map(([k, v]) => [k, { ...v, lang: "en" }])),
  fr: {
    default: {
      ...testSpecs.default,
      lang: "fr",
      eyebrow: "Analytics Engineer senior",
      headline: [{ t: "Des données fiables. Des tableaux" }, { t: "clairs.", accent: true }],
      subline: "J'aide les équipes logistiques à transformer des pipelines désordonnés en chiffres fiables pour la direction.",
      proof: { type: "avatars", count: 50, label: "équipes accompagnées" },
      cta: "Réserver 30 min",
    },
    long: {
      ...testSpecs.long,
      lang: "fr",
      eyebrow: "VP Transformation Supply Chain Monde",
      headline: [
        { t: "Bâtir des réseaux" },
        { t: "logistiques", accent: true },
        { t: "plus intelligents et plus résilients en Europe et au Moyen-Orient" },
      ],
      subline: "20 ans à piloter les opérations de 3PL, distributeurs et industriels dans 14 pays.",
      chips: ["Conception de réseau", "S&OP", "Entreposage", "Achats"],
      proof: { type: "stats", items: [{ value: "14", label: "pays" }, { value: "2 Md€", label: "d'achats gérés" }] },
      cta: "Parlons-en !",
    },
    short: {
      ...testSpecs.short,
      lang: "fr",
      eyebrow: "Fondateur",
      headline: [{ t: "Livrez" }, { t: "plus vite.", accent: true }],
      chips: ["IA", "SaaS"],
    },
    brand: {
      ...testSpecs.brand,
      lang: "fr",
      eyebrow: "Responsable Customer Success",
      headline: [{ t: "Un onboarding qui" }, { t: "dure.", accent: true }],
      subline: "J'accompagne plus de 300 clients vers la mise en production en moins de 30 jours.",
      chips: ["Onboarding", "Renouvellements", "Playbooks"],
      proof: { type: "avatars", count: 300, label: "clients accompagnés" },
      cta: "Écrivez-moi",
    },
  },
  ar: {
    default: {
      ...testSpecs.default,
      lang: "ar",
      eyebrow: "مهندس تحليلات بيانات أول",
      headline: [{ t: "بيانات موثوقة. لوحات" }, { t: "واضحة.", accent: true }],
      subline: "أساعد فرق الخدمات اللوجستية على تحويل خطوط البيانات المبعثرة إلى أرقام تثق بها الإدارة.",
      proof: { type: "avatars", count: 50, label: "فريقًا تمّ دعمه", initials: ["أل", "مر", "يس", "كد"] },
      cta: "احجز 30 دقيقة",
    },
    long: {
      ...testSpecs.long,
      lang: "ar",
      eyebrow: "نائب الرئيس لتحوّل سلاسل الإمداد العالمية",
      headline: [
        { t: "نبني شبكات" },
        { t: "لوجستية", accent: true },
        { t: "أذكى وأكثر مرونة في أوروبا والشرق الأوسط" },
      ],
      subline: "20 عامًا في قيادة العمليات لدى شركات 3PL وتجّار التجزئة والمصنّعين في 14 دولة.",
      chips: ["تصميم الشبكات", "S&OP", "التخزين", "المشتريات"],
      proof: { type: "stats", items: [{ value: "14", label: "دولة" }, { value: "€2B", label: "إنفاق مُدار" }] },
      cta: "لنتحدّث",
    },
    short: {
      ...testSpecs.short,
      lang: "ar",
      eyebrow: "مؤسِّس",
      headline: [{ t: "انطلق" }, { t: "أسرع.", accent: true }],
      chips: ["ذكاء اصطناعي", "SaaS"],
    },
    brand: {
      ...testSpecs.brand,
      lang: "ar",
      eyebrow: "مسؤولة نجاح العملاء",
      headline: [{ t: "تهيئة عملاء" }, { t: "تدوم.", accent: true }],
      subline: "أرافق أكثر من 300 عميل حتى الإطلاق الفعلي في أقل من 30 يومًا.",
      chips: ["التهيئة", "التجديدات", "Playbooks"],
      proof: { type: "avatars", count: 300, label: "عميل تمّت تهيئته", initials: ["ند", "سم", "رع", "هـ"] },
      cta: "تواصل معي",
    },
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
  /** Required logo that cannot load: the required-elements criterion MUST fail. */
  "broken-missing-logo": {
    ...testSpecs.default,
    brand: { name: "Northwind", logo: "data:image/png;base64,AAAA", required: ["logo"] },
  },
  /** Arabic + QA layout: the column lands on the MIRRORED (bottom-right) profile photo. */
  "broken-ar-text-over-photo": {
    ...i18nTestSpecs.ar.default,
    layout: "text-left",
  },
};
