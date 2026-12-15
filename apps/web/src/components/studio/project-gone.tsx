"use client";

import { useTranslations } from "next-intl";
import { FileX2, LayoutGrid } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StartButton } from "@/components/site/start-button";
import { StudioTopBar } from "./topbar";

/**
 * The project was deleted (another tab, My designs) or the link is wrong: a designed page with a
 * way forward instead of the framework 404 or a "Try again" that can never succeed.
 */
export function ProjectGone({ withBar = true }: { withBar?: boolean }) {
  const t = useTranslations("gone");
  const body = (
    <main id="main" className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center sm:px-6" data-testid="project-gone">
      <span className="grid size-12 place-items-center rounded-xl border border-line bg-elevated text-muted"><FileX2 className="size-5" /></span>
      <h1 className="mt-5 text-[clamp(1.5rem,1.2rem+1vw,1.875rem)] font-semibold tracking-[-0.03em] text-balance">{t.rich("title", { em: (c) => <em className="accent-serif not-italic">{c}</em> })}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">{t("body")}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <StartButton>{t("new")}</StartButton>
        <Button asChild variant="secondary" size="md"><Link href="/studio"><LayoutGrid />{t("designs")}</Link></Button>
      </div>
    </main>
  );
  return withBar ? <div className="min-h-dvh bg-bg"><StudioTopBar projectName="" />{body}</div> : body;
}
