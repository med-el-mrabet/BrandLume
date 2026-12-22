import { NextResponse } from "next/server";
import { deleteProject, updateProject, type ProjectPatch } from "@/server/projects";
import { fail, withProject } from "@/server/http";
import { photoIsOwn, tooLarge } from "@/server/security";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const p = await withProject((await params).id);
  return p instanceof NextResponse ? p : NextResponse.json({ project: p });
}

/** Autosave + intake: partial update of name / about / photo / doc / stage / variants. */
export async function PATCH(req: Request, { params }: Ctx) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  if (tooLarge(req, 3_000_000)) return fail(413, "too_large", "This design is too large to save.");
  const body = (await req.json().catch(() => null)) as ProjectPatch | null;
  if (!body || typeof body !== "object") return fail(400, "bad_request", "Nothing to save.");
  const allowed: (keyof ProjectPatch)[] = ["name", "about", "photo", "doc", "stage", "variants", "thumb"];
  const patch: ProjectPatch = {};
  for (const k of allowed) if (k in body) (patch as Record<string, unknown>)[k] = body[k];
  // The photo is written by the upload/processing routes; a client may only clear it or send it back unchanged.
  if ("photo" in patch && !photoIsOwn(p.id, patch.photo)) return fail(400, "bad_photo", "This photo can't be used. Upload it again.");
  if (typeof patch.name === "string") patch.name = patch.name.trim().slice(0, 80) || p.name;
  if (patch.doc && JSON.stringify(patch.doc).length > 2_000_000) return fail(413, "too_large", "This design is too large to save.");
  return NextResponse.json({ project: await updateProject(p.id, patch) });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  await deleteProject(p.id);
  return NextResponse.json({ ok: true });
}
