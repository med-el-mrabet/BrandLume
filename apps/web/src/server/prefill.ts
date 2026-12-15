import "server-only";
import { z } from "zod";
import { artDirectorConfig, ollamaAvailable, ollamaChat } from "@banner/art-director";
import { INDUSTRIES, type About } from "@/lib/studio/types";

/**
 * "About you" pre-fill from text the user pastes or from THEIR OWN LinkedIn profile PDF export
 * (never scraped). Local Ollama structures it when available; otherwise a heuristic parser
 * reads the export's sections. The user always reviews the result.
 */

export async function pdfToText(data: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  const { text } = await extractText(pdf, { mergePages: false });
  return (Array.isArray(text) ? text : [text]).join("\n");
}

const Extracted = z.object({
  name: z.string().default(""),
  role: z.string().default(""),
  company: z.string().default(""),
  industry: z.enum(INDUSTRIES).default("other"),
  audience: z.string().default(""),
  value: z.string().default(""),
  skills: z.array(z.string()).max(6).default([]),
  achievements: z.array(z.string()).max(4).default([]),
  language: z.enum(["en", "fr"]).default("en"),
});

const FR_HINTS = /\b(et|les|des|pour|avec|dans|je|nous|une|clients|expérience|compétences|chez)\b/gi;
export const detectLang = (t: string): "en" | "fr" => ((t.match(FR_HINTS) ?? []).length > 6 ? "fr" : "en");

const INDUSTRY_WORDS: [About["industry"], RegExp][] = [
  ["data", /\b(data|analytics|dbt|sql|bi|machine learning|ml)\b/i],
  ["saas", /\bsaas\b/i],
  ["sales", /\b(sales|account executive|business development|commercial|vente)\b/i],
  ["marketing", /\b(marketing|growth|brand|seo|content)\b/i],
  ["consulting", /\b(consultant|consulting|conseil|advisor)\b/i],
  ["finance", /\b(finance|cfo|investment|banking|accounting|comptab)\b/i],
  ["health", /\b(health|clinic|medical|santé|nurse|doctor)\b/i],
  ["design", /\b(design|ux|ui|product designer|brand designer)\b/i],
  ["education", /\b(teacher|education|training|formation|coach)\b/i],
  ["legal", /\b(lawyer|legal|avocat|juriste|attorney)\b/i],
  ["tech", /\b(engineer|developer|software|cto|devops|cloud)\b/i],
];
export const guessIndustry = (t: string): About["industry"] => INDUSTRY_WORDS.find(([, re]) => re.test(t))?.[0] ?? "other";

const SECTION = /^(contact|coordonnées|top skills|principales compétences|languages|langues|certifications|honors-awards|summary|résumé|experience|expérience|education|formation|publications)$/i;

/** Heuristic reader for the LinkedIn "Save to PDF" layout (sidebar, then name/headline/summary/experience). */
export function heuristicParse(text: string): Partial<About> {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const idx = (re: RegExp) => lines.findIndex((l) => re.test(l));
  const section = (re: RegExp) => {
    const i = idx(re);
    if (i < 0) return [];
    const out: string[] = [];
    for (let k = i + 1; k < lines.length && !SECTION.test(lines[k]) && out.length < 12; k++) out.push(lines[k]);
    return out;
  };
  const skills = section(/^(top skills|principales compétences)$/i).filter((s) => s.length <= 28).slice(0, 5);
  const summary = section(/^(summary|résumé)$/i).join(" ");
  // Name = first line after the sidebar that looks like a person's name; headline follows it.
  const sideEnd = Math.max(idx(/^(languages|langues)$/i), idx(/^(top skills|principales compétences)$/i), idx(/^certifications$/i));
  let name = "", role = "";
  for (let k = Math.max(0, sideEnd + 1); k < Math.min(lines.length, sideEnd + 30); k++) {
    if (/^[\p{Lu}][\p{L}'’-]+(\s[\p{Lu}][\p{L}'’.-]+){1,3}$/u.test(lines[k]) && !SECTION.test(lines[k])) {
      name = lines[k];
      role = lines[k + 1] ?? "";
      break;
    }
  }
  const exp = section(/^(experience|expérience)$/i);
  const company = exp[0] ?? "";
  const firstSentence = summary.split(/(?<=[.!?])\s/)[0] ?? "";
  const lang = detectLang(text);
  const roleShort = role.split(/[|•·]/)[0].trim();
  return {
    name, role: roleShort.slice(0, 60), company: company.slice(0, 60), industry: guessIndustry(`${role} ${summary}`),
    value: firstSentence.slice(0, 160), skills, language: lang,
  };
}

const SYSTEM = `Extract a professional profile from the text (a LinkedIn profile export or a bio the person pasted).
Return JSON only. Use ONLY facts in the text; leave a field empty ("" or []) when unknown. Never invent numbers.
- role: their current job title, max 6 words. company: current employer.
- audience: who they help (e.g. "logistics teams"), max 6 words.
- value: one sentence, what they do and for whom, max 20 words, in the text's language.
- skills: up to 5 short skills (max 3 words each). achievements: up to 3 concrete results stated in the text.
- language: "fr" if the text is French, else "en".`;

export async function extractAbout(text: string): Promise<{ about: Partial<About>; usedModel: boolean }> {
  const clean = text.replace(/\s+\n/g, "\n").slice(0, 12_000);
  const base = heuristicParse(clean);
  if (await ollamaAvailable(artDirectorConfig.copyModel)) {
    try {
      const raw = await ollamaChat({
        model: artDirectorConfig.copyModel, temperature: 0.1, format: z.toJSONSchema(Extracted),
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: clean }],
      });
      const m = Extracted.parse(JSON.parse(raw));
      const pick = <T,>(a: T, b: T | undefined) => (Array.isArray(a) ? (a.length ? a : b) : a || b) as T;
      return {
        usedModel: true,
        about: {
          name: pick(m.name, base.name), role: pick(m.role, base.role), company: pick(m.company, base.company),
          industry: m.industry !== "other" ? m.industry : base.industry, audience: m.audience,
          value: pick(m.value, base.value), skills: pick(m.skills, base.skills).slice(0, 5),
          achievements: m.achievements.slice(0, 3), language: base.language ?? m.language,
        },
      };
    } catch (e) {
      console.warn("[prefill] model extraction failed, using heuristics:", (e as Error).message);
    }
  }
  return { about: base, usedModel: false };
}
