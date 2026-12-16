import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatTagline, type KitVariant } from "@banner/kits";
import { themes } from "@banner/templates";
import { requireUser } from "@/lib/supabase/server";
import { BrandEditor } from "./BrandEditor";
import { BulkPanel, type JobRow } from "./BulkPanel";
import { ReviewGrid, type ReviewKit } from "./ReviewGrid";
import { AutoRefresh } from "./AutoRefresh";

export default async function AdminPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { db, user } = await requireUser(`/org/${orgId}`);

  const [org, brand, jobs, kits] = await Promise.all([
    db.from("organisations").select("id, name, require_approval").eq("id", orgId).maybeSingle(),
    db.from("brand_locks").select("*").eq("org_id", orgId).maybeSingle(),
    db.from("bulk_job_progress").select("*").eq("org_id", orgId).order("created_at", { ascending: false }).limit(10),
    db.from("kits").select("id, status, error, variants, selected_variant, employees(id, name, email, job_title)").eq("org_id", orgId),
  ]);
  if (!org.data || !brand.data) notFound();
  // UX only (RLS is the real gate): employees opening this URL go to their own kit.
  const me = await db.from("memberships").select("role").eq("org_id", orgId).eq("user_id", user.id).maybeSingle();
  if (me.data?.role === "employee") redirect("/kit");

  const kitRows = (kits.data ?? []) as unknown as {
    id: string; status: string; error: string | null; variants: KitVariant[]; selected_variant: number | null;
    employees: { id: string; name: string; email: string; job_title: string };
  }[];
  const paths = kitRows.flatMap((k) => k.variants.map((v) => v.path));
  const signed = paths.length ? (await db.storage.from("kits").createSignedUrls(paths, 3600)).data ?? [] : [];
  const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));
  const logoUrl = brand.data.logo_path ? (await db.storage.from("brand-assets").createSignedUrl(brand.data.logo_path, 3600)).data?.signedUrl ?? null : null;

  const reviewKits: ReviewKit[] = kitRows
    .map((k) => ({
      id: k.id, status: k.status, error: k.error, employee: k.employees,
      variants: k.variants.map((v) => ({ url: urlOf.get(v.path) ?? null, score: v.score })),
    }))
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name));
  const busy = (jobs.data ?? []).some((j: JobRow) => j.queued + j.rendering > 0);

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <AutoRefresh active={busy} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/org" className="text-sm text-white/50">← Organisations</Link>
          <h1 className="text-2xl font-semibold">{org.data.name}</h1>
        </div>
        <form action="/auth/signout" method="post"><button className="btn">Sign out</button></form>
      </header>

      <BrandEditor
        orgId={orgId}
        logoUrl={logoUrl}
        presets={Object.values(themes).map((t) => ({ id: t.id, name: t.name }))}
        initial={{
          name: brand.data.name,
          palette: brand.data.palette,
          fonts: brand.data.fonts,
          allowed_presets: brand.data.allowed_presets,
          taglines: brand.data.taglines.map(formatTagline),
          claims: brand.data.claims,
          chips: brand.data.chips,
          cta: brand.data.cta ?? "",
          required_elements: brand.data.required_elements,
          unlocked: brand.data.unlocked,
          require_approval: org.data.require_approval,
        }}
      />
      <BulkPanel orgId={orgId} jobs={(jobs.data ?? []) as JobRow[]} />
      <ReviewGrid orgId={orgId} kits={reviewKits} requireApproval={org.data.require_approval} />
    </main>
  );
}
