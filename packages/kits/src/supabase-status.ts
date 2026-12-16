/** Reads the local stack's URLs/keys from `supabase status` (dev + tests only). */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

export type LocalSupabase = { apiUrl: string; anonKey: string; serviceRoleKey: string; dbUrl: string };

export function localSupabase(): LocalSupabase {
  const out = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], { cwd: REPO_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const env: Record<string, string> = {};
  for (const line of out.split("\n")) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) env[m[1]] = m[2];
  }
  const need = (k: string) => {
    if (!env[k]) throw new Error(`supabase status has no ${k}; is the stack running? (pnpm db:start)`);
    return env[k];
  };
  return { apiUrl: need("API_URL"), anonKey: need("ANON_KEY"), serviceRoleKey: need("SERVICE_ROLE_KEY"), dbUrl: need("DB_URL") };
}
