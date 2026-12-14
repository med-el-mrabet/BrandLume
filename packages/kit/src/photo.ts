import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { REPO_ROOT } from "@banner/renderer";
import type { ProcessedPhoto, ThemeTokens } from "@banner/templates";
import { fetchToAsset } from "./assets";

const CACHE = join(REPO_ROOT, ".cache/kit-photos");

/**
 * Photo → services/vision POST /process-photo (cutout, alignment, relight in the kit's light),
 * then every output file is copied into the asset store. Cached per photo + style + light.
 * A brand palette re-lights the photo with the brand's colours (bg, glow, rim = streak).
 */
export async function processPhoto(file: string, style: string, palette?: ThemeTokens, visionUrl = process.env.VISION_URL ?? "http://localhost:8100"): Promise<ProcessedPhoto> {
  const bytes = readFileSync(file);
  const tokens = palette ? { bg_from: palette.bgDeep, bg_to: palette.bgMid, glow: palette.glow, rim: palette.streak } : undefined;
  const key = createHash("sha256").update(bytes).update(style).update(JSON.stringify(tokens ?? null)).digest("hex").slice(0, 32);
  const cached = join(CACHE, `${key}.json`);
  if (existsSync(cached)) return JSON.parse(readFileSync(cached, "utf8"));

  const form = new FormData();
  form.set("photo", new Blob([bytes]), basename(file));
  form.set("style", style);
  if (tokens) form.set("tokens", JSON.stringify(tokens));
  const res = await fetch(`${visionUrl}/process-photo`, { method: "POST", body: form, signal: AbortSignal.timeout(600_000) });
  if (!res.ok) throw new Error(`vision ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const out = await res.json() as ProcessedPhoto & { warnings?: unknown[] };
  const files = Object.fromEntries(await Promise.all(
    Object.entries(out.files).filter(([, u]) => u).map(async ([k, u]) => [k, await fetchToAsset(u as string)]),
  )) as ProcessedPhoto["files"];
  const photo = { id: out.id, files, canvas: out.canvas } as ProcessedPhoto;
  if (out.warnings?.length) console.warn(`photo warnings (${basename(file)}): ${JSON.stringify(out.warnings)}`);
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(cached, JSON.stringify(photo));
  return photo;
}
