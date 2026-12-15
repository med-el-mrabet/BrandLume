import { extname } from "node:path";
import { safeKey, storage } from "@/server/storage";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".zip": "application/zip", ".pdf": "application/pdf", ".json": "application/json",
};

/** Serves project files from storage (local v1: no auth; ids are unguessable). */
export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  let key: string;
  try { key = safeKey((await params).key.join("/")); } catch { return new Response("Not found", { status: 404 }); }
  if (!key.startsWith("projects/")) return new Response("Not found", { status: 404 });
  const buf = await storage.get(key);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": TYPES[extname(key).toLowerCase()] ?? "application/octet-stream",
      // Keys are content-specific (new name on every change) → cache hard.
      "Cache-Control": "public, max-age=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
