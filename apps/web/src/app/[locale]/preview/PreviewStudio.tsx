"use client";

import { Suspense, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner, newLightSeed, specDir, type BannerSpec, type Dir } from "@banner/templates";
import { ProfilePreview, type PreviewMode } from "@/components/ProfilePreview";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Link } from "@/i18n/navigation";

export function PreviewStudio({ spec, samples, sample, styles, initialMode, initialZones, initialViewer }: {
  spec: BannerSpec;
  samples: string[];
  sample?: string;
  styles: string[];
  initialMode: PreviewMode;
  initialZones: boolean;
  initialViewer: Dir;
}) {
  const t = useTranslations("preview");
  const tf = useTranslations("fixtures");
  const tn = useTranslations("nav");
  const [mode, setMode] = useState<PreviewMode>(initialMode);
  const [zones, setZones] = useState(initialZones);
  const [viewer, setViewer] = useState<Dir>(initialViewer);
  // "Shuffle light": a new lightSeed re-lights the same design (undefined = canonical look).
  const [lightSeed, setLightSeed] = useState<number | undefined>(spec.lightSeed);
  const lit = useMemo(() => ({ ...spec, lightSeed }), [spec, lightSeed]);
  const bannerDir = specDir(spec);
  const photo = typeof spec.photo === "object" ? (spec.photo.files.profile_400 ?? spec.photo.files.profile_800) : undefined;
  const query = (s: string) => ({
    sample: s, lang: spec.lang, style: spec.style, mode, ...(zones ? { zones: "1" } : {}), viewer,
  });
  const dirLabel = (d: Dir) => (d === "rtl" ? t("viewerRtl") : t("viewerLtr"));
  const inSentence = (d: Dir) => (d === "rtl" ? t("inSentenceRtl") : t("inSentenceLtr"));

  const seg = (active: boolean) =>
    `px-3 h-8 whitespace-nowrap rounded-full text-sm transition ${active ? "bg-white text-black" : "text-white/70 hover:text-white"}`;

  return (
    <main className="mx-auto max-w-[1240px] overflow-x-clip px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="me-auto text-2xl font-semibold tracking-tight">
          <Link href={{ pathname: "/", query: { lang: spec.lang } }} className="text-white/50 hover:text-white">{tn("gallery")}</Link>
          <span className="mx-2 text-white/30">/</span>{t("title")}
        </h1>
        <Suspense><LanguageSwitcher /></Suspense>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        {samples.length > 0 && (
          <div className="flex gap-1 rounded-full border border-white/15 p-1">
            {samples.map((s) => (
              <Link key={s} href={{ pathname: "/preview", query: query(s) }} className={`${seg(s === sample)} grid place-items-center`}>
                {tf.has(s) ? tf(s) : s}
              </Link>
            ))}
          </div>
        )}
        <div role="tablist" className="flex gap-1 rounded-full border border-white/15 p-1">
          {(["desktop", "mobile"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={seg(mode === m)} onClick={() => setMode(m)}>
              {t(m)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-sm text-white/60">
          {t("viewerUi")}
          <div role="tablist" className="flex gap-1 rounded-full border border-white/15 p-1">
            {(["ltr", "rtl"] as const).map((d) => (
              <button key={d} role="tab" aria-selected={viewer === d} className={seg(viewer === d)} onClick={() => setViewer(d)}>
                {dirLabel(d)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setLightSeed(newLightSeed())}
            className="h-8 rounded-full border border-white/15 px-3 text-sm text-white/80 hover:text-white">
            {t("shuffleLight")}
          </button>
          {lightSeed !== undefined && (
            <button onClick={() => setLightSeed(undefined)} className="text-xs text-white/50 hover:text-white"
              title={t("canonicalLight")}>{t("seed", { seed: lightSeed })} ×</button>
          )}
        </div>
        <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-white/80">
          <input type="checkbox" checked={zones} onChange={(e) => setZones(e.target.checked)} className="size-4 accent-red-500" />
          {t("showZones")}
        </label>
      </div>
      <p className="mt-2 text-sm text-white/50">
        {t("style", { style: styles.includes(spec.style) ? spec.style : t("unknownStyle", { style: spec.style }) })}
        {" · "}{t("geometry", { file: "packages/templates/src/linkedin.ts" })}{zones && <> · {t("zonesNote")}</>}
      </p>
      {viewer !== bannerDir && (
        <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
          {t("mismatch", { bannerDir: inSentence(bannerDir), viewerDir: inSentence(viewer) })}
        </p>
      )}
      <div className="mt-8">
        <ProfilePreview
          mode={mode}
          showSafeZones={zones}
          viewerDir={viewer}
          banner={<Banner spec={lit} />}
          photoSrc={photo}
          headline={spec.eyebrow}
        />
      </div>
    </main>
  );
}
