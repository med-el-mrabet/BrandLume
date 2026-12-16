/**
 * Serves brand logos and photos to the renderer's browser from memory at content-addressed URLs
 * (http://127.0.0.1:<port>/a/<sha256>). Same bytes → same URL → same spec hash, so the renderer's
 * PNG cache keeps working (signed storage URLs change every time and expire).
 */
import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_ASSET_BYTES = 15 * 1024 * 1024;
const MAX_ENTRIES = 500;

export class AssetServer {
  private assets = new Map<string, { body: Buffer; type: string }>();
  private server: Server | null = null;
  private base = "";

  async start() {
    if (this.server) return;
    this.server = createServer((req, res) => {
      const id = req.url?.match(/^\/a\/([0-9a-f]{64})/)?.[1];
      const a = id && this.assets.get(id);
      if (!a) return void res.writeHead(404).end();
      res.writeHead(200, { "Content-Type": a.type, "Cache-Control": "public, max-age=31536000, immutable" }).end(a.body);
    });
    await new Promise<void>((r) => this.server!.listen(0, "127.0.0.1", r));
    const addr = this.server.address();
    if (!addr || typeof addr === "string") throw new Error("asset server failed to bind");
    this.base = `http://127.0.0.1:${addr.port}`;
  }

  register(body: Buffer, type: string): string {
    if (!/^image\//.test(type)) throw new Error(`not an image (${type})`);
    if (body.length > MAX_ASSET_BYTES) throw new Error("image is larger than 15 MB");
    const id = createHash("sha256").update(type).update("\0").update(body).digest("hex");
    if (!this.assets.has(id) && this.assets.size >= MAX_ENTRIES) this.assets.delete(this.assets.keys().next().value!);
    this.assets.set(id, { body, type });
    return `${this.base}/a/${id}`;
  }

  async close() {
    await new Promise<void>((r) => (this.server ? this.server.close(() => r()) : r()));
    this.server = null;
  }
}

function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v === "::" ||
      (v.startsWith("::ffff:") && isPrivateAddress(v.slice(7)));
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

/**
 * Fetches an admin-supplied photo URL (CSV). SSRF guard: http(s) only, public addresses only,
 * image content type, size cap, timeout, no redirects to elsewhere.
 */
export async function fetchExternalImage(url: string): Promise<{ body: Buffer; type: string }> {
  const u = new URL(url);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("photo URL must be http(s)");
  const addrs = await lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new Error("photo URL points to a private address");
  const res = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`photo URL returned HTTP ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!type.startsWith("image/")) throw new Error(`photo URL is not an image (${type || "no content type"})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_ASSET_BYTES) throw new Error("photo is larger than 15 MB");
  const body = Buffer.from(await res.arrayBuffer());
  if (body.length > MAX_ASSET_BYTES) throw new Error("photo is larger than 15 MB");
  return { body, type };
}
