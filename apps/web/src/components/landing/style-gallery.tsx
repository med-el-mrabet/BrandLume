"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { StartButton } from "@/components/site/start-button";
import { Button } from "@/components/ui/button";
import { cn, DUR, EASE_OUT } from "@/lib/utils";

export type GalleryItem = {
  id: string; name: string; tagline: string; idealFor: string; alt: string;
  moods: string[]; industries: string[]; swatches: string[]; light: boolean;
};

const MOODS = ["all", "bold", "elegant", "calm", "luxury"] as const;

/** The 12 styles, each shown with its own fictional sample. Mood chips × industry select (AND). */
export function StyleGallery({ items, industries }: { items: GalleryItem[]; industries: string[] }) {
  const t = useTranslations("landing.styles");
  const [mood, setMood] = useState<(typeof MOODS)[number]>("all");
  const [industry, setIndustry] = useState("all");
  const shown = useMemo(
    () => items.filter((i) => (mood === "all" || i.moods.includes(mood)) && (industry === "all" || i.industries.includes(industry))),
    [items, mood, industry],
  );
  const reset = () => { setMood("all"); setIndustry("all"); };

  return (
    <div>
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
        <div role="group" aria-label={t("moodFilter")} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 sm:pb-0">
          {MOODS.map((m) => (
            <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)}
              className={cn(
                "h-9 shrink-0 rounded-full border px-4 text-[13px] font-medium transition-colors duration-150",
                mood === m ? "border-transparent bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg",
              )}>
              {t(`moods.${m}`)}
            </button>
          ))}
        </div>
        <span aria-hidden className="hidden h-5 w-px bg-line sm:block" />
        <label className="relative flex items-center">
          <span className="sr-only">{t("industryFilter")}</span>
          <select value={industry} onChange={(e) => setIndustry(e.target.value)} data-testid="industry-filter"
            className="h-9 w-full appearance-none rounded-full border border-line bg-transparent pe-9 ps-4 text-[13px] font-medium text-fg transition-colors hover:border-line-strong focus-visible:border-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40 sm:w-auto">
            <option value="all">{t("allIndustries")}</option>
            {industries.map((i) => <option key={i} value={i}>{t(`industries.${i}`)}</option>)}
          </select>
          <svg aria-hidden viewBox="0 0 12 12" className="pointer-events-none absolute end-3.5 size-3 text-muted"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </label>
      </div>
      <p className="mt-4 text-center text-xs text-subtle" aria-live="polite">{t("count", { n: shown.length })}</p>

      <motion.ul layout className="mt-6 grid gap-x-5 gap-y-9 md:grid-cols-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((item) => (
            <motion.li key={item.id} layout
              initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: DUR.slow, ease: EASE_OUT }}
              className="group" data-testid={`style-card-${item.id}`}>
              <figure className="m-0">
                <div className="overflow-hidden rounded-xl border border-line bg-sunken">
                  <Image src={`/samples/${item.id}.webp`} alt={item.alt} width={1584} height={396}
                    sizes="(min-width: 768px) 560px, 100vw"
                    className="aspect-[4/1] w-full object-cover transition-transform duration-250 ease-out group-hover:scale-[1.015]" />
                </div>
                <figcaption className="mt-3.5 flex items-start justify-between gap-4 px-0.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2.5">
                      <span className="text-[15px] font-semibold tracking-tight text-fg">{item.name}</span>
                      <span aria-hidden className="flex -space-x-1">
                        {item.swatches.map((c, i) => (
                          <span key={i} className="size-3 rounded-full border border-bg" style={{ background: c }} />
                        ))}
                      </span>
                      <span className="sr-only">{t("palettes", { n: item.swatches.length })}</span>
                    </p>
                    <p className="mt-1 text-[13px] text-muted">{item.tagline}</p>
                    <p className="mt-0.5 text-xs text-subtle">{item.idealFor}</p>
                  </div>
                  <StartButton size="sm" variant="secondary" style={item.id} className="shrink-0" label={t("useAria", { style: item.name })}>
                    {t("use")}
                  </StartButton>
                </figcaption>
              </figure>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      {shown.length === 0 && (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line py-14 text-center">
          <p className="text-sm text-muted">{t("empty")}</p>
          <Button variant="secondary" size="sm" onClick={reset}><RotateCcw />{t("reset")}</Button>
        </div>
      )}
    </div>
  );
}
