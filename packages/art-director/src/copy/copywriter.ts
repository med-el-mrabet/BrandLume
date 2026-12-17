import { z } from "zod";
import { config } from "../config";
import { ollamaAvailable, ollamaChat, ollamaUnload } from "../ollama";
import type { Profile } from "../profile";
import { accentIndex, bannedIn, bestAccentIndex, foreignWords, inventedNumbers, isAcronymOrNumber, isWeakAccent, sharedWithLabel, words } from "./rules";

export const HeadlineOption = z.object({
  headline: z.string().min(2),
  accentWord: z.string().min(1),
});

/** Raw model output shape (also the JSON schema sent to Ollama). */
export const CopyDraft = z.object({
  eyebrow: z.string().min(2),
  options: z.array(HeadlineOption).length(3),
  subline: z.string().min(5),
  chips: z.array(z.string().min(1)).min(2).max(4),
  cta: z.string().min(2),
});
export type CopyDraft = z.infer<typeof CopyDraft>;

/** Validated copy: every rule below holds. */
export type Copy = Omit<CopyDraft, "options"> & { options: (z.infer<typeof HeadlineOption> & { accentIndex: number })[]; source: string };

/** English headline opening on a subjectless 3rd-person verb ("Speeds up reports", "Boosts data trust"). */
const BARE_VERBS = new Set(["speeds", "boosts", "improves", "drives", "helps", "builds", "turns", "makes", "delivers", "creates",
  "cuts", "grows", "transforms", "scales", "streamlines", "optimizes", "optimises", "increases", "reduces", "enables", "powers",
  "brings", "gives", "ships", "accelerates", "simplifies", "automates", "maximizes", "maximises", "enhances", "supports"]);
export const bareVerbStart = (headline: string) => BARE_VERBS.has((words(headline)[0] ?? "").toLowerCase().replace(/[^a-z]/g, ""));

/** Rule check → list of human-readable problems (fed back to the model on retry). */
export function checkCopy(d: CopyDraft, profile?: Profile): string[] {
  const p: string[] = [];
  const accents = new Set<string>();
  d.options.forEach((o, i) => {
    const n = words(o.headline).length;
    if (n > 8) p.push(`options[${i}].headline has ${n} words; max 8.`);
    if (n < 4) p.push(`options[${i}].headline "${o.headline}" is a fragment; use 4–8 words.`);
    if (profile && !profile.language.startsWith("fr") && bareVerbStart(o.headline))
      p.push(`options[${i}].headline "${o.headline}" starts with a verb and has no subject; write a complete phrase that names the result or the audience.`);
    const ws = words(o.headline);
    if (ws.length >= 3 && ws.slice(1).every((w) => /^\p{Lu}\p{Ll}/u.test(w))) p.push(`options[${i}].headline "${o.headline}" is in Title Case; write it in sentence case (only the first word and proper nouns capitalised).`);
    const shared = sharedWithLabel(o.headline, d.eyebrow);
    if (shared.length >= 2) p.push(`options[${i}].headline repeats the role label (${shared.join(", ")}); say what the person delivers instead.`);
    if (words(o.accentWord).length !== 1) p.push(`options[${i}].accentWord must be exactly ONE word.`);
    else if (accentIndex(o.headline, o.accentWord) < 0)
      p.push(`options[${i}].accentWord "${o.accentWord}" must appear exactly once, as a whole word, in its headline.`);
    else if (isWeakAccent(o.accentWord)) p.push(`options[${i}].accentWord "${o.accentWord}" is a filler word; pick the most meaningful word.`);
    else if (isAcronymOrNumber(o.accentWord)) p.push(`options[${i}].accentWord "${o.accentWord}" is an acronym/number; accent a real word instead.`);
    const a = o.accentWord.toLowerCase();
    if (accents.has(a)) p.push(`options[${i}] reuses accent word "${o.accentWord}"; each option needs a different accent word.`);
    accents.add(a);
  });
  for (const [field, text] of [
    ["eyebrow", d.eyebrow], ["subline", d.subline], ["cta", d.cta], ...d.options.map((o, i) => [`options[${i}].headline`, o.headline]),
    ...d.chips.map((c, i) => [`chips[${i}]`, c]),
  ] as const) {
    const b = bannedIn(text);
    if (b.length) p.push(`${field} uses banned cliché(s): ${b.join(", ")}.`);
  }
  if (profile) {
    const source = JSON.stringify(profile);
    const all = [d.eyebrow, d.subline, d.cta, ...d.chips, ...d.options.map((o) => o.headline)];
    // The CTA is an offer ("Book 30 min"), not a claim about the person: numbers allowed there.
    const claims = all.filter((t) => t !== d.cta);
    const invented = [...new Set(claims.flatMap((t) => inventedNumbers(t, source)))];
    if (invented.length) p.push(`numbers not in the profile (never invent claims): ${invented.join(", ")}. Use only facts from the profile.`);
    const foreign = [...new Set(all.flatMap((t) => foreignWords(t, profile.language)))];
    if (foreign.length) p.push(`write EVERY field in language "${profile.language}"; found foreign words: ${foreign.join(", ")}.`);
  }
  if (words(d.eyebrow).length > 5) p.push("eyebrow: max 5 words.");
  if (words(d.subline).length > 16) p.push("subline: max 16 words.");
  if (words(d.cta).length > 4) p.push("cta: max 4 words.");
  d.chips.forEach((c, i) => { if (words(c).length > 3 || c.length > 24) p.push(`chips[${i}]: max 3 words / 24 characters.`); });
  return p;
}

