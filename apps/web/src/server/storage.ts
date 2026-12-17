import "server-only";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, normalize, resolve } from "node:path";

/**
 * File storage behind an interface so a cloud bucket (Supabase Storage) can replace the local
 * disk later. Keys look like "projects/<id>/photo/original.jpg". Served by /api/files/<key>.
 */
export interface FileStore {
  put(key: string, data: Buffer | Uint8Array, contentType?: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  exists(key: string): Promise<boolean>;
  remove(prefix: string): Promise<void>;
  /** Absolute path for tools that need a file (Playwright, sharp). Local store only. */
  path(key: string): string;
}

/** Monorepo root (nearest pnpm-workspace.yaml above the server's cwd). */
function repoRoot() {
  let d = process.cwd();
  for (let i = 0; i < 6 && !existsSync(join(d, "pnpm-workspace.yaml")); i++) d = dirname(d);
  return d;
}

// Always absolute: the engine writes exports to paths we send it and rejects relative ones.
export const STORAGE_ROOT = process.env.STORAGE_DIR ? resolve(process.env.STORAGE_DIR) : resolve(repoRoot(), "storage");

/** Rejects "..", absolute paths and anything outside the root. */
export function safeKey(key: string): string {
  const k = normalize(key).replace(/^\/+/, "");
  if (k.startsWith("..") || k.includes("\0") || !/^[\w./-]+$/.test(k)) throw new Error(`bad storage key: ${key}`);
  return k;
}

class LocalDiskStore implements FileStore {
  constructor(private root: string) {}
  path(key: string) { return join(this.root, safeKey(key)); }
  async put(key: string, data: Buffer | Uint8Array) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data);
  }
  async get(key: string) {
    try { return await readFile(this.path(key)); } catch { return null; }
  }
  async exists(key: string) {
    try { await stat(this.path(key)); return true; } catch { return false; }
  }
  async remove(prefix: string) { await rm(this.path(prefix), { recursive: true, force: true }); }
}

export const storage: FileStore = new LocalDiskStore(STORAGE_ROOT);

/** Public origin the browser AND the renderer can fetch files from (absolute: spec URLs must be). */
export const APP_ORIGIN = (process.env.APP_ORIGIN ?? "http://localhost:3000").replace(/\/$/, "");
export const fileUrl = (key: string) => `${APP_ORIGIN}/api/files/${safeKey(key)}`;
