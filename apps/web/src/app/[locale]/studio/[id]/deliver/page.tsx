import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, PackageCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getProject } from "@/server/projects";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surfaces";
import { StudioTopBar } from "@/components/studio/topbar";

export const dynamic = "force-dynamic";

/** Delivery (Step 4: full-resolution QA + kit export). Entry point only until Step 4 is built. */
export default async function DeliverPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const project = await getProject(id);
  if (!project) notFound();
  const t = await getTranslations("deliver");
  return (
    <div className="min-h-dvh bg-bg">
      <StudioTopBar projectName={project.name} right={
        <Button asChild size="sm" variant="secondary"><Link href={`/studio/${id}`}><ArrowLeft className="rtl:-scale-x-100" />{t("back")}</Link></Button>
      } />
      <main id="main" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState icon={<PackageCheck />} title={t("soonTitle")} description={t("soonBody")}
          action={<Button asChild variant="primary"><Link href={`/studio/${id}`}><ArrowLeft className="rtl:-scale-x-100" />{t("back")}</Link></Button>} />
      </main>
    </div>
  );
}
