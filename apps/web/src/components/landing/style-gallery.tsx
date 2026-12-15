"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { cn, DUR, EASE_OUT } from "@/lib/utils";

export type GalleryItem = { id: string; industry: string; caption: string; alt: string };

const INDUSTRIES = ["all", "tech", "data", "sales", "consulting", "creative", "finance", "health"] as const;

export function StyleGallery({ items }: { items: GalleryItem[] }) {
  const t = useTranslations("landing.styles");
  const [filter, setFilter] = useState<(typeof INDUSTRIES)[number]>("all");
  const shown = items.filter((i) => filter === "all" || i.industry === filter);
  return (
    <div>
      <div role="group" aria-label={t("filter")} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        {INDUSTRIES.map((ind) => (
          <button key={ind} type="button" aria-pressed={filter === ind} onClick={() => setFilter(ind)}
            className={cn(
              "h-8 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition-colors duration-150",
              filter === ind ? "border-transparent bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg",
            )}>
            {t(`industries.${ind}`)}
          </button>
        ))}
      </div>
      <motion.ul layout className="mt-8 grid gap-4 sm:gap-5 md:grid-cols-2" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((item) => (
            <motion.li key={item.id} layout
              initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: DUR.slow, ease: EASE_OUT }}
              className="group">
              <figure className="m-0">
                <div className="overflow-hidden rounded-xl border border-line bg-sunken">
                  <Image src={`/samples/${item.id}.webp`} alt={item.alt} width={1584} height={396}
                    sizes="(min-width: 768px) 560px, 100vw"
                    className="aspect-[4/1] w-full object-cover transition-transform duration-250 ease-out group-hover:scale-[1.015]" />
                </div>
                <figcaption className="mt-3 flex items-center justify-between gap-3 px-0.5 text-[13px]">
                  <span className="text-fg">{item.caption}</span>
                  <span className="text-subtle">{t(`industries.${item.industry}`)}</span>
                </figcaption>
              </figure>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      {shown.length === 0 && <p className="mt-8 text-center text-sm text-muted">{t("empty")}</p>}
    </div>
  );
}
