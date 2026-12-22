import { NextResponse } from "next/server";
import { sse, withProject, fail } from "@/server/http";
import { limit } from "@/server/security";
import { EngineDown } from "@/server/engine";
import { buildKit, cachedKit } from "@/server/export";

export const runtime = "nodejs";
export const maxDuration = 300;

/** GET → the last kit if the design hasn't changed since ({kit: null} otherwise). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  return NextResponse.json({ kit: await cachedKit(p) }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * POST { force? } → text/event-stream: stage {stage: review|guide|zip} · item {kind, label, done, total}
 *   · result {kit} · error {code, message}. Reuses the previous kit when nothing changed.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  if (!p.doc) return fail(409, "no_design", "Pick a design in the quick start first.");
  const limited = limit(req, "heavy");
  if (limited) return limited;
  const { force } = (await req.json().catch(() => ({}))) as { force?: boolean };
  return sse(async (send, signal) => {
    const cached = force ? null : await cachedKit(p);
    if (cached) return send("result", { kit: cached });
    try {
      send("result", { kit: await buildKit(p, send, signal) });
    } catch (e) {
      if (!(e instanceof EngineDown)) throw e;
      console.warn("[export]", e.message);
      send("error", { code: "engine_unavailable", message: "Our export service is busy or offline. Please try again in a moment." });
    }
  }, req);
}
