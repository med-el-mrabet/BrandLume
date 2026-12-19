"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Check, Download, LayoutTemplate, Smartphone, Monitor, SunMedium } from "lucide-react";
import { LINKEDIN } from "@banner/templates";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";

export type HeroStyle = {
  id: string;
  name: string;
  src: string;
  /** [base, light, accent] of the style's own palette. */
  swatch: [string, string, string];
  palettes: string[];
  person: { name: string; title: string; photo?: string };
};

const D = LINKEDIN.desktop;
/** LinkedIn photo geometry as % of the card width (same numbers as the safe-zone check). */
const PHOTO = { left: (D.photo.left / D.cardWidth) * 100, top: (D.photo.top / D.cardWidth) * 100, size: (D.photo.size / D.cardWidth) * 100 };
const CYCLE_MS = 3600;

/**
 * Hero product window: the Studio, switching between real styles on its own (pauses on hover,
 * focus or a click; static with reduced motion). Every banner is a real render of a sample profile.
 */
export function HeroStudio({ styles }: { styles: HeroStyle[] }) {
  const t = useTranslations("landing.window");
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const reduce = useRef(false);

  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);
  useEffect(() => {
    if (paused || held || reduce.current) return;
    const id = window.setTimeout(() => setActive((i) => (i + 1) % styles.length), CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [active, paused, held, styles.length]);

  const s = styles[active];
  const pick = (i: number) => { setActive(i); setHeld(true); };

  return (
    <div
      className="relative mx-auto w-full max-w-[940px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Glow frame */}
      <div className="rounded-[26px] border border-[#9cb8ff]/35 bg-[#5b86ff]/15 p-2 shadow-[0_0_0_1px_rgb(120_160_255/0.08),0_30px_120px_-20px_rgb(56_110_255/0.85),inset_0_1px_0_rgb(255_255_255/0.18)] backdrop-blur-md sm:p-2.5">
        <div className="overflow-hidden rounded-[19px] border border-white/[0.07] bg-[#0b0d13] text-start">
          {/* Title bar */}
          <div className="flex h-11 items-center gap-3 border-b border-white/[0.06] px-4">
            <span className="flex gap-1.5" aria-hidden>
              <i className="size-2.5 rounded-full bg-white/15" /><i className="size-2.5 rounded-full bg-white/15" /><i className="size-2.5 rounded-full bg-white/15" />
            </span>
            <Logo variant="lockup" theme="dark" height={13} decorative className="ms-1 hidden sm:block" />
            <div className="mx-auto hidden items-center gap-1 rounded-lg bg-white/[0.04] p-0.5 text-[12px] sm:flex" aria-hidden>
              {(["banner", "photo", "featured"] as const).map((k, i) => (
                <span key={k} className={cn("rounded-md px-2.5 py-1", i === 0 ? "bg-white/10 text-white" : "text-white/45")}>{t(`tabs.${k}`)}</span>
              ))}
            </div>
            <span className="ms-auto flex items-center gap-1.5 text-white/40 sm:ms-0" aria-hidden>
              <Monitor className="size-3.5 text-white/80" /><Smartphone className="size-3.5" />
            </span>
            <span aria-hidden className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11.5px] font-medium text-[#0e1116] sm:inline-flex">
              <Download className="size-3" />{t("deliver")}
            </span>
          </div>

          <div className="grid md:grid-cols-[208px_minmax(0,1fr)]">
            {/* Style rail */}
            <div className="border-white/[0.06] md:border-e">
              <p className="hidden px-4 pb-2 pt-4 text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/40 md:block">{t("styles")}</p>
              <ul className="flex gap-1.5 overflow-x-auto px-3 py-3 [scrollbar-width:none] md:flex-col md:gap-0.5 md:overflow-visible md:px-2 md:py-0" aria-label={t("styles")}>
                {styles.map((st, i) => (
                  <li key={st.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => pick(i)}
                      aria-pressed={i === active}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors",
                        i === active ? "bg-white/[0.09] text-white" : "text-white/55 hover:bg-white/[0.04] hover:text-white/85",
                      )}
                    >
                      <span aria-hidden className="size-4 shrink-0 rounded-[5px] ring-1 ring-white/15" style={{ background: `linear-gradient(135deg, ${st.swatch[1]}, ${st.swatch[0]} 60%)` }}>
                        <span className="ms-[9px] mt-[9px] block size-[5px] rounded-full" style={{ background: st.swatch[2] }} />
                      </span>
                      <span className="whitespace-nowrap">{st.name}</span>
                      {i === active && <Check aria-hidden className="ms-auto hidden size-3.5 text-white/70 md:block" />}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="hidden px-4 pb-4 pt-5 md:block" aria-hidden>
                <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/40">{t("colours")}</p>
                <div className="mt-2.5 flex gap-1.5">
                  {s.palettes.map((c, i) => (
                    <span key={c + i} className={cn("size-5 rounded-full ring-1 ring-white/15", i === 0 && "ring-2 ring-white/80 ring-offset-2 ring-offset-[#0b0d13]")} style={{ background: c }} />
                  ))}
                </div>
                <p className="mt-5 text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/40">{t("light")}</p>
                <span className="mt-2.5 flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-[12px] text-white/70">
                  <SunMedium className="size-3.5" />{t("shuffle")}
                </span>
              </div>
            </div>

            {/* Canvas */}
            <div className="relative bg-[radial-gradient(80%_60%_at_50%_0%,rgb(255_255_255/0.035),transparent)] p-4 sm:p-6">
              <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#11141c]">
                <div className="relative">
                  <div className="relative aspect-[4/1] w-full overflow-hidden">
                    {styles.map((st, i) => (
                      <Image
                        key={st.id}
                        src={st.src}
                        alt={i === active ? t("alt", { style: st.name, name: st.person.name }) : ""}
                        aria-hidden={i !== active}
                        fill
                        priority={i < 2}
                        sizes="(min-width: 1024px) 680px, 92vw"
                        className={cn("object-cover transition-[opacity,transform] duration-700 ease-out", i === active ? "scale-100 opacity-100" : "scale-[1.015] opacity-0")}
                      />
                    ))}
                  </div>
                  {/* Profile photo, on the style's own gradient */}
                  <div
                    aria-hidden
                    className="absolute rounded-full border-[3px] border-[#11141c]"
                    style={{ left: `${PHOTO.left}%`, top: `${PHOTO.top * 4}%`, width: `${PHOTO.size}%`, aspectRatio: "1" }}
                  >
                    {styles.map((st, i) => (
                      <div
                        key={st.id}
                        className={cn("absolute inset-0 overflow-hidden rounded-full transition-opacity duration-700", i === active ? "opacity-100" : "opacity-0")}
                        style={{ background: `radial-gradient(125% 125% at 50% 40%, ${st.swatch[1]}, ${st.swatch[0]})` }}
                      >
                        {st.person.photo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={st.person.photo} alt="" className="absolute inset-x-0 top-[-4%] w-full" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-end justify-between gap-4 px-[4%] pb-4" style={{ paddingTop: `${PHOTO.size * 0.6}%` }}>
                  <div className="min-w-0">
                    <p className="truncate text-[clamp(13px,1.6vw,17px)] font-semibold tracking-tight text-white">{s.person.name}</p>
                    <p className="truncate text-[clamp(11px,1.2vw,13px)] text-white/55">{s.person.title}</p>
                  </div>
                  <span aria-hidden className="hidden shrink-0 gap-1.5 sm:flex">
                    <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#0e1116]">{t("connect")}</span>
                    <span className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-white/70">{t("message")}</span>
                  </span>
                </div>
              </div>

              {/* Live checks */}
              <ul className="mt-4 flex flex-wrap gap-2 text-[11.5px]" aria-label={t("checks")}>
                {(["crop", "contrast", "fit"] as const).map((k) => (
                  <li key={k} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-2.5 py-1 text-emerald-200/90">
                    <Check aria-hidden className="size-3" strokeWidth={2.5} />{t(`check.${k}`)}
                  </li>
                ))}
                <li className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-white/60 lg:inline-flex" aria-hidden>
                  <LayoutTemplate className="size-3" />{t("kit")}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
