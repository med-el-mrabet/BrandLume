import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { i18nTestSpecs, LANG_META, LANGS, themes, type Lang } from "@banner/templates";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";

export default async function Home({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  // Banner language is independent from the UI language; it defaults to it.
  const lang: Lang = isLocale(sp.lang) ? sp.lang : isLocale(locale) ? locale : "en";
  const t = await getTranslations("gallery");
  const tl = await getTranslations("langs");
  const tf = await getTranslations("fixtures");
  const seg = (active: boolean) =>
    `grid h-8 place-items-center rounded-full px-3 text-sm transition ${active ? "bg-white text-black" : "text-white/70 hover:text-white"}`;

  return (
    <main className="mx-auto max-w-[1680px] px-6 py-12">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="me-auto text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <Suspense><LanguageSwitcher /></Suspense>
      </div>
      <p className="mt-2 text-white/60">
        {t("intro")}{" "}
        <Link href={{ pathname: "/preview", query: { lang } }} className="text-white underline underline-offset-4">
          {t("previewLink")} <span className="inline-block rtl:-scale-x-100">→</span>
        </Link>
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className="text-sm text-white/60">{t("bannerLanguage")}</span>
        <div className="flex gap-1 rounded-full border border-white/15 p-1">
          {LANGS.map((l) => (
            <Link key={l} href={{ pathname: "/qa", query: { lang: l } }} className={seg(l === lang)}>{tl(l)}</Link>
          ))}
        </div>
        {LANG_META[lang].dir === "rtl" && <span className="text-sm text-white/50">{t("rtlNote")}</span>}
      </div>
      {Object.values(themes).map((th) => (
        <section key={th.id} className="mt-10">
          {/* Style names and sectors are product data (theme tokens), shown as authored. */}
          <h2 className="text-lg font-medium"><bdi>{th.name}</bdi> <span className="text-white/40">— <bdi>{th.goodFor.join(", ")}</bdi></span></h2>
          <div className="mt-4 flex flex-col gap-6">
            {Object.keys(i18nTestSpecs[lang]).map((s) => (
              <figure key={s} className="m-0">
                <figcaption className="mb-2 text-sm text-white/50">{tf.has(s) ? tf(s) : s}</figcaption>
                <iframe src={`/render/${th.id}?sample=${s}&lang=${lang}`} width={1584} height={396} title={`${th.name} — ${s}`}
                  className="max-w-full rounded-lg border border-white/10" style={{ aspectRatio: "1584/396", height: "auto" }} />
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
