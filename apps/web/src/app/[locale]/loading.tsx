import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";

/** Splash while a route loads: the mark alone, breathing softly (static with reduced motion). */
export default async function Loading() {
  const t = await getTranslations("splash");
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-bg" data-testid="splash">
      <Logo variant="mark" height={34} decorative className="motion-safe:animate-[splash_1.6s_ease-in-out_infinite]" />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
