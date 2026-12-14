/**
 * Optional subjective "premium feel" score from a LOCAL vision model (Ollama).
 * If Ollama or the model isn't available the judge returns null and ranking uses only the
 * deterministic criteria. Responses are validated with zod; invalid JSON is retried once.
 */
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { z } from "zod";
import type { Criterion } from "@banner/renderer";
import { config } from "./config";
import { FIX_FIELDS, Fix } from "./fixes";
import { ollamaAvailable, ollamaChat, ollamaUnload, type OllamaMessage } from "./ollama";

const JudgeOut = z.object({
  score: z.number().min(0).max(10),
  strengths: z.array(z.string()).max(3),
  problems: z.array(z.string()).max(3),
  fixes: z.array(z.object({
    field: z.enum(FIX_FIELDS as [string, ...string[]]),
    value: z.union([z.number(), z.string(), z.null()]),
    reason: z.string(),
  })).max(2),
});
export type JudgeOut = z.infer<typeof JudgeOut>;

const RUBRIC = `You are a senior brand designer reviewing a LinkedIn banner (1584×396). Score its PREMIUM FEEL 0–10
as a designer would. A 10 looks like a top agency made it; 5 is a decent template; 2 looks amateur.
Judge only what you SEE:
- One clear hierarchy: small label → big headline → one supporting line → tags/CTA.
- Headline: heavy sans with ONE italic serif accent word; large and confident, not cramped.
- Lighting that feels like light (glow, beam, depth), not a flat gradient; restrained single accent colour.
- Breathing room: nothing cramped, nothing floating in emptiness; balanced composition.
- Everything readable at a glance.
Ignore the empty lower-left area: LinkedIn covers it with the profile photo.
Optionally suggest up to 2 fixes, ONLY from these spec fields: ${FIX_FIELDS.join(", ")}
(headlineScale 0.7–1.3, accentIndex = word index 0–7, maxChips 0–4, scrim 0–1, subline/cta null = remove,
layout "text-right-photo-left" | "text-center"). Return JSON only.`;

/** 2× render → 1× PNG (box filter) to keep the image prompt small for a local model. */
function halfSizeBase64(path: string): string {
  const src = PNG.sync.read(readFileSync(path));
  const w = src.width >> 1, h = src.height >> 1;
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        let s = 0;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += src.data[((2 * y + dy) * src.width + 2 * x + dx) * 4 + c];
        out.data[(y * w + x) * 4 + c] = s >> 2;
      }
    }
  }
  return PNG.sync.write(out).toString("base64");
}

export interface PremiumJudge {
  readonly name: string;
  judge(pngPath: string): Promise<{ criterion: Criterion; fixes: Fix[]; raw: JudgeOut } | null>;
  close(): Promise<void>;
}

export class OllamaJudge implements PremiumJudge {
  constructor(readonly model: string) {}
  get name() { return `ollama:${this.model}`; }

  async judge(pngPath: string) {
    const image = halfSizeBase64(pngPath);
    const messages: OllamaMessage[] = [
      { role: "system", content: RUBRIC },
      { role: "user", content: "Review this banner.", images: [image] },
    ];
    for (let attempt = 1; attempt <= 2; attempt++) {
      const raw = await ollamaChat({ model: this.model, messages, format: z.toJSONSchema(JudgeOut), temperature: 0.2, keepAlive: "10m" });
      let parsed: ReturnType<typeof JudgeOut.safeParse> | undefined;
      try { parsed = JudgeOut.safeParse(JSON.parse(raw)); } catch { /* invalid JSON */ }
      if (parsed?.success) {
        const out = parsed.data;
        const fixes = out.fixes.map((f) => Fix.safeParse(f)).filter((r) => r.success).map((r) => r.data);
        const criterion: Criterion = {
          id: "premium", label: `Premium feel (${this.model})`, score: Math.round(out.score * 10),
          pass: true, soft: true,
          summary: [out.strengths[0] && `+ ${out.strengths[0]}`, out.problems[0] && `− ${out.problems[0]}`].filter(Boolean).join(" · ") || `${out.score}/10`,
          issues: out.problems,
        };
        return { criterion, fixes, raw: out };
      }
      messages.push({ role: "user", content: "That was not valid JSON for the schema. Return ONLY the JSON object." });
    }
    return null;
  }

  async close() { await ollamaUnload(this.model); }
}

/** First available of the configured vision models, or null (judge skipped). */
export async function pickJudge(): Promise<PremiumJudge | null> {
  for (const m of [config.visionModel, config.visionFallback]) if (await ollamaAvailable(m)) return new OllamaJudge(m);
  return null;
}
