import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getViewer } from "@/server/auth";
import { AuthPage } from "@/components/auth/auth-page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "auth" });
  return { title: t("signupMetaTitle") };
}

/** Only same-site paths are allowed as a return target (no open redirect). */
const safeNext = (n?: string) => (n && /^\/(?![\/\\])/.test(n) && !/[\u0000-\u001f]/.test(n) ? n : "/studio");

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const next = safeNext((await searchParams).next);
  if ((await getViewer()).user) redirect({ href: next, locale });
  return <AuthPage mode="signup" next={next} />;
}
