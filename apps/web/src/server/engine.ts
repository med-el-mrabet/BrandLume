import "server-only";
import type { CriterionDTO } from "@/lib/studio/types";

/**
 * Client for the studio engine (packages/art-director/src/service.ts): Playwright renders, the
 * deterministic scorer and the art-director variant loop run there, outside the Next bundle.
 */
export const ENGINE_URL = (process.env.ENGINE_URL ?? "http://localhost:4200").replace(/\/$/, "");

export type ScoreDTO = {
  overall: number;
  hardFail: boolean;
  hash: string;
  png: string;
  criteria: CriterionDTO[];
  fixes: { field: string; value: unknown; reason: string }[];
};

export class EngineDown extends Error {}

/**
 * Test hook: with STUDIO_TEST_HOOKS=1 (the isolated Playwright server only) a request may point at
 * another engine via `x-test-engine-url`, e.g. a closed port to test the "engine down" fallback.
 */
export function engineUrlFor(req: Request): string {
  const o = req.headers.get("x-test-engine-url");
  return process.env.STUDIO_TEST_HOOKS === "1" && o && /^http:\/\/localhost:\d+$/.test(o) ? o : ENGINE_URL;
}

export async function engine(path: string, body: unknown, signal?: AbortSignal, base = ENGINE_URL): Promise<Response> {
  try {
    return await fetch(`${base}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new EngineDown("The design engine isn't running. Start everything with `pnpm dev`.");
  }
}

export async function scoreSpec(spec: unknown, signal?: AbortSignal): Promise<ScoreDTO> {
  const r = await engine("/score", { spec }, signal);
  if (!r.ok) throw new Error(`score failed: ${r.status} ${await r.text()}`);
  return r.json();
}
