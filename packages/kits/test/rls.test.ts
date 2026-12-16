/**
 * Tenant isolation: NO organisation can ever see or change another's data.
 * Runs against the local Supabase stack (pnpm db:start) through the real API (PostgREST +
 * Storage) with real user sessions; catalog checks go straight to Postgres.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anon, ok, runId, service, user, withPg, type TestUser } from "./helpers";

type Org = {
  id: string;
  owner: TestUser;
  admin: TestUser;
  employee: TestUser;
  employeeId: string;
  colleagueId: string;
  jobId: string;
  kitId: string;
  colleagueKitId: string;
  kitPng: string;
  colleagueKitPng: string;
};

const png = () => new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: "image/png" });
const svg = () => new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: "image/svg+xml" });

/** Builds an org the way the app does: owner session for everything, service role only for worker output. */
async function makeOrg(tag: string): Promise<Org> {
  const owner = await user(`${tag}-owner`);
  const admin = await user(`${tag}-admin`);
  const employee = await user(`${tag}-employee`);
  const id = ok(await owner.client.rpc("create_organisation", { p_name: `RLS ${tag} ${runId}` })) as string;
  ok(await owner.client.from("memberships").insert({ org_id: id, user_id: admin.id, role: "admin" }));
  ok(await owner.client.from("brand_locks").update({
    name: tag, logo_path: `${id}/logo.svg`, unlocked: ["photo", "tagline"],
    taglines: [[{ t: "One" }, { t: "two", accent: true }], [{ t: "Three" }, { t: "four", accent: true }]],
  }).eq("org_id", id));
  ok(await owner.client.storage.from("brand-assets").upload(`${id}/logo.svg`, svg()));

  // Employee rows: the confirmed user with the same email is linked automatically.
  const [emp, colleague] = ok(await admin.client.from("employees").insert([
    { org_id: id, name: `${tag} Employee`, email: employee.email, job_title: "Engineer" },
    { org_id: id, name: `${tag} Colleague`, email: `${tag}-colleague-${runId}@rls.example`, job_title: "Designer" },
  ]).select("id, user_id")) as { id: string; user_id: string | null }[];
  expect(emp.user_id).toBe(employee.id);
  ok(await admin.client.storage.from("photos").upload(`${id}/${emp.id}/me.svg`, svg()));
  ok(await admin.client.storage.from("photos").upload(`${id}/${colleague.id}/me.svg`, svg()));

  const job = ok(await admin.client.from("bulk_jobs").insert({ org_id: id, total: 2 }).select("id").single()) as { id: string };
  const kits = ok(await admin.client.from("kits").insert([
    { org_id: id, employee_id: emp.id, job_id: job.id },
    { org_id: id, employee_id: colleague.id, job_id: job.id },
  ]).select("id, employee_id")) as { id: string; employee_id: string }[];
  const kit = kits.find((k) => k.employee_id === emp.id)!;
  const colleagueKit = kits.find((k) => k.employee_id === colleague.id)!;

  // Worker output (service role), then the owner approves the employee's kit only.
  const kitPng = `${id}/${emp.id}/${kit.id}/1-test.png`;
  const colleagueKitPng = `${id}/${colleague.id}/${colleagueKit.id}/1-test.png`;
  for (const [k, path] of [[kit, kitPng], [colleagueKit, colleagueKitPng]] as const) {
    ok(await service.storage.from("kits").upload(path, png()));
    ok(await service.from("kits").update({ status: "pending_approval", variants: [{ path }, { path }, { path }] }).eq("id", k.id));
  }
  ok(await owner.client.from("kits").update({ status: "released" }).eq("id", kit.id));

  return { id, owner, admin, employee, employeeId: emp.id, colleagueId: colleague.id, jobId: job.id, kitId: kit.id, colleagueKitId: colleagueKit.id, kitPng, colleagueKitPng };
}

let A: Org;
let B: Org;
let outsider: TestUser;

beforeAll(async () => {
  [A, B] = await Promise.all([makeOrg("a"), makeOrg("b")]);
  outsider = await user("outsider");
});

const TABLES = ["organisations", "memberships", "brand_locks", "employees", "bulk_jobs", "kits", "bulk_job_progress"] as const;
const orgColumn = (t: string) => (t === "organisations" ? "id" : "org_id");

