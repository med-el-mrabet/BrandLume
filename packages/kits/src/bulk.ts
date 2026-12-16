/**
 * Admin/employee actions. Every function takes a Supabase client authenticated AS THE CALLER,
 * so Row Level Security + the guard triggers decide what is allowed — never this code.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseEmployeesCsv, type CsvResult } from "./csv";
import { enqueueKits } from "./queue";
import type { KitsEnv } from "./env";

const CHUNK = 200;
const chunks = <T>(xs: T[], n = CHUNK) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

function check<T>(r: { data: T; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
}

export type BulkStartResult = { jobId: string | null; queued: number; errors: CsvResult["errors"] };

/** CSV → employees (upsert by email) → one kit per employee (queued) → render jobs. */
export async function startBulkJob(
  db: SupabaseClient, env: Pick<KitsEnv, "redisUrl">, orgId: string, csvText: string, filename?: string,
): Promise<BulkStartResult> {
  const { rows, errors } = parseEmployeesCsv(csvText);
  if (!rows.length) return { jobId: null, queued: 0, errors };

  const job = check(
    await db.from("bulk_jobs").insert({ org_id: orgId, total: rows.length, source_filename: filename?.slice(0, 200) ?? null }).select("id").single(),
    "creating the job",
  ) as { id: string };

  const employees: { id: string; email: string }[] = [];
  for (const part of chunks(rows)) {
    const res = check(
      await db.from("employees").upsert(
        part.map((r) => ({ org_id: orgId, name: r.name, email: r.email, job_title: r.job_title, department: r.department, photo_url: r.photo_url ?? null })),
        { onConflict: "org_id,email" },
      ).select("id, email"),
      "saving employees",
    ) as { id: string; email: string }[];
    employees.push(...res);
  }

  const ids = new Set(employees.map((e) => e.id));
  const existing = (check(await db.from("kits").select("id, employee_id, status").eq("org_id", orgId), "loading kits") as {
    id: string; employee_id: string; status: string;
  }[]).filter((k) => ids.has(k.employee_id));
  const has = new Set(existing.map((k) => k.employee_id));

  const kitIds: string[] = [];
  const fresh = employees.filter((e) => !has.has(e.id));
  for (const part of chunks(fresh)) {
    const res = check(
      await db.from("kits").insert(part.map((e) => ({ org_id: orgId, employee_id: e.id, job_id: job.id }))).select("id"),
      "creating kits",
    ) as { id: string }[];
    kitIds.push(...res.map((k) => k.id));
  }
  const requeue = existing.filter((k) => k.status !== "rendering").map((k) => k.id);
  const busy = existing.filter((k) => k.status === "rendering").map((k) => k.id);
  for (const part of chunks(requeue)) {
    check(await db.from("kits").update({ status: "queued", job_id: job.id }).in("id", part), "re-queueing kits");
  }
  for (const part of chunks(busy)) check(await db.from("kits").update({ job_id: job.id }).in("id", part), "attaching kits");
  kitIds.push(...requeue);

  await enqueueKits(env.redisUrl, kitIds);
  return { jobId: job.id, queued: kitIds.length, errors };
}

/** Re-queue failed kits of an org (optionally one job). */
export async function retryFailed(db: SupabaseClient, env: Pick<KitsEnv, "redisUrl">, orgId: string, jobId?: string) {
  let q = db.from("kits").update({ status: "queued", error: null }).eq("org_id", orgId).eq("status", "failed");
  if (jobId) q = q.eq("job_id", jobId);
  const res = check(await q.select("id"), "retrying") as { id: string }[];
  await enqueueKits(env.redisUrl, res.map((k) => k.id));
  return res.length;
}

/** Re-render specific kits (admin regenerate, or an employee after editing unlocked fields). */
export async function regenerateKits(db: SupabaseClient, env: Pick<KitsEnv, "redisUrl">, kitIds: string[]) {
  const res = check(await db.from("kits").update({ status: "queued" }).in("id", kitIds).select("id"), "regenerating") as { id: string }[];
  await enqueueKits(env.redisUrl, res.map((k) => k.id));
  return res.length;
}

export async function reviewKits(db: SupabaseClient, kitIds: string[], decision: "released" | "rejected", note?: string) {
  const res = check(
    await db.from("kits").update({ status: decision, review_note: note ?? null }).in("id", kitIds).select("id"),
    decision === "released" ? "approving" : "rejecting",
  ) as { id: string }[];
  return res.length;
}

/**
 * Sends each employee a magic link (Supabase email; template supabase/templates/magic_link.html
 * → /auth/confirm?token_hash=…&next=/kit). Only employees the caller can read (admins) get one.
 */
export async function sendMagicLinks(db: SupabaseClient, env: KitsEnv, orgId: string, employeeIds?: string[]) {
  let q = db.from("employees").select("id, email").eq("org_id", orgId);
  if (employeeIds?.length) q = q.in("id", employeeIds);
  const emps = check(await q, "loading employees") as { id: string; email: string }[];
  const anon = createClient(env.supabaseUrl, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false, flowType: "implicit" } });
  const failed: { email: string; error: string }[] = [];
  for (const e of emps) {
    const { error } = await anon.auth.signInWithOtp({
      email: e.email,
      options: { shouldCreateUser: true, emailRedirectTo: `${env.siteUrl}/kit` },
    });
    if (error) failed.push({ email: e.email, error: error.message });
  }
  return { sent: emps.length - failed.length, failed };
}
