import { getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { Callout } from "@/components/ui/surfaces";

/** Privacy / Terms: plain-language sections from messages ("legal.<doc>.sections"). Drafts pending legal review. */
export async function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const t = await getTranslations("legal");
  const sections = Object.values(t.raw(`${doc}.sections`) as Record<string, { h: string; p: string }>);
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">{t("updated")}</p>
        <h1 className="mt-3 text-title font-semibold tracking-[-0.035em]">{t(`${doc}.title`)}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">{t(`${doc}.lede`)}</p>
        <Callout tone="info" className="mt-8">{t("draft")}</Callout>
        <div className="mt-12 flex flex-col gap-10">
          {sections.map((s, i) => (
            <section key={i}>
              <h2 className="text-lg font-semibold tracking-tight">{s.h}</h2>
              {s.p.split("\n").map((p, j) => <p key={j} className="mt-3 leading-relaxed text-muted">{p}</p>)}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
