import { ARABIC_RE, type Lang } from "@banner/templates";
import type { ModelCopy, Profile } from "./schema";

/**
 * Hard copy rules, checked in code (the model is told them too, but never trusted with them).
 * Every violation is a sentence the model can act on in a retry.
 */
export const LIMITS = { headlines: 3, headlineWords: 8, eyebrow: 60, subline: 140, cta: 24, chips: 4, chip: 28 } as const;

/** Clichés per language (lower-case, matched as substrings of the lower-cased copy). */
export const CLICHES: Record<Lang, string[]> = {
  en: ["passionate", "guru", "ninja", "rockstar", "wizard", "synergy", "thought leader", "results-driven",
    "go-getter", "think outside the box", "game changer", "game-changer", "unlock your potential", "next level"],
  fr: ["passionné", "passionnée", "gourou", "ninja", "synergie", "leader d'opinion", "orienté résultats",
    "sortir des sentiers battus", "changer la donne", "valeur ajoutée", "au service de l'excellence"],
  ar: ["شغوف", "شغوفة", "خبير متميز", "نقلة نوعية", "التفكير خارج الصندوق", "قيمة مضافة", "رائد فكر"],
};

const TATWEEL = /ـ/;
const HARAKAT = /[ً-ٰٟ]/g;
const LATIN_WORD = /[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9&+.'’-]*/g;

export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
/** A "word" for the accent: one whitespace-free token (trailing punctuation allowed). */
const isOneWord = (s: string) => words(s).length === 1;

/** Latin terms the user wrote themselves (tool names, companies): allowed verbatim in Arabic copy. */
export function allowedLatinTerms(profile: Profile): Set<string> {
  const src = [profile.role, profile.industry, profile.audience, profile.goal, ...(profile.skills ?? []),
    ...(profile.achievements ?? []), profile.pdfText, profile.name].filter(Boolean).join(" ");
  return new Set((src.match(LATIN_WORD) ?? []).map((w) => w.toLowerCase().replace(/[.'’-]+$/, "")));
}

export function validateCopy(copy: ModelCopy, lang: Lang, profile: Profile, styles: string[]): string[] {
  const v: string[] = [];
  const latinOk = allowedLatinTerms(profile);

  if (copy.headlines.length !== LIMITS.headlines) v.push(`Return exactly ${LIMITS.headlines} headlines (got ${copy.headlines.length}).`);
  const seen = new Set<string>();
  copy.headlines.forEach((h, i) => {
    const full = [h.before, h.accent, h.after].join(" ").trim();
    const n = `Headline ${i + 1} ("${full}")`;
    if (!h.accent.trim()) v.push(`${n}: the accent word is empty.`);
    else if (!isOneWord(h.accent)) v.push(`${n}: the accent must be ONE word, not "${h.accent.trim()}".`);
    if (words(full).length > LIMITS.headlineWords) v.push(`${n}: ${words(full).length} words, maximum ${LIMITS.headlineWords}.`);
    if (seen.has(full.toLowerCase())) v.push(`${n}: duplicate of another headline.`);
    seen.add(full.toLowerCase());
    if (lang === "ar") {
      if (!ARABIC_RE.test(h.accent)) v.push(`${n}: the accent word must be an Arabic word.`);
      const marks = (full.match(HARAKAT) ?? []).length;
      if (marks > 2) v.push(`${n}: ${marks} diacritics; use at most 2, only where needed to disambiguate.`);
    }
  });

  const fields: [string, string, number][] = [
    ["eyebrow", copy.eyebrow, LIMITS.eyebrow], ["subline", copy.subline, LIMITS.subline], ["cta", copy.cta, LIMITS.cta],
  ];
  for (const [name, value, max] of fields) {
    if (!value.trim()) v.push(`${name} is empty.`);
    if (value.length > max) v.push(`${name} is ${value.length} characters, maximum ${max}.`);
  }
  if (copy.chips.length < 2 || copy.chips.length > LIMITS.chips) v.push(`Return 2 to ${LIMITS.chips} chips (got ${copy.chips.length}).`);
  for (const c of copy.chips) if (c.length > LIMITS.chip) v.push(`Chip "${c}" is ${c.length} characters, maximum ${LIMITS.chip}.`);

  // Language/script.
  const texts = [...copy.headlines.map((h) => [h.before, h.accent, h.after].join(" ")), copy.eyebrow, copy.subline, copy.cta];
  for (const t of texts) {
    if (!t.trim()) continue;
    if (lang === "ar") {
      if (!ARABIC_RE.test(t)) v.push(`"${t}" is not in Arabic.`);
      if (TATWEEL.test(t)) v.push(`"${t}" uses tatweel (ـ); remove it.`);
      const foreign = (t.match(LATIN_WORD) ?? []).filter((w) => !latinOk.has(w.toLowerCase().replace(/[.'’-]+$/, "")));
      if (foreign.length) v.push(`"${t}" contains Latin words the user never wrote (${foreign.join(", ")}); write them in Arabic.`);
    } else if (ARABIC_RE.test(t)) {
      v.push(`"${t}" contains Arabic script but the banner language is ${lang}.`);
    }
  }

  // Clichés.
  const all = [...texts, ...copy.chips].join(" \n ").toLowerCase();
  const hits = CLICHES[lang].filter((c) => all.includes(c));
  if (hits.length) v.push(`Remove clichés: ${hits.join(", ")}.`);

  if (!styles.includes(copy.style)) v.push(`style must be one of: ${styles.join(", ")} (got "${copy.style}").`);
  return v;
}
