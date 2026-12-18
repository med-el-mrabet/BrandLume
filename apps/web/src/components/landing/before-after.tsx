"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronsLeftRight, MapPin } from "lucide-react";
import { LINKEDIN } from "@banner/templates";
import { cn } from "@/lib/utils";

const D = LINKEDIN.desktop;
/** Photo geometry as % of the card width (LinkedIn desktop card is 804 wide). */
const PHOTO = { left: (D.photo.left / D.cardWidth) * 100, top: (D.photo.top / D.cardWidth) * 100, size: (D.photo.size / D.cardWidth) * 100 };

type Person = { name: string; location: string; initials: string; company: string; school: string; photo?: string };
/** The banner style's swatch: [deep base, glow, accent]. Colours the matching profile photo. */
type Tone = readonly [string, string, string];

const toneBg = ([base, glow]: Tone) => `radial-gradient(120% 120% at 70% 20%, ${glow} 0%, ${base} 48%, color-mix(in srgb, ${base} 30%, #000) 100%)`;
const toneRim = ([, , accent]: Tone) => `inset -6px 0 14px -6px ${accent}`;

/** Generic profile card (no network branding), same photo geometry as the safe-zone check. */
function ProfileCard({ banner, headline, person, tone, designed }: { banner: React.ReactNode; headline: string; person: Person; tone: Tone; designed: boolean }) {
  const t = useTranslations("landing.compare");
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="relative">
        <div className="aspect-[4/1] w-full overflow-hidden">{banner}</div>
        <div
          className="absolute grid place-items-center rounded-full border-[length:0.5cqw] border-panel"
          style={{ left: `${PHOTO.left}%`, top: `${PHOTO.top * 4}%`, width: `${PHOTO.size}%`, aspectRatio: "1" }}
        >
          {!designed && person.photo ? (
            // Before: the same person, an ordinary photo on a flat background (no styling, no light).
            <div className="relative size-full overflow-hidden rounded-full bg-[#c9cfd6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={person.photo} alt="" className="absolute inset-x-0 top-[-4%] w-full saturate-[0.85]" />
            </div>
          ) : designed && person.photo ? (
            // Matching profile photo: the cutout on the style's gradient, eyes at ~44 % (kit photo rules).
            <div className="relative size-full overflow-hidden rounded-full" style={{ background: toneBg(tone), boxShadow: toneRim(tone) }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={person.photo} alt="" className="absolute inset-x-0 top-[-4%] w-full" />
            </div>
          ) : (
            <div className={cn(
              "grid size-full place-items-center rounded-full font-semibold tracking-tight",
              designed ? "text-white" : "bg-[#c9cfd6] text-[#5e6670]",
            )} style={{ fontSize: "clamp(14px, 4.2cqw, 34px)", ...(designed ? { background: toneBg(tone), boxShadow: toneRim(tone) } : {}) }}>
              {person.initials}
            </div>
          )}
        </div>
      </div>
      <div className="flex gap-6 px-[5%] pb-6" style={{ paddingTop: `${PHOTO.size * 0.62}%` }}>
        <div className="min-w-0 flex-1">
        <p className="text-[clamp(15px,2.6cqw,22px)] font-semibold tracking-tight">{person.name}</p>
        <p className="mt-1 text-[clamp(12px,1.9cqw,15px)] text-muted">{headline}</p>
        <p className="mt-2 flex items-center gap-1 text-[clamp(11px,1.6cqw,13px)] text-subtle">
          <MapPin className="size-3" aria-hidden />{person.location}
        </p>
        <div className="mt-4 flex gap-2" aria-hidden>
          <span className="rounded-full bg-fg px-4 py-1.5 text-xs font-medium text-bg">{t("connect")}</span>
          <span className="rounded-full border border-line-strong px-4 py-1.5 text-xs font-medium text-muted">{t("message")}</span>
        </div>
        </div>
        <ul className="hidden w-[34%] shrink-0 flex-col gap-3 pt-1 text-[clamp(11px,1.7cqw,14px)] font-medium sm:flex">
          {[person.company, person.school].map((org, i) => (
            <li key={org} className="flex items-center gap-2.5">
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-md text-xs font-semibold",
                i ? "bg-sunken text-muted dark:bg-elevated" : designed ? "text-white" : "bg-[#c9cfd6] text-[#5e6670]")}
                style={!i && designed ? { background: tone[0] } : undefined}>{org[0]}</span>
              <span className="truncate">{org}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Before/after comparison. A native range input drives the split, so it works with keyboard,
 * touch and screen readers; the visible handle is decorative.
 */
export function BeforeAfter({ src, person, headline, tone }: { src: string; person: Person; headline: string; tone: Tone }) {
  const t = useTranslations("landing.compare");
  const [pos, setPos] = useState(46);
  const plain = (
    <div className="size-full bg-[linear-gradient(120deg,#a9b8c2_0%,#cfd8de_55%,#b7c3cc_100%)]" />
  );
  const designed = (
    <Image src={src} alt="" width={1584} height={396} sizes="(min-width: 1024px) 880px, 100vw" className="size-full object-cover" />
  );
  return (
    <div dir="ltr" className="relative mx-auto max-w-[880px] select-none [container-type:inline-size]">
      {/* After (full) */}
      <ProfileCard banner={designed} headline={headline} person={person} tone={tone} designed />
      {/* Before (clipped to the left of the handle) */}
      <div aria-hidden className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <ProfileCard banner={plain} headline={headline} person={person} tone={tone} designed={false} />
      </div>
      {/* Labels */}
      <span aria-hidden className="absolute start-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] sm:start-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-2xs font-medium uppercase tracking-[0.12em] text-white backdrop-blur" style={{ opacity: pos > 12 ? 1 : 0 }}>{t("before")}</span>
      <span aria-hidden className="absolute end-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] sm:end-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-2xs font-medium uppercase tracking-[0.12em] text-white backdrop-blur" style={{ opacity: pos < 88 ? 1 : 0 }}>{t("after")}</span>
      {/* Handle */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-white/80 shadow-[0_0_0_1px_rgb(0_0_0/0.2)]" style={{ left: `${pos}%` }}>
        <div className="absolute left-1/2 top-[12.5cqw] grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-black/10 bg-white text-[#0a0a0b] shadow-lg">
          <ChevronsLeftRight className="size-4" />
        </div>
      </div>
      <input
        type="range" min={0} max={100} step={1} value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label={t("slider")}
        aria-valuetext={`${t("before")} ${pos}% · ${t("after")} ${100 - pos}%`}
        className="peer absolute inset-0 size-full cursor-ew-resize appearance-none bg-transparent opacity-0"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent" />
    </div>
  );
}
