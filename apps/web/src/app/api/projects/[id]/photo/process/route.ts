import { NextResponse } from "next/server";
import { getProject, updateProject } from "@/server/projects";
import { PhotoError, processPhoto } from "@/server/photo";
import { sse, withProject } from "@/server/http";
import { limit, photoIsOwn } from "@/server/security";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * POST { style? } → text/event-stream:
 *   step {step, state: active|done|skipped}  ·  result {photo}  ·  error {code, message}
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  const limited = limit(req, "heavy");
  if (limited) return limited;
  const { style = "midnight-glow" } = (await req.json().catch(() => ({}))) as { style?: string };
  const styleId = /^[a-z0-9-]{1,40}$/.test(String(style)) ? String(style) : "midnight-glow";
  return sse(async (send, signal) => {
    if (!p.photo) return send("error", { code: "no_photo", message: "Upload a photo first." });
    if (p.photo.sample || !photoIsOwn(p.id, p.photo)) return send("error", { code: "no_photo", message: "Upload your own photo first." });
    send("step", { step: "upload", state: "done" });
    try {
      const processed = await processPhoto(p.id, p.photo, styleId, (e) => send("step", e), signal);
      // Re-read: the user may have edited the project while the photo was processing.
      const fresh = await getProject(p.id);
      const photo = { ...(fresh?.photo ?? p.photo), processed };
      await updateProject(p.id, { photo });
      send("result", { photo });
    } catch (e) {
      if (e instanceof PhotoError) send("error", { code: `photo_${e.status}`, message: e.message });
      else throw e;
    }
  }, req);
}
