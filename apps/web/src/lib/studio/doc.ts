import { PRESET_OPTIONS } from "@banner/templates";
import { BannerSpec, type BannerSpecInput, type HeadlinePart } from "@banner/templates";
import type { About, FeaturedCard, PhotoAsset, PostDoc, StudioDoc } from "./types";

/** Placeholder profile used when the user skips "About you" (every field stays editable). */
export function placeholderAbout(lang: "en" | "fr" = "en"): About {
  const fr = lang === "fr";
  return {
    name: fr ? "Votre nom" : "Your name",
    role: fr ? "Votre métier" : "Your role",
    company: "",
    industry: "other",
    audience: fr ? "vos clients" : "your clients",
    value: fr ? "Ce que vous faites, et pour qui." : "What you do, and who you do it for.",
    skills: fr ? ["Stratégie", "Méthode", "Résultats"] : ["Strategy", "Craft", "Results"],
    achievements: [],
    language: lang,
  };
}

export const headlineText = (h: HeadlinePart[]) => h.map((p) => p.t).join(" ");

/** A quick, rule-based headline from the profile so live previews have words before AI copy arrives. */
export function quickHeadline(a: About): HeadlinePart[] {
  const fr = a.language === "fr";
  const skill = a.skills[0] || a.role.split(/\s+/)[0] || (fr ? "Travail" : "Work");
  const words = fr ? [skill, "qui", "inspire", "confiance."] : [skill, "your", "team", "can", "trust."];
  return words.map((t, i) => (i === words.length - 1 ? { t, accent: true } : { t }));
}

/** Empty fields filled with placeholders (live previews before the user has typed anything). */
export function withPlaceholders(a: About): About {
  const ph = placeholderAbout(a.language);
  const pick = <K extends keyof About>(k: K) => {
    const v = a[k];
    return (Array.isArray(v) ? v.length : typeof v === "string" ? v.trim() : v) ? v : ph[k];
  };
  return { ...a, name: pick("name"), role: pick("role"), audience: pick("audience"), value: pick("value"), skills: pick("skills") };
}

export function quickSpec(raw: About, style: string, photo?: PhotoAsset | null, headline?: HeadlinePart[]): BannerSpec {
  const a = withPlaceholders(raw);
  return BannerSpec.parse({
    style,
    lang: a.language,
    eyebrow: a.role.slice(0, 60) || " ",
    headline: headline ?? quickHeadline(a),
    subline: a.value ? a.value.slice(0, 140) : undefined,
    chips: a.skills.slice(0, 3).map((s) => s.slice(0, 28)),
    cta: a.language === "fr" ? "Prendre rendez-vous" : "Book 30 min",
    photo: photoForSpec(photo),
  });
}

export function photoForSpec(photo?: PhotoAsset | null): BannerSpecInput["photo"] {
  const p = photo?.processed;
  if (!p) return undefined;
  const f = p.files;
  return {
    id: p.id,
    files: {
      cutout: f.cutout, relit: f.relit,
      ...(f.relit_norim ? { relit_norim: f.relit_norim } : {}), ...(f.aligned ? { aligned: f.aligned } : {}),
      ...(f.profile_800 ? { profile_800: f.profile_800 } : {}), ...(f.profile_400 ? { profile_400: f.profile_400 } : {}),
    },
    canvas: { width: p.canvas.width, height: p.canvas.height, eyesY: p.canvas.eyesY, headTopY: p.canvas.headTopY, eyesX: p.canvas.eyesX ?? 0.5 },
  };
}

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Featured cards + posts pre-written from the profile (one *accent* word each). */
export function defaultKit(a: About, spec: BannerSpecInput): { featured: FeaturedCard[]; posts: PostDoc[] } {
  const fr = a.language === "fr";
  const aud = a.audience || (fr ? "vos équipes" : "your team");
  const skill = a.skills[0] || (fr ? "votre projet" : "your project");
  const ach = a.achievements[0];
  const cta = spec.cta || (fr ? "Prendre rendez-vous" : "Book 30 min");
  const featured: FeaturedCard[] = [
    { id: uid("f"), kind: "call", kicker: fr ? "Échange offert" : "Free intro call",
      title: fr ? `30 minutes pour *clarifier* votre ${skill}` : `30 minutes to *clarify* your ${skill}`,
      body: fr ? `Pour ${aud}. Sans engagement.` : `For ${aud}. No strings attached.`, cta },
    { id: uid("f"), kind: "service", kicker: fr ? "Ce que je fais" : "What I do",
      title: fr ? `Des résultats *concrets* pour ${aud}` : `*Clear* results for ${aud}`,
      body: (a.value || "").slice(0, 120), cta: fr ? "Découvrir" : "Learn more" },
    { id: uid("f"), kind: "testimonial", kicker: fr ? "Ils en parlent" : "Client words",
      title: ach ? (fr ? `${ach}. Un travail *remarquable*.` : `${ach}. Truly *remarkable* work.`) : (fr ? "Un travail *remarquable*, rapide et clair." : "*Remarkable* work: fast, clear and reliable."),
      body: "", cta: fr ? "Client · Directeur" : "Client · Director" },
  ];
  const posts: PostDoc[] = [
    { id: uid("p"), kind: "quote", kicker: fr ? "Point de vue" : "Point of view",
      text: fr ? `Le meilleur travail est celui qu'on *comprend*.` : `The best work is the work people *understand*.`, footer: a.role },
    { id: uid("p"), kind: "tip", kicker: fr ? "Conseil n°1" : "Tip #1",
      text: fr ? `Commencez petit, mesurez tout, *itérez* chaque semaine.` : `Start small, measure everything, *iterate* weekly.`, footer: a.role },
  ];
  return { featured, posts };
}

/** First Studio document from the chosen variant. */
export function buildDoc(a: About, variant: BannerSpecInput, headlines?: HeadlinePart[][], paletteId = PRESET_OPTIONS[variant.style]?.palettes[0].id ?? "electric"): StudioDoc {
  const banner = { ...variant };
  return {
    v: 1,
    banner,
    paletteId,
    copy: headlines?.length ? { options: headlines, source: "copywriter" } : undefined,
    profile: { background: "gradient", zoom: 1, x: 0, y: 0, ring: false },
    ...defaultKit(a, banner),
  };
}

export function parseSpec(doc: StudioDoc): BannerSpec {
  return BannerSpec.parse(doc.banner);
}
