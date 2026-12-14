"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Banner, newLightSeed, type BannerSpec } from "@banner/templates";
import { ProfilePreview, type PreviewMode } from "@/components/ProfilePreview";

export function PreviewStudio({ spec, samples, sample, styles, initialMode, initialZones }: {
  spec: BannerSpec;
  samples: string[];
  sample?: string;
  styles: string[];
  initialMode: PreviewMode;
  initialZones: boolean;
}) {
  const [mode, setMode] = useState<PreviewMode>(initialMode);
  const [zones, setZones] = useState(initialZones);
  // "Shuffle light": a new lightSeed re-lights the same design (undefined = canonical look).
  const [lightSeed, setLightSeed] = useState<number | undefined>(spec.lightSeed);
  const lit = useMemo(() => ({ ...spec, lightSeed }), [spec, lightSeed]);
  const photo = typeof spec.photo === "object" ? (spec.photo.files.profile_400 ?? spec.photo.files.profile_800) : undefined;
  const href = (s: string) => `/preview?sample=${s}&style=${spec.style}&mode=${mode}${zones ? "&zones=1" : ""}`;

  const seg = (active: boolean) =>
    `px-3 h-8 rounded-full text-sm transition ${active ? "bg-white text-black" : "text-white/70 hover:text-white"}`;

  return (
    <main className="mx-auto max-w-[1240px] px-6 py-10">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Profile preview</h1>
        {samples.length > 0 && (
          <div className="flex gap-1 rounded-full border border-white/15 p-1">
            {samples.map((s) => <Link key={s} href={href(s)} className={`${seg(s === sample)} grid place-items-center`}>{s}</Link>)}
          </div>
        )}
        <div role="tablist" className="flex gap-1 rounded-full border border-white/15 p-1">
          {(["desktop", "mobile"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={seg(mode === m)} onClick={() => setMode(m)}>
              {m === "desktop" ? "Desktop" : "Mobile"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setLightSeed(newLightSeed())}
            className="h-8 rounded-full border border-white/15 px-3 text-sm text-white/80 hover:text-white">
            Shuffle light
          </button>
          {lightSeed !== undefined && (
            <button onClick={() => setLightSeed(undefined)} className="text-xs text-white/50 hover:text-white"
              title="Back to the style's canonical lighting">seed {lightSeed} ×</button>
          )}
        </div>
        <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-white/80">
          <input type="checkbox" checked={zones} onChange={(e) => setZones(e.target.checked)} className="size-4 accent-red-500" />
          Show safe zones
        </label>
      </div>
      <p className="mt-2 text-sm text-white/50">
        Style <code>{styles.includes(spec.style) ? spec.style : `${spec.style} (unknown)`}</code> · generic mockup, geometry
        from <code>packages/templates/src/linkedin.ts</code>{zones && " · red = hidden by the profile photo or the mobile crop"}
      </p>
      <div className="mt-8">
        <ProfilePreview
          mode={mode}
          showSafeZones={zones}
          banner={<Banner spec={lit} />}
          photoSrc={photo}
          headline={spec.eyebrow}
        />
      </div>
    </main>
  );
}
