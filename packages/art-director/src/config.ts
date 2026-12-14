import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const PKG_ROOT = resolve(here, "..");
export const REPO_ROOT = resolve(PKG_ROOT, "../..");
export const OUT_DIR = resolve(REPO_ROOT, "out/art-director");

const envFile = resolve(PKG_ROOT, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const config = {
  ollamaUrl: (process.env.OLLAMA_URL ?? "http://localhost:11434").replace(/\/$/, ""),
  copyModel: process.env.OLLAMA_COPY_MODEL ?? "qwen2.5:7b",
  visionModel: process.env.OLLAMA_VISION_MODEL ?? "qwen2.5vl:7b",
  visionFallback: process.env.OLLAMA_VISION_FALLBACK ?? "gemma3:4b",
};