describe("catalog: RLS everywhere", () => {
  it("every table in public has RLS enabled", async () => {
    const rows = await withPg(async (c) =>
      (await c.query(`select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
                      where n.nspname = 'public' and c.relkind in ('r', 'p')`)).rows as { relname: string; relrowsecurity: boolean }[]);
    expect(rows.length).toBeGreaterThanOrEqual(6);
    expect(rows.filter((r) => !r.relrowsecurity).map((r) => r.relname)).toEqual([]);
  });

  it("every view in public runs with the caller's permissions (security_invoker)", async () => {
    const rows = await withPg(async (c) =>
      (await c.query(`select c.relname, coalesce(c.reloptions::text[] @> '{security_invoker=true}', false) as invoker
                      from pg_class c join pg_namespace n on n.oid = c.relnamespace
                      where n.nspname = 'public' and c.relkind in ('v', 'm')`)).rows as { relname: string; invoker: boolean }[]);
    expect(rows.filter((r) => !r.invoker).map((r) => r.relname)).toEqual([]);
  });

  it("every table has at least one policy, and none is granted to anon/public", async () => {
    const res = await withPg(async (c) => ({
      missing: (await c.query(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                               where n.nspname = 'public' and c.relkind = 'r'
                                 and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)`)).rows,
      open: (await c.query(`select schemaname, tablename, policyname, roles::text from pg_policies
                            where (schemaname = 'public' or (schemaname = 'storage' and policyname ~ '^(brand_assets|photos|kits)_'))
                              and roles && '{anon,public}'::name[]`)).rows,
    }));
    expect(res.missing).toEqual([]);
    expect(res.open).toEqual([]);
  });

  it("anon can't execute private helpers or create organisations", async () => {
    const r = await anon().rpc("create_organisation", { p_name: "nope" });
    expect(r.error).not.toBeNull();
    const priv = await withPg(async (c) =>
      (await c.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                      where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute')`)).rows);
    expect(priv).toEqual([]);
  });
});

describe("reads never cross organisations", () => {
  const viewers = () => ({ ownerB: B.owner, adminB: B.admin, employeeB: B.employee, outsider });

  it.each(TABLES)("%s: org B's users and outsiders see none of org A's rows", async (table) => {
    for (const [who, u] of Object.entries(viewers())) {
      const r = await u.client.from(table).select("*").eq(orgColumn(table), A.id);
      expect(r.error, `${who} on ${table}`).toBeNull();
      expect(r.data, `${who} on ${table}`).toEqual([]);
    }
  });

  it.each(TABLES)("%s: anon sees nothing at all", async (table) => {
    const r = await anon().from(table).select("*");
    expect(r.data ?? []).toEqual([]);
  });

  it("unfiltered selects only ever return the caller's own org", async () => {
    for (const u of [B.owner, B.admin, B.employee]) {
      for (const table of TABLES) {
        const rows = (ok(await u.client.from(table).select("*")) ?? []) as Record<string, string>[];
        expect(rows.every((r) => r[orgColumn(table)] === B.id), `${u.email} ${table}`).toBe(true);
      }
    }
    for (const table of TABLES) expect(ok(await outsider.client.from(table).select("*"))).toEqual([]);
  });
});

describe("writes never cross organisations", () => {
  const ownerB = () => B.owner.client;

  it("updates/deletes on org A's rows affect nothing", async () => {
    const tries: [string, () => PromiseLike<{ data: unknown[] | null; error: unknown }>][] = [
      ["org", () => ownerB().from("organisations").update({ name: "pwned" }).eq("id", A.id).select()],
      ["brand", () => ownerB().from("brand_locks").update({ name: "pwned" }).eq("org_id", A.id).select()],
      ["employee", () => ownerB().from("employees").update({ name: "pwned" }).eq("org_id", A.id).select()],
      ["kit", () => ownerB().from("kits").update({ status: "queued" }).eq("org_id", A.id).select()],
      ["membership", () => ownerB().from("memberships").update({ role: "employee" }).eq("org_id", A.id).select()],
      ["del employees", () => ownerB().from("employees").delete().eq("org_id", A.id).select()],
      ["del kits", () => ownerB().from("kits").delete().eq("org_id", A.id).select()],
      ["del jobs", () => ownerB().from("bulk_jobs").delete().eq("org_id", A.id).select()],
      ["del org", () => ownerB().from("organisations").delete().eq("id", A.id).select()],
    ];
    for (const [what, run] of tries) {
      const r = await run();
      expect(r.data ?? [], what).toEqual([]);
    }
    const still = await withPg(async (c) => (await c.query("select name from public.organisations where id = $1", [A.id])).rows[0]);
    expect(still.name).toContain("RLS a");
  });

  it("inserts into org A are rejected", async () => {
    const tries: [string, () => PromiseLike<{ error: unknown }>][] = [
      ["employee", () => ownerB().from("employees").insert({ org_id: A.id, name: "x", email: `x-${runId}@x.example` })],
      ["job", () => ownerB().from("bulk_jobs").insert({ org_id: A.id })],
      ["kit", () => ownerB().from("kits").insert({ org_id: A.id, employee_id: A.colleagueId })],
      ["membership", () => ownerB().from("memberships").insert({ org_id: A.id, user_id: B.owner.id, role: "owner" })],
    ];
    for (const [what, run] of tries) expect((await run()).error, what).not.toBeNull();
  });

  it("a kit in org B can't reference org A's employee or job (composite FKs)", async () => {
    const r1 = await ownerB().from("kits").insert({ org_id: B.id, employee_id: A.colleagueId });
    expect(r1.error).not.toBeNull();
    const r2 = await ownerB().from("kits").update({ job_id: A.jobId }).eq("org_id", B.id).select();
    expect(r2.error).not.toBeNull();
  });

  it("org_id can't be moved to another organisation", async () => {
    const r = await B.owner.client.from("employees").update({ org_id: A.id }).eq("id", B.colleagueId).select();
    expect(r.error).not.toBeNull();
  });
});

describe("storage never crosses organisations", () => {
  const files = () => [
    ["brand-assets", `${A.id}/logo.svg`],
    ["photos", `${A.id}/${A.employeeId}/me.svg`],
    ["kits", A.kitPng],
  ] as const;

  it("org B's users can't download, list or overwrite org A's files", async () => {
    for (const u of [B.owner, B.admin, B.employee, outsider]) {
      for (const [bucket, path] of files()) {
        const d = await u.client.storage.from(bucket).download(path);
        expect(d.data, `${u.email} ${bucket}`).toBeNull();
        const s = await u.client.storage.from(bucket).createSignedUrl(path, 60);
        expect(s.data, `${u.email} sign ${bucket}`).toBeNull();
        const l = await u.client.storage.from(bucket).list(path.split("/").slice(0, -1).join("/"));
        expect(l.data ?? [], `${u.email} list ${bucket}`).toEqual([]);
        const up = await u.client.storage.from(bucket).upload(path, png(), { upsert: true });
        expect(up.error, `${u.email} upload ${bucket}`).not.toBeNull();
      }
    }
  });

  it("anon can't read any bucket", async () => {
    for (const [bucket, path] of files()) expect((await anon().storage.from(bucket).download(path)).data).toBeNull();
  });

  it("an admin can't plant files for another org's employee inside their own org folder", async () => {
    const r = await B.admin.client.storage.from("photos").upload(`${B.id}/${A.employeeId}/x.svg`, svg());
    expect(r.error).not.toBeNull();
  });
});

describe("roles inside one organisation", () => {
  it("employees see only themselves", async () => {
    const e = A.employee.client;
    expect((ok(await e.from("employees").select("id")) as { id: string }[]).map((r) => r.id)).toEqual([A.employeeId]);
    expect(ok(await e.from("bulk_jobs").select("id"))).toEqual([]);
    expect((ok(await e.from("memberships").select("user_id")) as { user_id: string }[]).map((r) => r.user_id)).toEqual([A.employee.id]);
    expect((ok(await e.from("kits").select("id")) as { id: string }[]).map((r) => r.id)).toEqual([A.kitId]);
  });

  it("employees can't read a colleague's photo or kit", async () => {
    const e = A.employee.client;
    expect((await e.storage.from("photos").download(`${A.id}/${A.colleagueId}/me.svg`)).data).toBeNull();
    expect((await e.storage.from("kits").download(A.colleagueKitPng)).data).toBeNull();
    expect((await e.storage.from("kits").download(A.kitPng)).data).not.toBeNull();
  });

  it("an employee's kit file is only downloadable while released", async () => {
    ok(await A.owner.client.from("kits").update({ status: "rejected" }).eq("id", A.kitId));
    expect((await A.employee.client.storage.from("kits").download(A.kitPng)).data).toBeNull();
    ok(await A.owner.client.from("kits").update({ status: "released" }).eq("id", A.kitId));
    expect((await A.employee.client.storage.from("kits").download(A.kitPng)).data).not.toBeNull();
  });

  it("no self-promotion: employees and admins can't raise roles", async () => {
    const asEmp = await A.employee.client.from("memberships").update({ role: "owner" }).eq("org_id", A.id).eq("user_id", A.employee.id).select();
    expect(asEmp.data ?? []).toEqual([]);
    expect((await A.employee.client.from("memberships").insert({ org_id: A.id, user_id: outsider.id, role: "employee" })).error).not.toBeNull();
    const selfUp = await A.admin.client.from("memberships").update({ role: "owner" }).eq("org_id", A.id).eq("user_id", A.admin.id).select();
    expect(selfUp.data ?? []).toEqual([]);
    expect((await A.admin.client.from("memberships").insert({ org_id: A.id, user_id: outsider.id, role: "admin" })).error).not.toBeNull();
    const demoteOwner = await A.admin.client.from("memberships").update({ role: "employee" }).eq("org_id", A.id).eq("user_id", A.owner.id).select();
    expect(demoteOwner.data ?? []).toEqual([]);
    const roles = await withPg(async (c) => (await c.query("select user_id, role from public.memberships where org_id = $1", [A.id])).rows);
    expect(roles.find((r) => r.user_id === A.owner.id)?.role).toBe("owner");
    expect(roles.find((r) => r.user_id === A.admin.id)?.role).toBe("admin");
    expect(roles.find((r) => r.user_id === outsider.id)).toBeUndefined();
  });

  it("employees can't edit the brand lock or their own profile fields", async () => {
    const e = A.employee.client;
    expect(ok(await e.from("brand_locks").update({ name: "mine" }).eq("org_id", A.id).select())).toEqual([]);
    expect((await e.from("employees").update({ job_title: "CEO" }).eq("id", A.employeeId)).error).not.toBeNull();
    expect((await e.from("employees").update({ email: "takeover@x.example" }).eq("id", A.employeeId)).error).not.toBeNull();
    // Photo is unlocked in this brand lock → allowed, inside their own folder only.
    ok(await e.from("employees").update({ photo_path: `${A.id}/${A.employeeId}/new.svg` }).eq("id", A.employeeId));
    expect((await e.from("employees").update({ photo_path: `${A.id}/${A.colleagueId}/me.svg` }).eq("id", A.employeeId)).error).not.toBeNull();
  });

  it("employees can only change unlocked kit fields, with approved values", async () => {
    const e = A.employee.client;
    const kit = () => e.from("kits");
    ok(await kit().update({ selected_variant: 2 }).eq("id", A.kitId));
    expect((await kit().update({ selected_variant: 3 }).eq("id", A.kitId)).error).not.toBeNull(); // only 3 variants
    ok(await kit().update({ overrides: { tagline: 1 } }).eq("id", A.kitId));
    expect((await kit().update({ overrides: { tagline: 7 } }).eq("id", A.kitId)).error).not.toBeNull(); // not approved
    expect((await kit().update({ overrides: { cta: "Hire me" } }).eq("id", A.kitId)).error).not.toBeNull(); // locked
    expect((await kit().update({ overrides: { preset: "midnight-glow" } }).eq("id", A.kitId)).error).not.toBeNull(); // locked
    expect((await kit().update({ variants: [] }).eq("id", A.kitId)).error).not.toBeNull(); // worker-owned
    expect((await kit().update({ status: "released", review_note: "self-approved" }).eq("id", A.kitId)).error).not.toBeNull();
  });

  it("admins can't forge worker output or release unrendered kits", async () => {
    expect((await A.admin.client.from("kits").update({ variants: [{ path: "x" }] }).eq("id", A.colleagueKitId)).error).not.toBeNull();
    ok(await A.admin.client.from("kits").update({ status: "queued" }).eq("id", A.colleagueKitId));
    expect((await A.admin.client.from("kits").update({ status: "released" }).eq("id", A.colleagueKitId)).error).not.toBeNull();
  });

  it("an unconfirmed account with an employee's email is NOT linked", async () => {
    const email = `unconfirmed-${runId}@rls.example`;
    ok(await A.admin.client.from("employees").insert({ org_id: A.id, name: "Pending", email }));
    const { data } = await service.auth.admin.createUser({ email, password: `pw-${runId}`, email_confirm: false });
    const linked = await withPg(async (c) => (await c.query("select user_id from public.employees where email = $1", [email])).rows[0]);
    expect(linked.user_id).toBeNull();
    const member = await withPg(async (c) => (await c.query("select 1 from public.memberships where user_id = $1", [data.user!.id])).rows);
    expect(member).toEqual([]);
  });
});

export type { SupabaseClient };
