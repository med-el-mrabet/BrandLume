import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(here, "../../..");
export const TEMPLATES_SRC = resolve(REPO_ROOT, "packages/templates/src");
export const CACHE_DIR = resolve(REPO_ROOT, ".cache/renders");
export const OUT_DIR = resolve(REPO_ROOT, "out");
/** Content-addressed local assets served to the render page under ASSET_ORIGIN (kit photos, screenshots). */
export const ASSET_DIR = resolve(REPO_ROOT, ".cache/kit-assets");
