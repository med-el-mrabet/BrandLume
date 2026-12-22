import { NextResponse } from "next/server";
import { BrandFetchError, brandFromUrl, paletteFromImage } from "@/server/brand";
import { fileUrl, storage } from "@/server/storage";
import { fail, ownedProject } from "@/server/http";
import { limit, tooLarge } from "@/server/security";
import sharp from "sharp";

export const runtime = "nodejs";

/**
 * Brand colours for the theme generator.
 *   multipart { logo, projectId } → palette from the logo (logo stored as a white-on-transparent PNG option)
 *   JSON { url } → theme colour / icon of the website
 */
export async function POST(req: Request) {
  const type = req.headers.get("content-type") ?? "";
  try {
    if (type.includes("multipart/form-data")) {
      if (tooLarge(req, 6 * 1024 * 1024)) return fail(413, "too_large", "That logo is larger than 5 MB.");
      const limited = limit(req, "upload");
      if (limited) return limited;
      const form = await req.formData();
      const file = form.get("logo");
      const projectId = String(form.get("projectId") ?? "");
      if (!(file instanceof File) || !/^[a-z0-9]{6,32}$/.test(projectId)) return fail(400, "no_file", "Choose a logo image.");
      if (file.size > 5 * 1024 * 1024) return fail(413, "too_large", "That logo is larger than 5 MB.");
      // Only into a project the caller owns (someone else's answers like a missing one).
      if (!(await ownedProject(projectId))) return fail(404, "not_found", "This project doesn't exist any more.");
      const buf = Buffer.from(await file.arrayBuffer());
      const pal = await paletteFromImage(buf);
      if (!pal) return fail(422, "no_colours", "We couldn't find colours in that logo. Pick them by hand below.");
      const key = `projects/${projectId}/brand/logo-${Date.now()}.png`;
      await storage.put(key, await sharp(buf).resize(600, 200, { fit: "inside", withoutEnlargement: true }).png().toBuffer());
      return NextResponse.json({ ...pal, logo: fileUrl(key) });
    }
    const limited = limit(req, "fetch");
    if (limited) return limited;
    const { url } = (await req.json().catch(() => ({}))) as { url?: string };
    if (!url || url.length > 300) return fail(400, "no_url", "Paste your website address.");
    const res = await brandFromUrl(url);
    if (!res) return fail(422, "no_colours", "We couldn't find brand colours on that site. Upload your logo instead.");
    return NextResponse.json({ base: res.base, accent: res.accent, colors: res.colors });
  } catch (e) {
    // Only our own messages reach the user (no network details that would help probe our side).
    return fail(422, "brand_failed", e instanceof BrandFetchError ? e.message : "We couldn't read that site. Upload your logo instead.");
  }
}
