/**
 * Render worker: one BullMQ job = one employee kit.
 *   claim (queued → rendering) → resolve logo/photo → render candidates → art director →
 *   keep the 3 best → upload PNGs → pending_approval (or released when approval is off).
 * Runs with the service role (trusted; bypasses RLS). Every query is still scoped by the kit's
 * org_id, and the composite FKs guarantee employee/job belong to that org.
 */
import { UnrecoverableError, Worker, type Job } from "bullmq";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Renderer } from "@banner/renderer";
import { BannerSpec } from "@banner/templates";
import { readFileSync } from "node:fs";
import { AssetServer, fetchExternalImage } from "./assets";
import { BrandLockRow, Overrides } from "./brand";
import { buildCandidates, pickBest } from "./variants";
import { KIT_QUEUE, redisConnection, type KitJobData } from "./queue";
import type { KitsEnv } from "./env";

export type KitVariant = {
  /** Storage path in bucket `kits`. */
  path: string;
  hash: string;
  score: number;
  copy: { preset: string; tagline: number | null; claim: number | null; cta: boolean };
  /** Art-director scorecard (criterion id → score). */
  criteria: Record<string, number>;
  /** The rendered spec, minus asset URLs (they are worker-local). */
  spec: Omit<BannerSpec, "photo"> & { photo?: "photo" };
};

export type WorkerDeps = {
  env: KitsEnv;
  renderer?: Renderer;
  /** Max kits processed in parallel (renders are serialised on one page anyway). */
  concurrency?: number;
};

