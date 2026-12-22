import { NextResponse } from "next/server";
import { addVersion, listVersions } from "@/server/projects";
import { fail, withProject } from "@/server/http";
import { limit, tooLarge } from "@/server/security";
import type { StudioDoc } from "@/lib/studio/types";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  return NextResponse.json({ versions: await listVersions(p.id) });
}

/** POST { name, doc, kind? } → named snapshot. */
export async function POST(req: Request, { params }: Ctx) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  if (tooLarge(req, 3_000_000)) return fail(413, "too_large", "This design is too large to save.");
  const limited = limit(req, "score");
  if (limited) return limited;
  const body = (await req.json().catch(() => null)) as { name?: string; doc?: StudioDoc; kind?: "manual" | "auto" } | null;
  const doc = body?.doc ?? p.doc;
  if (!doc) return fail(400, "no_doc", "Nothing to snapshot yet.");
  const v = await addVersion(p.id, (body?.name ?? "").trim() || `Snapshot ${new Date().toLocaleString("en-GB")}`, doc, body?.kind === "auto" ? "auto" : "manual");
  return NextResponse.json({ version: v }, { status: 201 });
}
