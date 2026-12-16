import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(here, "../../..");
export const TEMPLATES_SRC = resolve(REPO_ROOT, "packages/templates/src");
/** Style packs (tokens, palettes, voices, lighting ranges) also change pixels. */
export const TEMPLATES_STYLES = resolve(REPO_ROOT, "packages/templates/styles");
export const CACHE_DIR = resolve(REPO_ROOT, ".cache/renders");
export const OUT_DIR = resolve(REPO_ROOT, "out");
