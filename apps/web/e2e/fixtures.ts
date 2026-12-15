import type { APIRequestContext } from "@playwright/test";

/** Fictional sample profile (never a real person). */
export const SAMPLE_ABOUT = {
  name: "Maya Laurent", role: "Senior Analytics Engineer", company: "Freightline", industry: "data",
  audience: "logistics teams", value: "I turn messy pipelines into numbers leadership trusts.",
  skills: ["SQL", "dbt", "Snowflake"], achievements: ["Cut reporting time from 3 days to 2 hours"], language: "en",
};

const H = (words: string[], accent: number) => words.map((t, i) => (i === accent ? { t, accent: true } : { t }));

export function sampleDoc() {
  const headline = H(["Reliable", "data,", "clear", "dashboards."], 2);
  return {
    v: 1,
    paletteId: "original",
    banner: {
      style: "midnight-glow", lang: "en", layout: "text-right-photo-left", eyebrow: "Senior Analytics Engineer", headline,
      subline: "I turn messy pipelines into numbers leadership trusts.", chips: ["SQL", "dbt", "Snowflake"], cta: "Book 30 min",
      proof: { type: "avatars", count: 50, label: "teams supported" },
    },
    copy: { options: [headline, H(["Numbers", "leadership", "actually", "trusts."], 3), H(["From", "messy", "pipelines", "to", "clarity."], 4)], source: "test" },
    profile: { background: "gradient", zoom: 1, x: 0, y: 0, ring: false },
    featured: [
      { id: "f1", kind: "call", kicker: "Free intro call", title: "30 minutes to *clarify* your SQL", body: "For logistics teams.", cta: "Book 30 min" },
      { id: "f2", kind: "service", kicker: "What I do", title: "*Clear* results for logistics teams", body: "Pipelines leadership trusts.", cta: "Learn more" },
      { id: "f3", kind: "testimonial", kicker: "Client words", title: "*Remarkable* work: fast and clear.", body: "", cta: "Client · Director" },
    ],
    posts: [
      { id: "p1", kind: "quote", kicker: "Point of view", text: "The best work is the work people *understand*.", footer: "Senior Analytics Engineer" },
      { id: "p2", kind: "tip", kicker: "Tip #1", text: "Start small, measure everything, *iterate* weekly.", footer: "Senior Analytics Engineer" },
    ],
  };
}

/** A project that has finished the quick start (opens straight in the Studio). */
export async function seedStudioProject(request: APIRequestContext, name = "Audit · Studio") {
  const { id } = await (await request.post("/api/projects", { data: { name } })).json();
  await request.patch(`/api/projects/${id}`, { data: { about: SAMPLE_ABOUT, doc: sampleDoc(), stage: "studio" } });
  return id as string;
}

export async function seedDraftProject(request: APIRequestContext, name = "Audit · Draft") {
  const { id } = await (await request.post("/api/projects", { data: { name } })).json();
  return id as string;
}
