"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Menu } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { Wordmark } from "./brand";
import { LocaleToggle, ThemeToggle } from "./toggles";

const SECTIONS = ["styles", "how", "teams", "faq"] as const;

/** Marketing header: transparent over the hero, hairline + blur once the page scrolls. */
export function SiteHeader() {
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
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6">
          <Link href="/" aria-label={t("home")} className="rounded-md"><Wordmark /></Link>
          <nav aria-label={t("primary")} className="hidden items-center gap-1 md:flex">
            {SECTIONS.map((s) => (
              <Link key={s} href={{ pathname: "/", hash: s }} className="rounded-md px-3 py-1.5 text-[13px] text-muted transition-colors hover:text-fg">
                {t(s)}
              </Link>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            <LocaleToggle className="hidden sm:inline-flex" />
            <ThemeToggle />
            <Button asChild variant="primary" size="sm" className="hidden sm:inline-flex">
              <Link href="/start">{t("start")}<ArrowRight className="rtl:-scale-x-100" /></Link>
            </Button>
            <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t("menu")} className="md:hidden"><Menu /></Button>
              </DialogTrigger>
              <DialogContent variant="sheet" title={t("menu")}>
                <nav aria-label={t("primary")} className="flex flex-col">
                  {SECTIONS.map((s) => (
                    <Link key={s} href={{ pathname: "/", hash: s }} className="border-b border-line py-3.5 text-[15px] text-fg" onClick={() => setMenuOpen(false)}>
                      {t(s)}
                    </Link>
                  ))}
                </nav>
                <div className="mt-6 flex items-center justify-between">
                  <LocaleToggle />
                </div>
                <Button asChild variant="primary" size="lg" className="mt-6 w-full">
                  <Link href="/start">{t("start")}<ArrowRight className="rtl:-scale-x-100" /></Link>
                </Button>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>
    </>
  );
}
