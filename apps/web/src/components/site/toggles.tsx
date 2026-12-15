"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { UI_LOCALES } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = !mounted || resolvedTheme !== "light";
  const label = dark ? t("lightMode") : t("darkMode");
  return (
    <Tooltip content={label}>
      <Button variant="ghost" size="icon-sm" aria-label={label} className={className}
        onClick={() => setTheme(dark ? "light" : "dark")}>
        {dark ? <Sun /> : <Moon />}
      </Button>
    </Tooltip>
  );
}

/** Interface language (EN / FR). Arabic routes exist but are not offered in the UI yet. */
export function LocaleToggle({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const query = Object.fromEntries(useSearchParams());
  return (
    <nav aria-label={t("uiLanguage")} className={cn("inline-flex items-center rounded-lg border border-line p-0.5", className)}>
      {UI_LOCALES.map((l) => (
        <Link key={l} href={{ pathname, query }} locale={l} lang={l} hrefLang={l} scroll={false}
          aria-current={l === locale ? "true" : undefined}
          className={cn(
            "grid h-7 min-w-8 place-items-center rounded-md px-2 text-xs font-medium uppercase transition-colors duration-150",
            l === locale ? "bg-elevated text-fg shadow-[0_0_0_1px_var(--line-strong)]" : "text-subtle hover:text-fg",
          )}>
          {l}
        </Link>
      ))}
    </nav>
  );
}
