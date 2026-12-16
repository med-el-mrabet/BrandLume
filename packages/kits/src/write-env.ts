/** `pnpm kits:env`: writes .env.local (repo root, for worker/scripts) and apps/web/.env.local. */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { localSupabase, REPO_ROOT } from "./supabase-status";

const s = localSupabase();
const shared = [
  `SUPABASE_URL=${s.apiUrl}`,
  `SUPABASE_ANON_KEY=${s.anonKey}`,
  `SUPABASE_SERVICE_ROLE_KEY=${s.serviceRoleKey}`,
  `REDIS_URL=redis://127.0.0.1:6379`,
  `SITE_URL=http://localhost:3000`,
];
writeFileSync(join(REPO_ROOT, ".env.local"), shared.join("\n") + "\n");
writeFileSync(
  join(REPO_ROOT, "apps/web/.env.local"),
  [...shared, `NEXT_PUBLIC_SUPABASE_URL=${s.apiUrl}`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=${s.anonKey}`].join("\n") + "\n",
);
console.log("wrote .env.local and apps/web/.env.local");
