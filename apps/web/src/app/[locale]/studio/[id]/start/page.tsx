import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getProject } from "@/server/projects";
import { QuickStart } from "@/components/studio/quickstart";

export const dynamic = "force-dynamic";

export default async function StartPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const project = await getProject(id);
  if (!project) notFound();
  return <QuickStart project={project} />;
}
