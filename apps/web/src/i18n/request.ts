import { getRequestConfig } from "next-intl/server";
import { isLocale, routing } from "./routing";

type Messages = { [k: string]: string | Messages };

/** Deep merge: `over` wins, missing keys fall back to English (Arabic UI is partial for now). */
function merge(base: Messages, over: Messages): Messages {
  const out: Messages = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const b = base[k];
    out[k] = typeof v === "object" && typeof b === "object" ? merge(b, v) : v;
  }
  return out;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : routing.defaultLocale;
  const en = (await import("../../messages/en.json")).default as Messages;
  const messages = locale === "en" ? en : merge(en, (await import(`../../messages/${locale}.json`)).default);
  return { locale, messages };
});
