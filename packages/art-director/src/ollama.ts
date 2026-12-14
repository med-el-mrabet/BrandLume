/** Minimal Ollama client (local, free). https://github.com/ollama/ollama/blob/main/docs/api.md */
import { config } from "./config";

export type OllamaMessage = { role: "system" | "user" | "assistant"; content: string; images?: string[] };

export class OllamaError extends Error {}

export async function ollamaAvailable(model?: string): Promise<boolean> {
  try {
    const r = await fetch(`${config.ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (!r.ok) return false;
    if (!model) return true;
    const { models } = (await r.json()) as { models: { name: string }[] };
    return models.some((m) => m.name === model || m.name === `${model}:latest`);
  } catch {
    return false;
  }
}

/**
 * One chat call with structured output (`format` = JSON schema → Ollama constrains decoding).
 * Returns the raw assistant text; callers validate it with zod.
 */
export async function ollamaChat(opts: {
  model: string;
  messages: OllamaMessage[];
  format?: object;
  temperature?: number;
  /** Unload soon after use so two 7B models never sit in 16 GB at once. */
  keepAlive?: string;
  timeoutMs?: number;
}): Promise<string> {
  const r = await fetch(`${config.ollamaUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 240_000),
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      format: opts.format,
      stream: false,
      keep_alive: opts.keepAlive ?? "2m",
      options: { temperature: opts.temperature ?? 0.7, num_ctx: 8192 },
    }),
  });
  if (!r.ok) throw new OllamaError(`ollama ${opts.model}: HTTP ${r.status} ${await r.text()}`);
  const body = (await r.json()) as { message?: { content?: string } };
  return body.message?.content ?? "";
}

export async function ollamaUnload(model: string): Promise<void> {
  try {
    await fetch(`${config.ollamaUrl}/api/generate`, {
      method: "POST", body: JSON.stringify({ model, keep_alive: 0 }), signal: AbortSignal.timeout(10_000),
    });
  } catch { /* best effort */ }
}
