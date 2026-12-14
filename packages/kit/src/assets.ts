import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ASSET_DIR, ASSET_ORIGIN } from "@banner/renderer";

/**
 * Content-addressed asset store. The renderer serves ASSET_DIR under ASSET_ORIGIN, so specs only
 * ever contain stable `https://assets.kit.local/<sha256>.<ext>` URLs (cache keys stay stable).
 */
export function putAsset(data: Buffer | Uint8Array, ext: string): string {
  mkdirSync(ASSET_DIR, { recursive: true });
  const name = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${ext}`;
  const file = join(ASSET_DIR, name);
  if (!existsSync(file)) {
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, data);
    renameSync(tmp, file);
  }
  return `${ASSET_ORIGIN}/${name}`;
}

export function assetPath(url: string): string {
  if (!url.startsWith(ASSET_ORIGIN)) throw new Error(`not a kit asset: ${url}`);
  return join(ASSET_DIR, url.slice(ASSET_ORIGIN.length + 1));
}

export const readAsset = (url: string) => readFileSync(assetPath(url));

export async function fetchToAsset(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : type.includes("jpeg") ? "jpg" : url.split(".").pop()!.split("?")[0];
  return putAsset(Buffer.from(await res.arrayBuffer()), ext);
}
