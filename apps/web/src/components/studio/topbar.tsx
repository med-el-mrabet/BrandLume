"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { LayoutGrid } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "@/components/site/brand";
import { ThemeToggle } from "@/components/site/toggles";
import { Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/** App bar shared by the quick start and the Studio: logo · project · centre slot · actions. */
export function StudioTopBar({ projectName, nameSlot, center, right, className, hideDesigns }: {
  hideDesigns?: boolean; projectName?: string; nameSlot?: React.ReactNode; center?: React.ReactNode; right?: React.ReactNode; className?: string;
}) {
  const t = useTranslations("studio.bar");
  return (
    <header className={cn("sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg/85 px-3 backdrop-blur-md sm:px-4", className)}>
      <a href="#main" className="sr-only z-[60] rounded-lg bg-accent px-3 py-2 text-sm text-on-accent focus:not-sr-only focus:fixed focus:start-4 focus:top-3">{t("skip")}</a>
      <Link href="/" aria-label={t("home")} className="rounded-md"><LogoMark /></Link>
      <span aria-hidden className="h-5 w-px bg-line-strong" />
      {!hideDesigns && <Tooltip content={t("myDesigns")}>
        <Link href="/studio" aria-label={t("myDesigns")} className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-fg"><LayoutGrid className="size-4" /></Link>
      </Tooltip>}
      <div className="min-w-0 max-w-[40vw] truncate text-sm font-medium sm:max-w-xs">{nameSlot ?? projectName}</div>
      <div className="flex min-w-0 flex-1 justify-center">{center}</div>
      <div className="flex items-center gap-1.5">{right}<ThemeToggle /></div>
    </header>
  );
}
