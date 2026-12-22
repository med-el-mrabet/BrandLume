import { NextResponse } from "next/server";
import { writeCopy } from "@/server/copy";
import { fail, withProject } from "@/server/http";
import { limit } from "@/server/security";
import type { About } from "@/lib/studio/types";
import { headlineParts } from "@/lib/studio/copy";

export const runtime = "nodejs";
export const maxDuration = 180;

/**
 * POST { about?, style? } → { copy, headlines (3 × HeadlinePart[]), usedModel }.
 * Local Ollama when available; otherwise copy built from the user's own words (usedModel false).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  const limited = limit(req, "heavy");
  if (limited) return limited;
  const body = (await req.json().catch(() => ({}))) as { about?: About; style?: string };
  const about = body.about ?? p.about;
  if (!about) return fail(400, "no_profile", "Tell us a little about you first.");
  try {
    const { copy, usedModel } = await writeCopy(about, body.style);
    return NextResponse.json({ copy, headlines: headlineParts(copy), usedModel });
  } catch (e) {
    console.error("[copy]", e);
    return fail(500, "copy_failed", "We couldn't write suggestions right now. Please try again.");
  }
}
