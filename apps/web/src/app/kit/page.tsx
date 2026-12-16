import { formatTagline, type KitVariant } from "@banner/kits";
import { requireUser } from "@/lib/supabase/server";
import { AutoRefresh } from "../org/[orgId]/AutoRefresh";
import { KitView, type KitData } from "./KitView";

export default async function KitPage() {
  const { db, user } = await requireUser("/kit");
  // RLS: an employee sees only their own employee row(s) and released kits.
  const { data: emps } = await db.from("employees").select("id, org_id, name, job_title, photo_path, organisations(name)").eq("user_id", user.id);
  const kits: KitData[] = [];
  for (const e of (emps ?? []) as unknown as { id: string; org_id: string; name: string; job_title: string; photo_path: string | null; organisations: { name: string } }[]) {
    const [{ data: kit }, { data: brand }] = await Promise.all([
      db.from("kits").select("id, status, variants, selected_variant, overrides").eq("employee_id", e.id).maybeSingle(),
      db.from("brand_locks").select("unlocked, allowed_presets, taglines, claims, chips, cta").eq("org_id", e.org_id).single(),
    ]);
    if (!kit || !brand) continue;
    const variants = kit.variants as KitVariant[];
    const signed = kit.status === "released" && variants.length
      ? (await db.storage.from("kits").createSignedUrls(variants.map((v) => v.path), 3600, { download: true })).data ?? []
      : [];
    const previews = kit.status === "released" && variants.length
      ? (await db.storage.from("kits").createSignedUrls(variants.map((v) => v.path), 3600)).data ?? []
      : [];
    const photo = e.photo_path ? (await db.storage.from("photos").createSignedUrl(e.photo_path, 3600)).data?.signedUrl ?? null : null;
    kits.push({
      kitId: kit.id, employeeId: e.id, orgId: e.org_id, orgName: e.organisations.name, name: e.name,
      status: kit.status, selected: kit.selected_variant ?? 0, overrides: kit.overrides, photo,
      variants: variants.map((v, i) => ({ preview: previews[i]?.signedUrl ?? null, download: signed[i]?.signedUrl ?? null, tagline: v.copy.tagline })),
      brand: { ...brand, taglines: (brand.taglines as { t: string; accent?: boolean }[][]).map(formatTagline) },
    });
  }
  const busy = kits.some((k) => k.status === "queued" || k.status === "rendering");
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <AutoRefresh active={busy} />
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your LinkedIn kit</h1>
        <form action="/auth/signout" method="post"><button className="btn">Sign out</button></form>
      </header>
      {kits.map((k) => <KitView key={k.kitId} kit={k} />)}
      {!kits.length && <p className="text-white/60">Your kit isn&apos;t ready yet. You&apos;ll get an email when it is.</p>}
    </main>
  );
}
