"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

export type SampleCard = { id: string; alt: string };

/**
 * Slow, infinite banner marquee (two rows, opposite directions). The list is rendered twice and
 * translated by -50% so the loop is seamless. Pauses on hover/focus and via a visible button
 * (WCAG 2.2.2); reduced-motion users get a still row.
 */
export function BannerMarquee({ rows }: { rows: SampleCard[][] }) {
  const t = useTranslations("landing.hero");
  const [paused, setPaused] = useState(false);
  return (
    <div className="group/marquee relative" aria-label={t("marquee")} role="region">
      <div className="mask-fade-x flex flex-col gap-4 overflow-hidden sm:gap-5" dir="ltr">
        {rows.map((row, r) => (
          <div key={r} className="flex w-max" aria-hidden={r > 0 || undefined}>
            <div
              className={cn(
                "flex w-max gap-4 pe-4 sm:gap-5 sm:pe-5 motion-reduce:animate-none",
                r % 2 ? "animate-marquee-reverse" : "animate-marquee",
                "group-hover/marquee:[animation-play-state:paused] group-focus-within/marquee:[animation-play-state:paused]",
                paused && "[animation-play-state:paused]",
              )}
              style={{ ["--marquee-duration" as string]: `${90 + r * 20}s` }}
            >
              {[...row, ...row].map((s, i) => (
                <figure key={`${s.id}-${i}`} className="m-0 shrink-0" aria-hidden={i >= row.length || undefined}>
                  <Image
                    src={`/samples/${s.id}.webp`} alt={i >= row.length ? "" : s.alt}
                    width={1584} height={396} sizes="(min-width: 640px) 560px, 320px"
                    priority={r === 0 && i < 3}
                    className="h-20 w-80 rounded-xl border border-line object-cover shadow-[0_24px_48px_-24px_rgb(0_0_0/0.6)] sm:h-[140px] sm:w-[560px]"
                  />
                </figure>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? t("play") : t("pause")}
        className="absolute -bottom-12 end-4 grid size-8 place-items-center rounded-full border border-line text-subtle transition-colors hover:text-fg sm:end-6 motion-reduce:hidden"
      >
        {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
      </button>
    </div>
  );
}
