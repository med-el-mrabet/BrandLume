import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Wordmark } from "./brand";

export async function SiteFooter() {
  const t = await getTranslations("landing.footer");
  const n = await getTranslations("nav");
  const col = "flex flex-col gap-2.5 text-sm";
  const a = "text-muted transition-colors hover:text-fg w-fit";
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-xs text-sm text-muted">{t("tagline")}</p>
        </div>
        <div className={col}>
          <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-subtle">{t("product")}</p>
          <Link href={{ pathname: "/", hash: "styles" }} className={a}>{n("styles")}</Link>
          <Link href={{ pathname: "/", hash: "how" }} className={a}>{n("how")}</Link>
          <Link href={{ pathname: "/", hash: "teams" }} className={a}>{n("teams")}</Link>
          <Link href={{ pathname: "/", hash: "faq" }} className={a}>{n("faq")}</Link>
        </div>
        <div className={col}>
          <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-subtle">{t("resources")}</p>
          <Link href="/preview" className={a}>{t("preview")}</Link>
          <Link href="/design" className={a}>{t("designSystem")}</Link>
          <Link href="/signin" className={a}>{n("signin")}</Link>
        </div>
        <div className={col}>
          <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-subtle">{t("legal")}</p>
          <Link href="/privacy" className={a}>{t("privacy")}</Link>
          <Link href="/terms" className={a}>{t("terms")}</Link>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-subtle sm:flex-row sm:justify-between sm:px-6">
          <p>{t("disclaimer")}</p>
          <p>{t("rights", { year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  );
}
