"use client";
import { useMemo, useState, useTransition } from "react";
import { BannerFrame } from "@/components/BannerFrame";
import { generateColors, type BannerSpecInput } from "@banner/templates";
import { parseTagline, UNLOCKABLE } from "@banner/kits";
import { saveBrand, uploadLogo, type BrandForm } from "./actions";

const UNLOCK_LABELS: Record<string, string> = {
  photo: "Photo", preset: "Style preset", tagline: "Tagline (approved list)",
  claim: "Supporting line (approved list)", chips: "Chips", cta: "Call to action",
};

const toB64Url = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function BrandEditor({ orgId, initial, presets, logoUrl }: {
  orgId: string; initial: BrandForm; presets: { id: string; name: string }[]; logoUrl: string | null;
}) {
  const [f, setF] = useState<BrandForm>(initial);
  const [usePalette, setUsePalette] = useState(!!initial.palette);
  const [palette, setPalette] = useState(initial.palette ?? { base: "#0a1a6e", accent: "#5b8cff" });
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof BrandForm>(k: K, v: BrandForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (k: "allowed_presets" | "unlocked", v: string) =>
    set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);

  const colors = useMemo(() => (usePalette ? generateColors(palette) : null), [usePalette, palette]);

  // Live preview through the real template route (same pixels the worker renders).
  const previewSrc = useMemo(() => {
    let headline: BannerSpecInput["headline"] = [{ t: "Your approved" }, { t: "tagline", accent: true }];
    try {
      if (f.taglines[0]?.trim()) headline = parseTagline(f.taglines[0]);
    } catch { /* keep sample */ }
    const spec: BannerSpecInput = {
      style: f.allowed_presets[0] ?? "midnight-glow",
      eyebrow: "Senior Account Executive",
      headline,
      subline: f.claims[0] || undefined,
      chips: f.chips.filter(Boolean).slice(0, 4),
      cta: f.cta || undefined,
      brand: {
        name: f.name || "Company",
        logo: logoUrl ?? undefined,
        palette: usePalette ? palette : undefined,
        fonts: f.fonts,
        required: [],
      },
    };
    return `/render/${encodeURIComponent(spec.style)}?d=${toB64Url(JSON.stringify(spec))}`;
  }, [f, palette, usePalette, logoUrl]);

  const save = () => start(async () => setMsg(await saveBrand(orgId, { ...f, palette: usePalette ? palette : null })));

  return (
    <section className="card space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Brand lock</h2>
        <button className="btn-primary" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save brand lock"}</button>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-300" : "text-red-400"}`}>{msg.message}</p>}

      <BannerFrame src={previewSrc} />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4">
          <label className="block space-y-1"><span className="label">Company name</span>
            <input className="field w-full" value={f.name} maxLength={60} onChange={(e) => set("name", e.target.value)} /></label>

          <form className="space-y-1" action={(fd) => start(async () => setMsg(await uploadLogo(orgId, fd)))}>
            <span className="label">Logo (white on transparent works best)</span>
            <div className="flex items-center gap-3">
              {logoUrl && <img src={logoUrl} alt="" className="h-8 rounded bg-black/40 p-1" />}
              <input type="file" name="logo" accept="image/svg+xml,image/png,image/webp,image/jpeg" className="text-sm" />
              <button className="btn" disabled={pending}>Upload</button>
            </div>
          </form>

          <div className="space-y-2">
            <span className="label">Theme generator</span>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={usePalette} onChange={(e) => setUsePalette(e.target.checked)} /> Use brand colours
            </label>
            {usePalette && (
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="flex items-center gap-2">Base <input type="color" value={palette.base} onChange={(e) => setPalette({ ...palette, base: e.target.value })} /></label>
                <label className="flex items-center gap-2">Accent <input type="color" value={palette.accent} onChange={(e) => setPalette({ ...palette, accent: e.target.value })} /></label>
                {colors && (
                  <span className="flex items-center gap-1">
                    {[colors.baseFrom, colors.baseTo, colors.glow, colors.accent, colors.accentLight].map((c) => (
                      <span key={c} className="inline-block h-5 w-5 rounded" style={{ background: c }} title={c} />
                    ))}
                    <span className="ml-2 text-white/60">accent contrast {colors.contrast}:1</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-4">
            <label className="space-y-1"><span className="label">Sans</span>
              <select className="field block" value={f.fonts.sans} onChange={(e) => set("fonts", { ...f.fonts, sans: e.target.value as BrandForm["fonts"]["sans"] })}>
                <option value="geist">Geist</option><option value="inter">Inter</option></select></label>
            <label className="space-y-1"><span className="label">Serif accent</span>
              <select className="field block" value={f.fonts.serif} onChange={(e) => set("fonts", { ...f.fonts, serif: e.target.value as BrandForm["fonts"]["serif"] })}>
                <option value="instrument-serif">Instrument Serif</option><option value="playfair">Playfair Display</option></select></label>
          </div>

          <div className="space-y-1"><span className="label">Allowed presets</span>
            {presets.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.allowed_presets.includes(p.id)} onChange={() => toggle("allowed_presets", p.id)} /> {p.name}
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <label className="block space-y-1"><span className="label">Approved taglines, one per line, accent word in *asterisks*</span>
            <textarea className="field h-24 w-full" value={f.taglines.join("\n")} onChange={(e) => set("taglines", e.target.value.split("\n"))} /></label>
          <label className="block space-y-1"><span className="label">Approved claims (supporting lines), one per line</span>
            <textarea className="field h-20 w-full" value={f.claims.join("\n")} onChange={(e) => set("claims", e.target.value.split("\n"))} /></label>
          <div className="flex gap-3">
            <label className="flex-1 space-y-1"><span className="label">Chips (comma separated, max 4)</span>
              <input className="field w-full" value={f.chips.join(", ")} onChange={(e) => set("chips", e.target.value.split(",").map((s) => s.trimStart()))} /></label>
            <label className="w-40 space-y-1"><span className="label">Call to action</span>
              <input className="field w-full" maxLength={24} value={f.cta} onChange={(e) => set("cta", e.target.value)} /></label>
          </div>
          <div className="space-y-1"><span className="label">Required on every banner</span>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.required_elements.includes("logo")}
                onChange={(e) => set("required_elements", e.target.checked ? ["logo"] : [])} /> Company logo always visible
            </label>
          </div>
          <div className="space-y-1"><span className="label">Employees may change</span>
            <div className="grid grid-cols-2 gap-1">
              {UNLOCKABLE.map((u) => (
                <label key={u} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={f.unlocked.includes(u)} onChange={() => toggle("unlocked", u)} /> {UNLOCK_LABELS[u]}
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.require_approval} onChange={(e) => set("require_approval", e.target.checked)} />
            Review kits before employees can see them
          </label>
        </div>
      </div>
    </section>
  );
}
