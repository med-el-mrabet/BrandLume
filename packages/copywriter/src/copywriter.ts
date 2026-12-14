import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { themes as allThemes } from "@banner/templates";
import { CopyRequest, ModelCopy, toHeadlineParts, type Copy } from "./schema";
import { validateCopy } from "./rules";
import { systemPrompt, userPrompt } from "./prompt";

export const COPY_MODEL = "claude-opus-5-5";

export type WriteCopyOptions = {
  client?: Anthropic;
  /** Fix-up rounds after the first answer when rules are violated. */
  maxRetries?: number;
  effort?: "low" | "medium" | "high";
};

export class CopyRuleError extends Error {
  constructor(readonly violations: string[], readonly last: ModelCopy) {
    super(`copy still violates ${violations.length} rule(s): ${violations.join(" ")}`);
  }
}

/**
 * Profile + banner language → 3 headlines (one accent word each) + eyebrow/subline/chips/CTA and
 * a style recommendation, all in `lang`. Structured output guarantees the shape; rules.ts enforces
 * the content rules, and violations are sent back to the model for a fix-up round.
 */
export async function writeCopy(input: CopyRequest, opts: WriteCopyOptions = {}): Promise<Copy> {
  const req = CopyRequest.parse(input);
  const client = opts.client ?? new Anthropic();
  const themeList = Object.values(allThemes);
  const styles = themeList.map((t) => t.id);
  const ask = userPrompt(JSON.stringify(req.profile, null, 2), req.lang);
  const system = systemPrompt(req.lang, themeList);

  let last: ModelCopy | null = null;
  let violations: string[] = [];
  for (let attempt = 0; attempt <= (opts.maxRetries ?? 2); attempt++) {
    const content: string = last ? `${ask}\n\n${fixUp(last, violations)}` : ask;
    const res = await client.beta.messages.parse({
      model: COPY_MODEL,
      max_tokens: 16000,
      system,
      // Each round is a fresh single-turn request (the previous attempt is quoted), so no
      // assistant turn or thinking block is ever replayed or edited.
      messages: [{ role: "user", content }],
      output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(ModelCopy) },
      // On a policy decline, the API re-runs the request on the model's default fallback.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (res.stop_reason === "refusal") throw new Error(`copywriter request declined: ${res.stop_details?.explanation ?? "no details"}`);
    if (res.stop_reason === "max_tokens") throw new Error("copywriter response truncated (max_tokens)");
    if (!res.parsed_output) throw new Error("copywriter returned no parseable output");

    const out: ModelCopy = res.parsed_output;
    last = out;
    violations = validateCopy(out, req.lang, req.profile, styles);
    if (!violations.length) {
      return {
        lang: req.lang,
        headlines: out.headlines.map(toHeadlineParts),
        eyebrow: out.eyebrow.trim(),
        subline: out.subline.trim(),
        chips: out.chips.map((c) => c.trim()),
        cta: out.cta.trim(),
        style: out.style,
        styleReason: out.styleReason.trim(),
      };
    }
  }
  throw new CopyRuleError(violations, last!);
}

const fixUp = (prev: ModelCopy, violations: string[]) =>
  `Your previous answer:\n<previous>\n${JSON.stringify(prev, null, 2)}\n</previous>\n\n` +
  `It breaks these rules:\n- ${violations.join("\n- ")}\n\nReturn the full corrected answer (keep what was good).`;
