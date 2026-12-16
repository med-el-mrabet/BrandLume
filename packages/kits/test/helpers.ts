import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import pg from "pg";
import { localSupabase } from "../src/supabase-status";
import type { KitsEnv } from "../src/env";

export const local = localSupabase();
export const env: KitsEnv = {
  supabaseUrl: local.apiUrl,
  anonKey: local.anonKey,
  serviceRoleKey: local.serviceRoleKey,
  redisUrl: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  siteUrl: "http://localhost:3000",
};

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const service = createClient(env.supabaseUrl, env.serviceRoleKey, opts);
export const anon = () => createClient(env.supabaseUrl, env.anonKey, opts);
export const runId = randomUUID().slice(0, 8);

export type TestUser = { id: string; email: string; client: SupabaseClient };

/** Confirmed user signed in with a password (confirmation triggers employee linking). */
export async function user(name: string): Promise<TestUser> {
  const email = `${name}-${runId}@rls.example`;
  const password = `pw-${runId}-${name}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = anon();
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw s.error;
  return { id: data.user.id, email, client };
}

export async function withPg<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: local.dbUrl });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

export function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export async function waitFor<T>(what: string, fn: () => Promise<T | undefined | null | false>, timeoutMs = 300_000, everyMs = 1_000): Promise<T> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, everyMs));
  }
}
