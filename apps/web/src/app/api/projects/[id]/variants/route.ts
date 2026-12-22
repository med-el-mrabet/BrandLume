import { NextResponse } from "next/server";
import type { BrandInput } from "@banner/templates";
import { updateProject } from "@/server/projects";
import { writeCopy } from "@/server/copy";
import { fallbackVariants, generateTop3 } from "@/server/variants";
import { sse, withProject } from "@/server/http";
import { limit } from "@/server/security";
import { EngineDown, engineUrlFor } from "@/server/engine";
import { headlineParts } from "@/lib/studio/copy";
import { checkCopy, CopyDraft, type Copy } from "@banner/art-director";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * POST { style, brand?, lightSeed?, copy? } → text/event-stream:
 *   stage {stage: copy|render}  ·  planned {total}  ·  rendered {id, done, total, score}
 *   result {variants, headlines, copySource, usedModel, fallback}  ·  error {code, message}
 * Engine down or failing → rule-based variants (fallback: true), never a dead end.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  const limited = limit(req, "heavy");
  if (limited) return limited;
  const about = p.about;
  const body = (await req.json().catch(() => ({}))) as { style?: string; brand?: BrandInput; lightSeed?: number; copy?: Copy };
  // Copy the client already fetched (quick start prefetch) is reused if it still passes the rules.
  const given = body.copy && CopyDraft.safeParse(body.copy).success && checkCopy(body.copy).length === 0
    && body.copy.options.every((o) => Number.isInteger(o.accentIndex) && o.accentIndex >= 0) ? body.copy : null;
  return sse(async (send) => {
    if (!about) return send("error", { code: "no_profile", message: "Tell us a little about you first." });
    send("stage", { stage: "copy" });
    const { copy, usedModel } = given ? { copy: given, usedModel: !given.source.startsWith("rules") } : await writeCopy(about, body.style);
    send("stage", { stage: "render" });
    const input = { about, copy, style: body.style ?? "midnight-glow", brand: body.brand, photo: p.photo?.processed, lightSeed: body.lightSeed };
    let variants;
    let fallback = false;
    try {
      variants = await generateTop3(p.id, input, send, req.signal, engineUrlFor(req));
    } catch (e) {
      // Engine not running / render failed: never a dead end — rule-based variants instead.
      if (!(e instanceof EngineDown)) throw e;
      console.warn("[variants] engine unavailable, using rule-based variants:", e.message);
      variants = fallbackVariants(input);
      fallback = true;
    }
    // The project may have been deleted while this ran: report it instead of a silent no-op.
    if (!(await updateProject(p.id, { variants }))) {
      return send("error", { code: "not_found", message: "This project doesn't exist any more." });
    }
    send("result", { variants, headlines: headlineParts(copy), copySource: copy.source, usedModel, fallback });
  }, req);
}