function finalize(d: CopyDraft, source: string): Copy {
  return { ...d, source, options: d.options.map((o) => ({ ...o, accentIndex: accentIndex(o.headline, o.accentWord) })) };
}

/** Provider interface: plug a paid API in later without touching the director. */
export interface Copywriter {
  readonly name: string;
  write(profile: Profile): Promise<Copy>;
}

const SYSTEM = `You write LinkedIn banner copy for one person. Output JSON only, matching the schema.
Rules:
- Write EVERYTHING in the requested language.
- options: 3 different headline angles, in sentence case (not Title Case). Each headline: 4 to 8 words, a complete phrase (never a bare verb like "Speeds up reports"), concrete and specific to this person (their outcome, audience or proof), no first-person "I".
  Write each headline as a noun phrase or a short statement about the RESULT, never starting with a verb.
  Good: "Dashboards your leaders actually trust." · "Reliable data, clear decisions." · "Taxes made simple for small businesses." · "Reporting in hours, not days."
  Bad: "Boosts team trust" · "Speeds up reports" · "Delivers trusted insights" (bare verb, no subject, too short).
- accentWord: exactly ONE word copied from its headline, the most meaningful word (a noun or strong adjective, never a filler like "the", "your", "de", "pour", never an acronym or a number). The 3 options must use 3 DIFFERENT accent words.
- Only use facts and numbers that appear in the profile. Never invent a number or a claim.
- Never use clichés: passionate, results-driven, synergy, guru, ninja, rockstar, visionary, innovative, dynamic, cutting-edge, world-class, unlock, empower, elevate, seamless.
- eyebrow: the role, max 5 words. subline: one supporting sentence, max 16 words. chips: 3 short skill/offer tags (max 3 words each). cta: max 4 words, an action ("Book 30 min").`;

export class OllamaCopywriter implements Copywriter {
  readonly name: string;
  constructor(private model = config.copyModel, private maxAttempts = 4) {
    this.name = `ollama:${model}`;
  }

