import { NextResponse } from "next/server";
import { BannerSpec } from "@banner/templates";
import { EngineDown, scoreSpec } from "@/server/engine";
import { fail } from "@/server/http";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST { spec } → the deterministic scorecard from a REAL render (cached by spec hash):
 * renderer review (safe zone, light contrast, photo zone, headline scale) + design criteria.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { spec?: unknown } | null;
  const parsed = BannerSpec.safeParse(body?.spec);
  if (!parsed.success) return fail(400, "bad_spec", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  try {
    const card = await scoreSpec(body!.spec, req.signal);
    return NextResponse.json({ overall: card.overall, hardFail: card.hardFail, hash: card.hash, criteria: card.criteria, fixes: card.fixes });
  } catch (e) {
    if (e instanceof EngineDown) return fail(503, "engine_down", e.message);
    console.error("[score]", e);
    return fail(503, "render_failed", "The quality check couldn't run. It will retry on your next change.");
  }
}
