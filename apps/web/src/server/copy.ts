import "server-only";
import {
  artDirectorConfig, ollamaAvailable, OllamaCopywriter, Profile, RuleCopywriter, type Copy, type Copywriter, type ProfileInput,
} from "@banner/art-director";
import type { About } from "@/lib/studio/types";

export { type Copy };

const INDUSTRY_LABEL: Record<string, [string, string]> = {
  tech: ["Software", "Logiciel"], data: ["Data", "Data"], saas: ["SaaS", "SaaS"], sales: ["Sales", "Vente"],
  marketing: ["Marketing", "Marketing"], consulting: ["Consulting", "Conseil"], finance: ["Finance", "Finance"],
  health: ["Healthcare", "Santé"], design: ["Design", "Design"], education: ["Education", "Formation"],
  legal: ["Legal", "Juridique"], other: ["Strategy", "Stratégie"],
};

/** Studio "About you" → art-director Profile (padded so the rule copywriter always has material). */
export function toProfile(a: About, style?: string): Profile {
  const fr = a.language === "fr";
  const ind = INDUSTRY_LABEL[a.industry]?.[fr ? 1 : 0] ?? a.industry;
  const skills = [...a.skills.filter(Boolean)];
  for (const extra of [ind, ...a.role.split(/[,&/|·-]/).map((s) => s.trim())]) {
    if (skills.length >= 3) break;
    if (extra && !skills.some((s) => s.toLowerCase() === extra.toLowerCase())) skills.push(extra);
  }
  while (skills.length < 3) skills.push(fr ? "Méthode" : "Strategy");
  const input: ProfileInput = {
    id: "studio",
    name: a.name || (fr ? "Vous" : "You"),
    role: a.role || ind,
    company: a.company || undefined,
    industry: ind,
    language: a.language,
    audience: a.audience || (fr ? "équipes ambitieuses" : "growing teams"),
    value: a.value || `${a.role || ind}${a.audience ? (fr ? " pour " : " for ") + a.audience : ""}.`,
    achievements: a.achievements.filter(Boolean),
    skills,
    clients: a.clients?.length ? a.clients.slice(0, 4) : undefined,
    clientsCount: a.clientsCount || undefined,
    stats: a.stats?.length ? a.stats.slice(0, 3) : undefined,
    style,
  };
  return Profile.parse(input);
}

export type CopyResult = { copy: Copy; usedModel: boolean };

/** Local Ollama when it's running (rule-checked, retried), else copy built from the user's own words. */
export async function writeCopy(a: About, style?: string): Promise<CopyResult> {
  const profile = toProfile(a, style);
  const usedModel = await ollamaAvailable(artDirectorConfig.copyModel);
  const copy = await copywriter(usedModel).write(profile);
  return { copy, usedModel: usedModel && !copy.source.startsWith("rules") };
}

/**
 * Total time the local model gets (all retries included) before the rule copywriter takes over, so a
 * slow or memory-starved machine never leaves the user on "Writing your headlines…" for minutes.
 */
const MODEL_BUDGET_MS = Number(process.env.COPY_MODEL_BUDGET_MS ?? 45_000);

/** Ollama with the rule copywriter as safety net, or rules only. */
function copywriter(useModel: boolean): Copywriter {
  if (!useModel) return new RuleCopywriter();
  const primary = new OllamaCopywriter();
  const fallback = new RuleCopywriter();
  return {
    name: `${primary.name} → rules`,
    async write(p: Profile) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const budget = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("copy model over budget")), MODEL_BUDGET_MS); });
      try {
        return await Promise.race([primary.write(p), budget]);
      } catch (e) {
        console.warn("[copy] model copy unavailable, using rule-based copy:", (e as Error).message.slice(0, 160));
        return fallback.write(p);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
