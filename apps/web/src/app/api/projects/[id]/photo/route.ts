import { NextResponse } from "next/server";
import { updateProject } from "@/server/projects";
import { storeOriginal } from "@/server/photo";
import { fail, withProject } from "@/server/http";
import { limit, tooLarge } from "@/server/security";

export const runtime = "nodejs";
const MAX = 15 * 1024 * 1024;

/** POST multipart { photo } → stores the original; processing is a separate (streamed) call. DELETE removes it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  if (tooLarge(req, MAX + 1024 * 1024)) return fail(413, "too_large", "That photo is larger than 15 MB. Try a smaller one.");
  const limited = limit(req, "upload");
  if (limited) return limited;
  const file = (await req.formData().catch(() => null))?.get("photo");
  if (!(file instanceof File) || file.size === 0) return fail(400, "no_file", "Choose a photo to upload.");
  if (file.size > MAX) return fail(413, "too_large", "That photo is larger than 15 MB. Try a smaller one.");
  try {
    const asset = await storeOriginal(p.id, Buffer.from(await file.arrayBuffer()));
    const project = await updateProject(p.id, { photo: asset });
    return NextResponse.json({ photo: asset, project });
  } catch {
    return fail(415, "unreadable", "That file isn't an image we can read. Upload a JPG, PNG or WebP.");
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  const project = await updateProject(p.id, { photo: null as never });
  return NextResponse.json({ project });
}
