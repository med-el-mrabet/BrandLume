import { defineRouting } from "next-intl/routing";
import { LANG_META, LANGS, type Lang } from "@banner/templates";

/** App UI languages = banner languages. `/fr/...`, `/ar/...`; English has no prefix. */
export const routing = defineRouting({
  locales: [...LANGS],
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export const isLocale = (l: string | undefined): l is Lang => !!l && (LANGS as readonly string[]).includes(l);
export const localeDir = (l: Lang) => LANG_META[l].dir;

/** Languages offered by the interface toggle (AR/RTL routes exist; full Arabic UI comes later). */
export const UI_LOCALES = ["en", "fr"] as const satisfies readonly Lang[];
