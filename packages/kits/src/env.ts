/**
 * Runtime configuration. Locally `pnpm kits:env` writes these from `supabase status` into
 * `.env.local` files; tests read `supabase status` directly (test/supabase-env.ts).
 */
export type KitsEnv = {
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  redisUrl: string;
  /** Public URL of the web app (magic-link redirects). */
  siteUrl: string;
};

function need(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`${name} is not set (run \`pnpm kits:env\` after \`pnpm db:start\`)`);
  return v;
}

export function kitsEnv(): KitsEnv {
  return {
    supabaseUrl: need("SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    anonKey: need("SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serviceRoleKey: need("SUPABASE_SERVICE_ROLE_KEY"),
    redisUrl: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
    siteUrl: process.env.SITE_URL ?? "http://localhost:3000",
  };
}
