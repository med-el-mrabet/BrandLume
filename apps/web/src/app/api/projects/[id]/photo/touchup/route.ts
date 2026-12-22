import { NextResponse } from "next/server";
import { updateProject } from "@/server/projects";
import { applyTouchUp, PhotoError } from "@/server/photo";
import { fail, withProject } from "@/server/http";
import { limit, photoIsOwn, tooLarge } from "@/server/security";

export const runtime = "nodejs";

/** POST multipart { mask } (PNG whose alpha is the edited cutout matte) → new cutout/relit files. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  if (!p.photo?.processed) return fail(400, "no_photo", "Process a photo first.");
  if (p.photo.sample) return fail(400, "sample_photo", "Upload your own photo to touch it up.");
  if (!photoIsOwn(p.id, p.photo)) return fail(400, "bad_photo", "Process your photo again first.");
  if (tooLarge(req, 20 * 1024 * 1024)) return fail(413, "too_large", "That edit is too large.");
  const limited = limit(req, "upload");
  if (limited) return limited;
  const mask = (await req.formData().catch(() => null))?.get("mask");
  if (!(mask instanceof File)) return fail(400, "no_mask", "Nothing to apply.");
  try {
    const processed = await applyTouchUp(p.id, p.photo.processed, Buffer.from(await mask.arrayBuffer()));
    const photo = { ...p.photo, processed, touchedUp: true };
    await updateProject(p.id, { photo });
    return NextResponse.json({ photo });
  } catch (e) {
    if (e instanceof PhotoError) return fail(e.status, "touchup", e.message);
    throw e;
  }
}
