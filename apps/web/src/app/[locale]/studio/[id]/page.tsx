import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { ownedProject } from "@/server/http";
import { Studio } from "@/components/studio/editor/studio";

export const dynamic = "force-dynamic";

export default async function StudioPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const project = await ownedProject(id);
  if (!project) notFound();
  // No design chosen yet → the quick start picks one.
  if (!project.doc || !project.about) redirect({ href: `/studio/${id}/start`, locale });
  return <Studio project={project} />;
}
