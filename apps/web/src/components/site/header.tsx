"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { StartButton } from "./start-button";
import { Logo } from "@/components/brand/logo";
import { LocaleToggle, ThemeToggle } from "./toggles";
import { AccountControl } from "./account";
import { PILL } from "@/components/landing/pills";

const SECTIONS = ["styles", "how", "teams", "faq"] as const;

/**
 * Marketing header: transparent over the hero, hairline + blur once the page scrolls.
 * `night` = the landing's look: taller bar and pill CTAs (colours from the landing tokens, so they
 * follow the light/dark switch).
 */
export function SiteHeader({ night = false }: { night?: boolean }) {
  const t = useTranslations("nav");
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <>
      <a href="#main" className="sr-only z-[60] rounded-lg bg-accent px-3 py-2 text-sm text-on-accent focus:not-sr-only focus:fixed focus:start-4 focus:top-3">
        {t("skip")}
      </a>
      <header className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color] duration-200",
        scrolled ? "border-line bg-bg/75 backdrop-blur-xl" : "border-transparent",
      )}>
        <div className={cn("mx-auto flex items-center gap-8 px-4 sm:px-6", night ? "h-[72px] max-w-[1120px]" : "h-16 max-w-6xl")}>
          <Logo href="/" linkLabel={t("home")} height={night ? 20 : 18} />
          <nav aria-label={t("primary")} className="hidden items-center gap-1 lg:flex">
            {SECTIONS.map((s) => (
              <Link key={s} href={{ pathname: "/", hash: s }} className={cn("whitespace-nowrap rounded-md px-3 py-1.5 transition-colors hover:text-fg", night ? "text-[13.5px] text-fg/80" : "text-[13px] text-muted")}>
                {t(s)}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            <LocaleToggle className="hidden sm:inline-flex" />
            <ThemeToggle />
            <AccountControl className={cn("hidden sm:inline-flex", night && "text-fg")} />
            {night && (
              <StartButton demo size="sm" arrow={false} variant="secondary" className="hidden md:block" buttonClassName={cn(PILL.primary, "h-9 px-4")}>{t("sample")}</StartButton>
            )}
            <StartButton size="sm" arrow={!night} className="hidden sm:block" buttonClassName={night ? cn(PILL.quiet, "h-9 px-4") : undefined}>{t("start")}</StartButton>
            <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t("menu")} className="lg:hidden"><Menu /></Button>
              </DialogTrigger>
              <DialogContent variant="sheet" title={t("menu")}>
                <Logo height={18} className="mb-5" />
                <nav aria-label={t("primary")} className="flex flex-col">
                  {SECTIONS.map((s) => (
                    <Link key={s} href={{ pathname: "/", hash: s }} className="border-b border-line py-3.5 text-[15px] text-fg" onClick={() => setMenuOpen(false)}>
                      {t(s)}
                    </Link>
                  ))}
                </nav>
                <div className="mt-6 flex items-center justify-between">
                  <LocaleToggle />
                  <AccountControl />
                </div>
                <StartButton size="lg" className="mt-6">{t("start")}</StartButton>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>
    </>
  );
}
