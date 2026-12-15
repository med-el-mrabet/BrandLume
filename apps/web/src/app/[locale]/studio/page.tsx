import { getTranslations, setRequestLocale } from "next-intl/server";
import { listProjects } from "@/server/projects";
import { MyDesigns } from "@/components/studio/my-designs";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "designs" });
  return { title: t("title") };
}

export default async function DesignsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <MyDesigns initial={await listProjects()} serverNow={Date.now()} />;
}
