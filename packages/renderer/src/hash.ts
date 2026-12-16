import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { RENDER_SCALE, type BannerSpec } from "@banner/templates";
import { REPO_ROOT, TEMPLATES_SRC, TEMPLATES_STYLES } from "./paths";

/** Bump when renderer behaviour changes in a way that affects pixels (viewport, scale, wait logic…). */
export const RENDERER_VERSION = 3;

/** JSON with object keys sorted recursively, so key order never changes the hash. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

let templatesFingerprint: string | undefined;
/** sha256 of all template + style-pack source files: editing a template invalidates the cache automatically. */
export function getTemplatesFingerprint(): string {
  if (templatesFingerprint) return templatesFingerprint;
  const h = createHash("sha256");
  for (const file of [...walk(TEMPLATES_SRC), ...walk(TEMPLATES_STYLES)].sort()) {
    h.update(relative(REPO_ROOT, file)).update("\0").update(readFileSync(file)).update("\0");
  }
  return (templatesFingerprint = h.digest("hex"));
}

/** Cache key = sha256(canonical spec + templates fingerprint + renderer version + scale). */
export function specHash(spec: BannerSpec, opts: { debug?: boolean } = {}): string {
  return createHash("sha256")
    .update(canonicalJson(spec))
    .update(`|tpl:${getTemplatesFingerprint()}|r:${RENDERER_VERSION}|s:${RENDER_SCALE}|d:${opts.debug ? 1 : 0}`)
    .digest("hex");
}
