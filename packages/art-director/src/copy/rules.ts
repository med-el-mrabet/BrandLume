/** Copy rules, enforced in code (never trust the model to follow them). */

/** Clichés banned in every language (lower-case stems; matched as whole words / prefixes). */
export const BANNED = [
  "passionate", "passionné", "passionnée", "results-driven", "result-driven", "synergy", "synergie",
  "guru", "ninja", "rockstar", "visionary", "visionnaire", "thought leader", "go-getter", "hardworking",
  "hard-working", "dynamic", "dynamique", "motivated", "motivé", "detail-oriented", "team player",
  "self-starter", "innovative", "innovant", "disruptive", "game-changer", "game changer", "leverage",
  "best-in-class", "world-class", "cutting-edge", "unlock", "empower", "elevate", "seamless",
  "data-driven", "next-level", "expert in",
];

/** Words that make a weak accent (function words, fillers) — en + fr + es + de basics. */
export const FILLER = new Set([
  "a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "for", "with", "by", "at", "from", "into",
  "your", "you", "my", "our", "we", "i", "it", "is", "are", "be", "that", "this", "more", "less", "very",
  "just", "all", "every", "new", "better", "best", "great", "good", "real", "true", "make", "makes",
  "le", "la", "les", "un", "une", "des", "de", "du", "et", "ou", "en", "pour", "avec", "par", "sur", "dans",
  "votre", "vos", "mon", "ma", "mes", "nos", "notre", "qui", "que", "plus", "très", "tout", "tous",
  "el", "los", "las", "y", "para", "con", "por", "su", "der", "die", "das", "und", "mit", "für",
]);

const word = (w: string) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

export function words(s: string): string[] {
  return s.trim().split(/\s+/).filter(Boolean);
}

export function isWeakAccent(w: string): boolean {
  const c = word(w);
  return c.length < 3 || FILLER.has(c) || /^\d+$/.test(c);
}

export function bannedIn(s: string): string[] {
  const lower = ` ${s.toLowerCase()} `;
  return BANNED.filter((b) => new RegExp(`(^|[^\\p{L}])${b.replace(/[/\\^$*+?.()|[\]{}]/g, "\\$&")}`, "u").test(lower));
}

/** Index of the accent word inside `headline` (whole word, case/punctuation-insensitive), or -1. */
export function accentIndex(headline: string, accent: string): number {
  const ws = words(headline).map(word);
  const target = word(accent);
  const hits = ws.map((w, i) => (w === target ? i : -1)).filter((i) => i >= 0);
  return hits.length === 1 ? hits[0] : -1;
}

/** The best accent candidate in a headline: the longest non-filler word (fallback for fixes). */
export function bestAccentIndex(ws: string[]): number {
  let best = -1;
  ws.forEach((w, i) => {
    if (!isWeakAccent(w) && (best < 0 || word(w).length > word(ws[best]).length)) best = i;
  });
  return best;
}

/** Acronyms and numbers make poor italic-serif accents ("ARR", "3x"). */
export function isAcronymOrNumber(w: string): boolean {
  const c = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  // "ARR", "AEs", "B2B", "SaaS": 2+ capitals in a short word reads as an acronym.
  return /\d/.test(c) || (c.length <= 6 && (c.match(/\p{Lu}/gu) ?? []).length >= 2);
}

/** Numbers in copy must come from the profile: never invent claims about a real person. */
export function inventedNumbers(text: string, source: string): string[] {
  const norm = (x: string) => x.replace(/[\s,.\u202f]/g, "");
  const src = norm(source);
  return (text.match(/\d[\d.,\u202f]*/g) ?? []).filter((n) => !src.includes(norm(n)));
}

const LANG_MARKERS: Record<string, string[]> = {
  en: ["the", "and", "your", "with", "for", "book", "from", "that", "you", "our", "to"],
  fr: ["le", "la", "les", "et", "pour", "avec", "votre", "des", "une", "du", "vos"],
  es: ["el", "los", "las", "y", "para", "con", "tu", "una", "del"],
  de: ["der", "die", "das", "und", "für", "mit", "ihr", "ein", "eine"],
};

/** Foreign-language function words found in `text` (heuristic language check). */
export function foreignWords(text: string, lang: string): string[] {
  const base = lang.slice(0, 2).toLowerCase();
  const ws = words(text).map(word);
  const hits: string[] = [];
  for (const [code, markers] of Object.entries(LANG_MARKERS)) {
    if (code === base) continue;
    const own = new Set(LANG_MARKERS[base] ?? []);
    for (const m of markers) if (!own.has(m) && ws.includes(m)) hits.push(m);
  }
  return [...new Set(hits)];
}

/** Content words a headline shares with the role label (repeating the eyebrow wastes the headline). */
export function sharedWithLabel(headline: string, label: string): string[] {
  const lw = new Set(words(label).map(word).filter((w) => !FILLER.has(w) && w.length > 2));
  return words(headline).map(word).filter((w) => lw.has(w));
}