  async write(profile: Profile): Promise<Copy> {
    const messages = [
      { role: "system" as const, content: SYSTEM },
      { role: "user" as const, content: `Language: ${profile.language}\nPerson:\n${JSON.stringify(profile, null, 2)}` },
    ];
    let lastProblems: string[] = [];
    // Best partial draft: its valid headline options are kept if no attempt is fully valid.
    let salvage: { draft: CopyDraft; valid: CopyDraft["options"] } | undefined;
    try {
      for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
        // Creative first draft, then cooler retries so the model applies the corrections.
        const raw = await ollamaChat({ model: this.model, messages, format: z.toJSONSchema(CopyDraft), temperature: attempt === 1 ? 0.8 : 0.35 });
        let json: unknown;
        try {
          json = JSON.parse(raw);
        } catch {
          json = undefined;
        }
        // Only JSON.parse is guarded: a bug in our own rules must surface, not look like bad JSON.
        const parsed = json === undefined ? undefined : CopyDraft.safeParse(json);
        const draft = parsed?.success ? parsed.data : undefined;
        const problems = !parsed
          ? ["Response was not valid JSON."]
          : parsed.success ? checkCopy(parsed.data, profile) : parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
        if (draft && problems.length === 0) return finalize(draft, `${this.name} (attempt ${attempt})`);
        if (draft) {
          const valid = draft.options.filter((o) => checkCopy({ ...draft, options: [o] }, profile).length === 0);
          if (valid.length > (salvage?.valid.length ?? 0)) salvage = { draft, valid };
        }
        lastProblems = problems;
        messages.push({ role: "assistant" as never, content: raw });
        messages.push({ role: "user", content: `Fix these problems and return the full JSON again:\n- ${problems.join("\n- ")}` });
      }
    } finally {
      await ollamaUnload(this.model); // free RAM for the vision model
    }
    // Keep the model's good headlines, complete the set from the rule copywriter (distinct accents).
    if (salvage) {
      const rules = await new RuleCopywriter().write(profile);
      const options = [...salvage.valid];
      for (const o of rules.options) {
        if (options.length >= 3) break;
        if (!options.some((x) => x.accentWord.toLowerCase() === o.accentWord.toLowerCase())) options.push({ headline: o.headline, accentWord: o.accentWord });
      }
      const draft = { ...salvage.draft, options };
      if (options.length === 3 && checkCopy(draft, profile).length === 0) return finalize(draft, `${this.name} + rules`);
    }
    throw new Error(`copywriter failed after ${this.maxAttempts} attempts: ${lastProblems.join(" | ")}`);
  }
}

/**
 * Deterministic fallback (no model): builds copy from the profile's own words.
 * Used when Ollama isn't running so the pipeline still produces valid, rule-checked designs.
 */
export class RuleCopywriter implements Copywriter {
  readonly name = "rules";
  async write(p: Profile): Promise<Copy> {
    const fr = p.language.startsWith("fr");
    const sk = [...p.skills, p.industry];
    const aud = p.audience.split(/,| and | et /)[0].trim();
    // Whole audience when short ("logistics and operations leaders"), never cut mid-phrase.
    const audFull = words(p.audience).length <= 5 ? p.audience : aud;
    const cand = fr
      ? [`${sk[0]} qui inspire confiance.`, /^(les|des|la|le|l['’]|aux?)\s*/i.test(audFull) ? `Pensé pour ${audFull}.` : `Pensé pour les ${audFull}.`, `${sk[1]} et ${sk[2] ?? sk[0]}, bien faits.`]
      : [`${sk[0]} your team can trust.`, words(audFull).length >= 2 ? `Built for ${audFull}.` : `Work built around ${audFull}.`, `${sk[1]} and ${sk[2] ?? sk[0]}, done right.`];
    const used = new Set<string>();
    const options = cand.map((headline) => {
      const ws = words(headline);
      const order = ws.map((w, i) => i).filter((i) => !isWeakAccent(ws[i]) && !isAcronymOrNumber(ws[i]))
        .sort((x, y) => ws[y].length - ws[x].length);
      const i = order.find((k) => !used.has(ws[k].toLowerCase())) ?? Math.max(bestAccentIndex(ws), 0);
      const accentWord = ws[i].replace(/[^\p{L}\p{N}-]/gu, "");
      used.add(ws[i].toLowerCase());
      return { headline, accentWord };
    });
    const draft: CopyDraft = {
      eyebrow: words(p.role).slice(0, 5).join(" "),
      options,
      subline: words(p.value).slice(0, 16).join(" "),
      chips: sk.slice(0, 3).map((x) => words(x).slice(0, 3).join(" ")),
      cta: fr ? "Prendre rendez-vous" : "Book 30 min",
    };
    return finalize(draft, this.name);
  }
}

/** Tries `primary`; if it can't produce rule-valid copy, uses `fallback` (logged in `source`). */
export class FallbackCopywriter implements Copywriter {
  constructor(private primary: Copywriter, private fallback: Copywriter) {}
  get name() { return `${this.primary.name} → ${this.fallback.name}`; }
  async write(p: Profile): Promise<Copy> {
    try {
      return await this.primary.write(p);
    } catch (e) {
      const c = await this.fallback.write(p);
      return { ...c, source: `${c.source} (fallback: ${(e as Error).message.slice(0, 160)})` };
    }
  }
}

/** Ollama when it's running with the model pulled (rule copy as safety net), else rule copy. */
export async function pickCopywriter(): Promise<Copywriter> {
  return (await ollamaAvailable(config.copyModel))
    ? new FallbackCopywriter(new OllamaCopywriter(), new RuleCopywriter())
    : new RuleCopywriter();
}
