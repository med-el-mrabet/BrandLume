import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { SiteHeader } from "@/components/site/header";
import { DesignSystem } from "./DesignSystem";

export const metadata: Metadata = { title: "Design system" };

export default async function DesignPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6">
        <header className="mb-14 max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Internal</p>
          <h1 className="mt-3 text-title font-semibold tracking-[-0.035em]">Design <em className="accent-serif">system</em></h1>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            Calm, precise, neutral — so the banners are the hero. Tokens live in <code className="font-mono text-sm">globals.css</code>,
            components in <code className="font-mono text-sm">components/ui</code>.
          </p>
        </header>
        <DesignSystem />
      </main>
    </>
  );
}
