import { getTheme, type KitSpecInput } from "@banner/templates";
import { generateTheme, sampleBrands } from "@banner/theme-generator";

/**
 * Two INVENTED profiles for kit QA. People, companies, sites (`.example`, served from
 * fixtures/) and the testimonial text are all fictional: in production every word comes from the
 * user, and a testimonial is never written for them. Photos: local Pexels test photos
 * (services/vision/test_photos, never committed).
 */
export type SampleProfile = { id: string; photo: string; site: string; spec: KitSpecInput };

const tidewater = sampleBrands.find((b) => b.id === "tidewater")!;

export const sampleProfiles: SampleProfile[] = [
  {
    id: "sam-rivera",
    photo: "glasses.jpg",
    site: "fixtures/sam-rivera",
    spec: {
      style: "midnight-glow",
      // Brand colours from the theme generator (invented "Tidewater" teal palette).
      palette: generateTheme(getTheme("midnight-glow"), tidewater.colors).tokens,
      seed: 7,
      person: {
        name: "Sam Rivera", role: "Senior Analytics Engineer", company: "Fieldline Data",
        website: "http://samrivera.example/", email: "hello@samrivera.example", location: "Rotterdam",
      },
      banner: {
        eyebrow: "Senior Analytics Engineer",
        headline: [{ t: "Reliable data." }, { t: "Clear", accent: true }, { t: "dashboards." }],
        subline: "I help logistics teams turn messy pipelines into numbers leadership trusts.",
        chips: ["SQL", "dbt", "Snowflake"],
        proof: { type: "avatars", count: 50, label: "teams supported" },
        cta: "Book 30 min",
      },
      bookCall: {
        headline: [{ t: "Let's untangle your" }, { t: "data", accent: true }, { t: "stack" }],
        subline: "A free 30-minute call: bring one dashboard nobody trusts.",
        cta: "Book 30 min",
      },
      website: { headline: [{ t: "See the work" }, { t: "behind", accent: true }, { t: "the numbers" }], cta: "Visit website" },
      testimonial: {
        quote: "Sam rebuilt our reporting in six weeks. For the first time, ops and finance quote the same numbers in the same meeting.",
        author: "Jordan Pike", authorRole: "Head of Operations, Northwind Freight (fictional)", rating: 5,
      },
      guide: {
        kicker: "Free guide", title: "The dbt playbook for logistics teams", accent: "playbook",
        subtitle: "12 models every freight team needs, with tests.", cta: "Download free",
      },
      posts: {
        quote: { text: [{ t: "A dashboard nobody trusts is" }, { t: "worse", accent: true }, { t: "than no dashboard at all." }], attribution: "Sam Rivera" },
        announcement: {
          kicker: "New", date: "Workshop · March",
          headline: [{ t: "Modern data stack," }, { t: "minus", accent: true }, { t: "the hype." }],
          body: "A free 90-minute workshop for logistics teams: what to build first, what to skip.",
          cta: "Save your seat",
        },
      },
    },
  },
  {
    id: "noor-haddad",
    photo: "curly_red.jpg",
    site: "fixtures/noor-haddad",
    spec: {
      style: "gold-prestige",
      seed: 3,
      person: {
        name: "Noor Haddad", role: "Fractional CFO for scale-ups", company: "Haddad & Partners",
        website: "http://noorhaddad.example/", email: "noor@noorhaddad.example", phone: "+31 20 555 0142",
      },
      banner: {
        eyebrow: "Fractional CFO",
        headline: [{ t: "Numbers that" }, { t: "raise", accent: true }, { t: "rounds." }],
        subline: "Board-ready finance for Series A–C founders, without a full-time hire.",
        chips: ["FP&A", "Fundraising", "Board decks"],
        proof: { type: "stats", items: [{ value: "€120M", label: "raised" }, { value: "40+", label: "companies" }] },
        cta: "Book a call",
      },
      bookCall: {
        headline: [{ t: "Your next round," }, { t: "de-risked", accent: true }],
        subline: "30 minutes on your model, runway and the questions investors will ask.",
        cta: "Book a call",
      },
      website: { cta: "Visit website" },
      testimonial: {
        quote: "Noor turned our spreadsheet chaos into a model our lead investor called the cleanest they'd seen at Series A.",
        author: "Avery Lindqvist", authorRole: "CEO, Fabrikam Health (fictional)", rating: 5,
      },
      guide: {
        kicker: "Free guide", title: "The Series A finance checklist", accent: "checklist",
        subtitle: "37 things investors check before they wire.", cta: "Get the checklist",
      },
      posts: {
        quote: { text: [{ t: "Runway is a" }, { t: "strategy,", accent: true }, { t: "not a number." }], attribution: "Noor Haddad" },
        announcement: {
          kicker: "Now booking", date: "Q2 · 2 spots",
          headline: [{ t: "Two CFO seats" }, { t: "open", accent: true }, { t: "for Q2." }],
          body: "For B2B scale-ups preparing a Series A or B in the next 9 months.",
          cta: "Apply now",
        },
      },
    },
  },
];
