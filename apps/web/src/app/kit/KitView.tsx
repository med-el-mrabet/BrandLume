"use client";
import { useState, useTransition } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { saveOverrides, selectVariant, savePhoto } from "./actions";

export type KitData = {
  kitId: string; employeeId: string; orgId: string; orgName: string; name: string;
  status: string; selected: number; overrides: Record<string, unknown>; photo: string | null;
  variants: { preview: string | null; download: string | null; tagline: number | null }[];
  brand: { unlocked: string[]; allowed_presets: string[]; taglines: string[]; claims: string[]; chips: string[]; cta: string | null };
};

export function KitView({ kit }: { kit: KitData }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [selected, setSelected] = useState(kit.selected);
  const [o, setO] = useState(kit.overrides as { tagline?: number; claim?: number; chips?: string[]; cta?: string; preset?: string });
  const can = (f: string) => kit.brand.unlocked.includes(f);
  const ready = kit.status === "released";
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) => start(async () => setMsg(await fn()));

  async function upload(file: File) {
    const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[file.type];
    if (!ext) return setMsg({ ok: false, message: "Use a PNG, JPEG or WebP photo." });
    const path = `${kit.orgId}/${kit.employeeId}/upload-${Date.now()}.${ext}`;
    const { error } = await supabaseBrowser().storage.from("photos").upload(path, file, { contentType: file.type });
    if (error) return setMsg({ ok: false, message: error.message });
    run(() => savePhoto(kit.employeeId, kit.kitId, path));
  }

  return (
    <section className="card space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{kit.orgName}</h2>
        <span className="text-sm text-white/60">
          {ready ? "Ready" : kit.status === "pending_approval" ? "Waiting for your company's approval" : kit.status === "failed" ? "Something went wrong — your admin has been notified" : "Generating…"}
        </span>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-300" : "text-red-400"}`}>{msg.message}</p>}

      <div className="space-y-2">
        <h3 className="label">1 · Your photo</h3>
        <div className="flex items-center gap-4">
          {kit.photo ? <img src={kit.photo} alt="" className="h-20 w-16 rounded object-cover" /> : <div className="h-20 w-16 rounded bg-white/5" />}
          {can("photo") ? (
            <label className="btn cursor-pointer">Upload a new photo
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={pending}
                onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
            </label>
          ) : <span className="text-sm text-white/50">Your company manages the photo.</span>}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="label">2 · Pick your banner</h3>
        <div className="grid gap-3">
          {kit.variants.map((v, i) => (
            <label key={i} className={`block cursor-pointer rounded-lg border p-1 ${selected === i ? "border-white" : "border-white/10"}`}>
              <input type="radio" name={`v-${kit.kitId}`} className="sr-only" checked={selected === i} disabled={!ready || pending}
                onChange={() => { setSelected(i); run(() => selectVariant(kit.kitId, i)); }} />
              {v.preview ? <img src={v.preview} alt={`Variant ${i + 1}`} className="w-full rounded" /> : <div className="aspect-[4/1] rounded bg-white/5" />}
            </label>
          ))}
        </div>
      </div>

      {["tagline", "claim", "chips", "cta", "preset"].some(can) && (
        <div className="space-y-3">
          <h3 className="label">3 · Make it yours</h3>
          {can("tagline") && (
            <select className="field w-full" value={o.tagline ?? ""} onChange={(e) => setO({ ...o, tagline: e.target.value === "" ? undefined : Number(e.target.value) })}>
              <option value="">Any approved tagline</option>
              {kit.brand.taglines.map((t, i) => <option key={i} value={i}>{t.replace(/\*/g, "")}</option>)}
            </select>
          )}
          {can("claim") && (
            <select className="field w-full" value={o.claim ?? ""} onChange={(e) => setO({ ...o, claim: e.target.value === "" ? undefined : Number(e.target.value) })}>
              <option value="">Any approved line</option>
              {kit.brand.claims.map((c, i) => <option key={i} value={i}>{c}</option>)}
            </select>
          )}
          {can("chips") && (
            <input className="field w-full" placeholder={kit.brand.chips.join(", ")} value={(o.chips ?? []).join(", ")}
              onChange={(e) => setO({ ...o, chips: e.target.value ? e.target.value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4) : undefined })} />
          )}
          {can("cta") && (
            <input className="field w-full" maxLength={24} placeholder={kit.brand.cta ?? "Call to action"} value={o.cta ?? ""}
              onChange={(e) => setO({ ...o, cta: e.target.value || undefined })} />
          )}
          {can("preset") && (
            <select className="field w-full" value={o.preset ?? ""} onChange={(e) => setO({ ...o, preset: e.target.value || undefined })}>
              <option value="">Any allowed style</option>
              {kit.brand.allowed_presets.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          )}
          <button className="btn" disabled={pending} onClick={() => run(() => saveOverrides(kit.kitId, o))}>Save &amp; regenerate</button>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="label">{["tagline", "claim", "chips", "cta", "preset"].some(can) ? "4" : "3"} · Download</h3>
        {ready && kit.variants[selected]?.download
          ? <a className="btn-primary inline-block" href={kit.variants[selected].download!}>Download banner (3168×792 PNG)</a>
          : <p className="text-sm text-white/50">Available once your kit is released.</p>}
        <p className="text-xs text-white/40">Upload it on LinkedIn: your profile → camera icon on the banner.</p>
      </div>
    </section>
  );
}
