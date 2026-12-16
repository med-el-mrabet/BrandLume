"use server";
/**
 * Admin actions. All run with the caller's session (RLS + guard triggers enforce roles);
 * a non-admin calling them simply affects zero rows / gets a database error.
 */
import { revalidatePath } from "next/cache";
import { parseTagline, UNLOCKABLE } from "@banner/kits";
import { kitsEnv, regenerateKits, retryFailed, reviewKits, sendMagicLinks, startBulkJob } from "@banner/kits/server";
import { supabaseServer } from "@/lib/supabase/server";

export type ActionResult = { ok: boolean; message: string };
const done = (orgId: string, message: string): ActionResult => (revalidatePath(`/org/${orgId}`), { ok: true, message });
const fail = (e: unknown): ActionResult => ({ ok: false, message: e instanceof Error ? e.message : String(e) });

export type BrandForm = {
  name: string;
  palette: { base: string; accent: string } | null;
  fonts: { sans: "geist" | "inter"; serif: "instrument-serif" | "playfair" };
  allowed_presets: string[];
  taglines: string[]; // "*accent*" syntax
  claims: string[];
  chips: string[];
  cta: string;
  required_elements: "logo"[];
  unlocked: string[];
  require_approval: boolean;
};

export async function saveBrand(orgId: string, f: BrandForm): Promise<ActionResult> {
  try {
    const taglines = f.taglines.map((t) => t.trim()).filter(Boolean).map((t, i) => {
      try {
        return parseTagline(t);
      } catch {
        throw new Error(`Tagline ${i + 1}: mark exactly one word as *accent*`);
      }
    });
    const db = await supabaseServer();
    const { data, error } = await db.from("brand_locks").update({
      name: f.name.trim().slice(0, 60),
      palette: f.palette,
      fonts: f.fonts,
      allowed_presets: f.allowed_presets,
      taglines,
      claims: f.claims.map((c) => c.trim()).filter(Boolean),
      chips: f.chips.map((c) => c.trim()).filter(Boolean).slice(0, 4),
      cta: f.cta.trim() || null,
      required_elements: f.required_elements,
      unlocked: f.unlocked.filter((u) => (UNLOCKABLE as readonly string[]).includes(u)),
    }).eq("org_id", orgId).select("org_id");
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error("Only admins can change the brand lock.");
    const org = await db.from("organisations").update({ require_approval: f.require_approval }).eq("id", orgId);
    if (org.error) throw new Error(org.error.message);
    return done(orgId, "Brand lock saved.");
  } catch (e) {
    return fail(e);
  }
}

export async function uploadLogo(orgId: string, form: FormData): Promise<ActionResult> {
  try {
    const file = form.get("logo");
    if (!(file instanceof File) || !file.size) throw new Error("Choose a logo file.");
    const ext = { "image/svg+xml": "svg", "image/png": "png", "image/webp": "webp", "image/jpeg": "jpg" }[file.type];
    if (!ext) throw new Error("Logo must be SVG, PNG, WebP or JPEG.");
    const db = await supabaseServer();
    const path = `${orgId}/logo-${Date.now()}.${ext}`;
    const up = await db.storage.from("brand-assets").upload(path, file, { contentType: file.type });
    if (up.error) throw new Error(up.error.message);
    const { error } = await db.from("brand_locks").update({ logo_path: path }).eq("org_id", orgId);
    if (error) throw new Error(error.message);
    return done(orgId, "Logo uploaded.");
  } catch (e) {
    return fail(e);
  }
}

export async function uploadCsv(orgId: string, form: FormData): Promise<ActionResult> {
  try {
    const file = form.get("csv");
    if (!(file instanceof File) || !file.size) throw new Error("Choose a CSV file.");
    if (file.size > 2_000_000) throw new Error("CSV is larger than 2 MB.");
    const db = await supabaseServer();
    const r = await startBulkJob(db, kitsEnv(), orgId, await file.text(), file.name);
    const problems = r.errors.slice(0, 5).map((e) => `line ${e.line}: ${e.message}`).join("; ");
    if (!r.jobId) throw new Error(`Nothing to generate. ${problems}`);
    return done(orgId, `Generating ${r.queued} kits.${r.errors.length ? ` Skipped ${r.errors.length} row(s): ${problems}` : ""}`);
  } catch (e) {
    return fail(e);
  }
}

export async function retry(orgId: string, jobId?: string): Promise<ActionResult> {
  try {
    const n = await retryFailed(await supabaseServer(), kitsEnv(), orgId, jobId);
    return done(orgId, `Retrying ${n} kit(s).`);
  } catch (e) {
    return fail(e);
  }
}

export async function regenerate(orgId: string, kitIds: string[]): Promise<ActionResult> {
  try {
    const n = await regenerateKits(await supabaseServer(), kitsEnv(), kitIds);
    return done(orgId, `Regenerating ${n} kit(s).`);
  } catch (e) {
    return fail(e);
  }
}

export async function review(orgId: string, kitIds: string[], decision: "released" | "rejected"): Promise<ActionResult> {
  try {
    const n = await reviewKits(await supabaseServer(), kitIds, decision);
    return done(orgId, `${decision === "released" ? "Released" : "Rejected"} ${n} kit(s).`);
  } catch (e) {
    return fail(e);
  }
}

export async function sendLinks(orgId: string, employeeIds?: string[]): Promise<ActionResult> {
  try {
    const r = await sendMagicLinks(await supabaseServer(), kitsEnv(), orgId, employeeIds);
    return done(orgId, `Sent ${r.sent} magic link(s).${r.failed.length ? ` ${r.failed.length} failed: ${r.failed[0].error}` : ""}`);
  } catch (e) {
    return fail(e);
  }
}
