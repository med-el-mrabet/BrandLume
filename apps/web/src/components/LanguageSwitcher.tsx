"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { LANG_META, LANGS } from "@banner/templates";
import { Link, usePathname } from "@/i18n/navigation";

/** Switches the interface language, keeping the current page and query. */
export function LanguageSwitcher() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const query = Object.fromEntries(useSearchParams());
  return (
    <nav aria-label={t("uiLanguage")} className="flex gap-1 rounded-full border border-white/15 p-1">
      {LANGS.map((l) => (
        <Link key={l} href={{ pathname, query }} locale={l} lang={l} hrefLang={l}
          aria-current={l === locale ? "true" : undefined}
          className={`grid h-8 place-items-center rounded-full px-3 text-sm transition ${l === locale ? "bg-white text-black" : "text-white/70 hover:text-white"}`}>
          {LANG_META[l].nativeLabel}
        </Link>
      ))}
    </nav>
  );
}
