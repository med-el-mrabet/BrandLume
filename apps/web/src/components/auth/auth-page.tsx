import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { sampleImage } from "@banner/templates";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Wordmark } from "@/components/site/brand";
import { AuthForm } from "./auth-form";

/** Split layout: form on the start side, a real banner + what you get on the end side. */
export async function AuthPage({ mode, next }: { mode: "signin" | "signup"; next: string }) {
  const t = await getTranslations("auth");
  const lang = await getLocale();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <main id="main" className="flex flex-col px-6 py-8 sm:px-10">
        <Link href="/" aria-label={t("home")} className="self-start rounded-md"><Wordmark /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-title font-semibold tracking-[-0.035em]">
            {t.rich(mode === "signup" ? "signupTitle" : "signinTitle", { em: (c) => <em className="accent-serif">{c}</em> })}
          </h1>
          <p className="mt-3 text-muted">{t(mode === "signup" ? "signupLede" : "signinLede")}</p>
          <div className="mt-8"><AuthForm mode={mode} next={next} /></div>
        </div>
        {/* Below lg the showcase column is hidden: a single real banner keeps the page from feeling empty. */}
        <div aria-hidden className="mx-auto mb-10 hidden w-full max-w-xl md:block lg:hidden">
          <div className="overflow-hidden rounded-xl border border-line shadow-pop">
            <Image src={sampleImage("midnight-glow", lang)} alt="" width={1584} height={396} sizes="576px" className="aspect-[4/1] w-full object-cover" />
          </div>
        </div>
        <p className="text-xs text-subtle">{t("legal")}</p>
      </main>
      <aside aria-hidden className="relative hidden overflow-hidden border-s border-line bg-panel lg:flex lg:flex-col lg:justify-center lg:px-14">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_20%,var(--glow),transparent_70%)]" />
        <div className="relative">
          <div className="overflow-hidden rounded-xl border border-line shadow-pop">
            <Image src={sampleImage("midnight-glow", lang)} alt="" width={1584} height={396} sizes="50vw" className="aspect-[4/1] w-full object-cover" priority />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Image src={sampleImage("gold-prestige", lang)} alt="" width={1584} height={396} sizes="25vw" className="aspect-[4/1] w-full rounded-lg border border-line object-cover" />
            <Image src={sampleImage("editorial-blush", lang)} alt="" width={1584} height={396} sizes="25vw" className="aspect-[4/1] w-full rounded-lg border border-line object-cover" />
          </div>
          <ul className="mt-10 flex flex-col gap-3 text-[15px]">
            {(["one", "two", "three"] as const).map((k) => (
              <li key={k} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><Check className="size-3" strokeWidth={2.5} /></span>
                {t(`perks.${k}`)}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
