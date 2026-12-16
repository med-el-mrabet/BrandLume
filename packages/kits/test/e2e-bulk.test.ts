/**
 * End to end: demo org with 20 fake employees (+1 deliberately broken row) → CSV bulk job →
 * BullMQ worker renders every kit with the art director → progress → failure + retry →
 * approval grid → magic link (real email via Mailpit) → employee picks a variant, downloads,
 * edits an unlocked field and gets a re-render.
 *
 * Needs: pnpm db:start, Redis (docker compose up -d redis). The web app is started on demand.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { REPO_ROOT } from "../src/supabase-status";
import { seedDemo, type DemoOrg } from "../src/seed-demo";
import { KitWorker, type KitVariant } from "../src/worker";
import { regenerateKits, retryFailed, reviewKits, sendMagicLinks, startBulkJob } from "../src/bulk";
import { closeQueue } from "../src/queue";
import { env, ok, runId, service, waitFor } from "./helpers";

const OUT = join(REPO_ROOT, "out/e2e-bulk");
const BROKEN_EMAIL = `broken.photo-${runId}@northwind-e2e.example`;

let demo: DemoOrg;
let worker: KitWorker;
let admin: SupabaseClient;
let jobId: string;

type Progress = { total: number; queued: number; rendering: number; failed: number; pending_approval: number; released: number; done: number };
const progress = async () => ok(await admin.from("bulk_job_progress").select("*").eq("job_id", jobId).single()) as Progress;

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  demo = await seedDemo(env, { suffix: `e2e-${runId}` });
  admin = demo.owner.client;
  worker = await new KitWorker({ env, concurrency: 2 }).start();
}, 300_000);

afterAll(async () => {
  await worker?.close();
  await closeQueue();
});

describe("bulk generation end to end", () => {
  it("queues one kit per CSV row and reports CSV problems", async () => {
    // Row 22 has a photo URL on a private address: the SSRF guard must reject it → kit fails.
    const csv = `${demo.csv}\nBroken Photo,${BROKEN_EMAIL},Analyst,Finance,http://127.0.0.1:9/me.png\nNo Email,,Analyst,Finance,\n`;
    const r = await startBulkJob(admin, env, demo.orgId, csv, "demo.csv");
    expect(r.errors).toEqual([{ line: 23, message: expect.stringContaining("invalid email") }]);
    expect(r.queued).toBe(21);
    jobId = r.jobId!;
    expect((await progress()).total).toBe(21);
  });

  it("renders every kit; progress converges; the broken row fails", async () => {
    const seen = new Set<string>();
    const final = await waitFor("all kits settled", async () => {
      const p = await progress();
      seen.add(`${p.done}/${p.total}`);
      return p.done + p.failed === p.total && p;
    }, 15 * 60_000, 2_000);
    console.log(`progress snapshots: ${[...seen].join(" → ")}`);
    expect(final).toMatchObject({ total: 21, pending_approval: 20, failed: 1, released: 0 });
    expect(seen.size).toBeGreaterThan(2); // progress was visible while rendering

    const failed = ok(await admin.from("kits").select("error, employees(email)").eq("org_id", demo.orgId).eq("status", "failed")) as unknown as
      { error: string; employees: { email: string } }[];
    expect(failed[0].employees.email).toBe(BROKEN_EMAIL);
    expect(failed[0].error).toMatch(/private address/);
  }, 16 * 60_000);

  it("retries failures after the admin fixes the row", async () => {
    ok(await admin.from("employees").update({ photo_url: null }).eq("org_id", demo.orgId).eq("email", BROKEN_EMAIL));
    expect(await retryFailed(admin, env, demo.orgId, jobId)).toBe(1);
    const p = await waitFor("retry", async () => {
      const p = await progress();
      return p.failed === 0 && p.done === p.total && p;
    }, 5 * 60_000);
    expect(p.pending_approval).toBe(21);
  }, 6 * 60_000);

  it("every kit has the 3 best variants, all passing the art director, on brand", async () => {
    const kits = ok(await admin.from("kits").select("id, variants, employees(name)").eq("org_id", demo.orgId)) as unknown as
      { id: string; variants: KitVariant[]; employees: { name: string } }[];
    expect(kits).toHaveLength(21);
    for (const k of kits) {
      expect(k.variants, k.employees.name).toHaveLength(3);
      expect(new Set(k.variants.map((v) => v.copy.tagline)).size).toBe(3); // distinct approved taglines
      for (const v of k.variants) {
        expect(v.criteria["safe-zone"]).toBe(100);
        expect(v.criteria["required-elements"]).toBe(100);
        expect(v.spec.brand?.required).toEqual(["logo"]);
        expect(v.spec.brand?.palette).toEqual({ base: "#0b6e4f", accent: "#f2c14e" });
      }
      expect(k.variants[0].score).toBeGreaterThanOrEqual(k.variants[2].score);
    }
    // Save a few renders for a visual check.
    for (const k of kits.slice(0, 3)) {
      for (const [i, v] of k.variants.entries()) {
        const blob = (await admin.storage.from("kits").download(v.path)).data!;
        writeFileSync(join(OUT, `${k.employees.name.replace(/\W+/g, "-")}-${i + 1}.png`), Buffer.from(await blob.arrayBuffer()));
      }
    }
  });

  it("employees see nothing until the admin approves; approval releases", async () => {
    const ids = (ok(await admin.from("kits").select("id").eq("org_id", demo.orgId)) as { id: string }[]).map((k) => k.id);
    expect(await reviewKits(admin, ids, "released")).toBe(21);
    expect((await progress()).released).toBe(21);
  });

  it("magic link → employee picks a variant, downloads it, edits an unlocked field, gets a re-render", async () => {
    const target = demo.employees[0];
    // Real email through the auth server, read back from Mailpit.
    const empRow = ok(await admin.from("employees").select("id").eq("email", target.email).single()) as { id: string };
    const sent = await sendMagicLinks(admin, env, demo.orgId, [empRow.id]);
    expect(sent).toEqual({ sent: 1, failed: [] });
    const mailpit = env.supabaseUrl.replace(/:\d+$/, ":54324");
    const html = await waitFor("magic-link email", async () => {
      const list = await (await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:${target.email}`)}`)).json() as { messages: { ID: string }[] };
      if (!list.messages?.length) return null;
      return ((await (await fetch(`${mailpit}/api/v1/message/${list.messages[0].ID}`)).json()) as { HTML: string }).HTML;
    }, 30_000);
    const link = new URL(html.match(/href="([^"]+auth\/confirm[^"]+)"/)![1].replace(/&amp;/g, "&"));
    expect(link.pathname).toBe("/auth/confirm");
    expect(link.searchParams.get("next")).toBe("/kit");

    // What /auth/confirm does: exchange the token hash for a session.
    const emp = createClient(env.supabaseUrl, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const v = await emp.auth.verifyOtp({ token_hash: link.searchParams.get("token_hash")!, type: "email" });
    expect(v.error).toBeNull();

    const mine = ok(await emp.from("kits").select("id, variants, employee_id")) as { id: string; variants: KitVariant[]; employee_id: string }[];
    expect(mine).toHaveLength(1); // only their own kit, nobody else's
    expect(mine[0].employee_id).toBe(empRow.id);
    const kit = mine[0];

    ok(await emp.from("kits").update({ selected_variant: 1 }).eq("id", kit.id));
    const file = (await emp.storage.from("kits").download(kit.variants[1].path)).data!;
    const bytes = Buffer.from(await file.arrayBuffer());
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([3168, 792]); // 2× LinkedIn banner
    writeFileSync(join(OUT, "employee-download.png"), bytes);

    // Locked field → refused by the database; unlocked tagline → accepted and re-rendered.
    expect((await emp.from("kits").update({ overrides: { cta: "Hire me" } }).eq("id", kit.id)).error).not.toBeNull();
    ok(await emp.from("kits").update({ overrides: { tagline: 2 } }).eq("id", kit.id));
    expect(await regenerateKits(emp, env, [kit.id])).toBe(1);
    const after = await waitFor("employee re-render", async () => {
      const k = ok(await admin.from("kits").select("status, variants").eq("id", kit.id).single()) as { status: string; variants: KitVariant[] };
      return k.status === "pending_approval" && k;
    }, 5 * 60_000);
    expect(after.variants.every((x) => x.copy.tagline === 2)).toBe(true);
    // Needs re-approval, so the new files aren't downloadable yet.
    expect((await emp.storage.from("kits").download(after.variants[0].path)).data).toBeNull();
    await reviewKits(admin, [kit.id], "released");
    expect((await emp.storage.from("kits").download(after.variants[0].path)).data).not.toBeNull();

    // And they can't see a colleague's kit files.
    const other = ok(await service.from("kits").select("variants").eq("org_id", demo.orgId).neq("id", kit.id).limit(1).single()) as { variants: KitVariant[] };
    expect((await emp.storage.from("kits").download(other.variants[0].path)).data).toBeNull();
  }, 8 * 60_000);
});
