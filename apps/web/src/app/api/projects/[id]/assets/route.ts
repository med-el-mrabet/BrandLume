import { NextResponse } from "next/server";
import sharp from "sharp";
import { fileUrl, storage } from "@/server/storage";
import { fail, withProject } from "@/server/http";
import { limit, tooLarge } from "@/server/security";

export const runtime = "nodejs";

/** POST multipart { file, kind: "logo" } → a trimmed PNG (≤ 400×120) for proof logos. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  if (tooLarge(req, 6 * 1024 * 1024)) return fail(413, "too_large", "That image is larger than 5 MB.");
  const limited = limit(req, "upload");
  if (limited) return limited;
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return fail(400, "no_file", "Choose an image.");
  if (file.size > 5 * 1024 * 1024) return fail(413, "too_large", "That image is larger than 5 MB.");
  try {
    const png = await sharp(Buffer.from(await file.arrayBuffer())).trim().resize(400, 120, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
    const key = `projects/${p.id}/assets/logo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.png`;
    await storage.put(key, png);
    return NextResponse.json({ url: fileUrl(key) });
  } catch {
    return fail(415, "unreadable", "That file isn't an image we can read. Use PNG, JPG or SVG exported as PNG.");
  }
}
