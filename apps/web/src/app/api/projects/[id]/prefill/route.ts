import { NextResponse } from "next/server";
import { extractAbout, pdfToText } from "@/server/prefill";
import { fail, withProject } from "@/server/http";
import { limit, tooLarge } from "@/server/security";

export const runtime = "nodejs";
export const maxDuration = 120;

/** POST multipart { pdf } (the user's own LinkedIn "Save to PDF" export) or JSON { text } → About fields to review. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await withProject((await params).id);
  if (p instanceof NextResponse) return p;
  if (tooLarge(req, 11 * 1024 * 1024)) return fail(413, "too_large", "That PDF is larger than 10 MB.");
  const limited = limit(req, "upload");
  if (limited) return limited;
  let text = "";
  const type = req.headers.get("content-type") ?? "";
  try {
    if (type.includes("multipart/form-data")) {
      const file = (await req.formData()).get("pdf");
      if (!(file instanceof File)) return fail(400, "no_file", "Choose your LinkedIn profile PDF.");
      if (file.size > 10 * 1024 * 1024) return fail(413, "too_large", "That PDF is larger than 10 MB.");
      const buf = new Uint8Array(await file.arrayBuffer());
      if (String.fromCharCode(...buf.slice(0, 4)) !== "%PDF") return fail(415, "not_pdf", "That file isn't a PDF. On LinkedIn: your profile → More → Save to PDF.");
      text = await pdfToText(buf);
    } else {
      text = String(((await req.json().catch(() => ({}))) as { text?: string }).text ?? "");
    }
  } catch {
    return fail(422, "unreadable", "We couldn't read that PDF. Try pasting your profile text instead.");
  }
  if (text.trim().length < 20) return fail(422, "too_short", "There isn't enough text to fill in your profile. Add a few sentences about what you do.");
  const { about, usedModel } = await extractAbout(text);
  return NextResponse.json({ about, usedModel });
}
