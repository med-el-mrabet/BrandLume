import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ownedProject } from "@/server/http";
import { Delivery } from "@/components/studio/delivery";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "deliver" });
  return { title: t("metaTitle") };
}

/** Delivery: full-resolution QA + the kit export (files, ZIP, upload guide). */
export default async function DeliverPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const project = await ownedProject(id);
  if (!project) notFound();
  return <Delivery projectId={id} projectName={project.name} hasDesign={!!project.doc} />;
}