export function serviceClient(env: KitsEnv): SupabaseClient {
  return createClient(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export class KitWorker {
  readonly db: SupabaseClient;
  readonly renderer: Renderer;
  private ownsRenderer: boolean;
  private assets = new AssetServer();
  private worker: Worker<KitJobData> | null = null;

  constructor(private deps: WorkerDeps) {
    this.db = serviceClient(deps.env);
    this.ownsRenderer = !deps.renderer;
    this.renderer = deps.renderer ?? new Renderer();
  }

  async start() {
    await this.assets.start();
    this.worker = new Worker<KitJobData>(KIT_QUEUE, (job) => this.handle(job), {
      connection: redisConnection(this.deps.env.redisUrl),
      concurrency: this.deps.concurrency ?? 2,
    });
    this.worker.on("error", (e) => console.error("[worker]", e));
    await this.worker.waitUntilReady();
    return this;
  }

  async close() {
    await this.worker?.close();
    await this.assets.close();
    if (this.ownsRenderer) await this.renderer.close();
  }

  private async handle(job: Job<KitJobData>) {
    const { kitId } = job.data;
    // Atomic claim: only a queued kit can start rendering (dedupes double enqueues).
    const { data: claimed, error } = await this.db
      .from("kits").update({ status: "rendering" }).eq("id", kitId).eq("status", "queued").select("id, attempts");
    if (error) throw new Error(`claim failed: ${error.message}`);
    if (!claimed?.length) return { skipped: true };
    await this.db.from("kits").update({ attempts: claimed[0].attempts + 1 }).eq("id", kitId);

    try {
      return await this.renderKit(kitId);
    } catch (err) {
      const final = err instanceof UnrecoverableError || job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      const message = err instanceof Error ? err.message : String(err);
      await this.db.from("kits")
        .update({ status: final ? "failed" : "queued", error: message.slice(0, 1000) })
        .eq("id", kitId).eq("status", "rendering");
      throw err;
    }
  }

  async renderKit(kitId: string) {
    const db = this.db;
    const { data: kit, error } = await db
      .from("kits")
      .select("id, org_id, employee_id, overrides, employees(id, name, email, job_title, department, photo_url, photo_path), organisations(require_approval)")
      .eq("id", kitId)
      .single();
    if (error || !kit) throw new UnrecoverableError(`kit ${kitId} not found`);
    const emp = kit.employees as unknown as {
      id: string; name: string; job_title: string; department: string; photo_url: string | null; photo_path: string | null;
    };
    const org = kit.organisations as unknown as { require_approval: boolean };

    const { data: lockRow, error: lockErr } = await db.from("brand_locks").select("*").eq("org_id", kit.org_id).single();
    if (lockErr || !lockRow) throw new UnrecoverableError("brand lock missing");
    const lock = BrandLockRow.parse(lockRow);
    if (lock.required_elements.includes("logo") && !lock.logo_path) {
      throw new UnrecoverableError("The brand lock requires the company logo, but no logo has been uploaded.");
    }
    const overrides = Overrides.parse(kit.overrides ?? {});

    const logoUrl = lock.logo_path ? await this.storageAsset("brand-assets", lock.logo_path) : undefined;
    let photoUrl: string | undefined;
    try {
      if (emp.photo_path) photoUrl = await this.storageAsset("photos", emp.photo_path);
      else if (emp.photo_url) {
        const img = await fetchExternalImage(emp.photo_url);
        photoUrl = this.assets.register(img.body, img.type);
      }
    } catch (e) {
      throw new UnrecoverableError(`Photo could not be loaded: ${e instanceof Error ? e.message : e}`);
    }

    const candidates = buildCandidates(emp, lock, { overrides, photoUrl, logoUrl });
    const rendered = [];
    for (const c of candidates) {
      const r = await this.renderer.render(c.spec);
      rendered.push({ ...c, ...r, pass: r.review.pass, score: r.review.score });
    }
    const best = pickBest(rendered);
    if (!best.length) {
      const fails = new Set(rendered.flatMap((r) => r.review.criteria.filter((c) => !c.pass).map((c) => `${c.label}: ${c.summary}`)));
      throw new UnrecoverableError(`No variant passed the art director. ${[...fails].join(" | ")}`);
    }

    const folder = `${kit.org_id}/${emp.id}/${kit.id}`;
    const variants: KitVariant[] = [];
    for (const [i, b] of best.entries()) {
      const path = `${folder}/${i + 1}-${b.hash.slice(0, 16)}.png`;
      const up = await db.storage.from("kits").upload(path, readFileSync(b.path), { contentType: "image/png", upsert: true });
      if (up.error) throw new Error(`upload failed: ${up.error.message}`);
      const spec = BannerSpec.parse(b.spec);
      variants.push({
        path,
        hash: b.hash,
        score: b.score,
        copy: b.copy,
        criteria: Object.fromEntries(b.review.criteria.map((c) => [c.id, c.score])),
        spec: { ...spec, photo: spec.photo ? "photo" : undefined, brand: spec.brand && { ...spec.brand, logo: undefined } },
      });
    }
    // Remove PNGs from earlier renders of this kit.
    const { data: old } = await db.storage.from("kits").list(folder);
    const keep = new Set(variants.map((v) => v.path));
    const stale = (old ?? []).map((o) => `${folder}/${o.name}`).filter((p) => !keep.has(p));
    if (stale.length) await db.storage.from("kits").remove(stale);

    const release = !org.require_approval;
    const { error: upErr } = await db.from("kits").update({
      variants,
      status: release ? "released" : "pending_approval",
      selected_variant: 0,
      error: null,
      ...(release ? { released_at: new Date().toISOString() } : {}),
    }).eq("id", kit.id).eq("status", "rendering");
    if (upErr) throw new Error(`saving kit failed: ${upErr.message}`);
    return { variants: variants.length };
  }

  private async storageAsset(bucket: string, path: string) {
    const { data, error } = await this.db.storage.from(bucket).download(path);
    if (error || !data) throw new Error(`${bucket}/${path} could not be downloaded`);
    return this.assets.register(Buffer.from(await data.arrayBuffer()), data.type || guessType(path));
  }
}

function guessType(path: string) {
  const ext = path.split(".").pop()?.toLowerCase();
  return ext === "svg" ? "image/svg+xml" : ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
}
