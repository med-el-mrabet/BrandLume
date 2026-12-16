"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ArrowDown, ArrowUp, Brush, Eraser, Globe, ImagePlus, Plus, RefreshCw, RotateCcw, Shuffle, Sparkles, Trash2, Undo2, Upload, X,
} from "lucide-react";
import {
  adjustLighting, Banner, BANNER_H, BANNER_W, generateColors, newLightSeed, PRESET_OPTIONS, profileFaceBox, PROFILE_FRAME_Y, rangePos,
  resolveLighting, resolveTheme, Scaled, themes, type BannerSpec, type BannerSpecInput, type BrandPalette, type HeadlinePart,
} from "@banner/templates";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Textarea } from "@/components/ui/field";
import { Badge, Callout } from "@/components/ui/surfaces";
import { Dialog, DialogContent, Segmented, Separator, Slider, Switch } from "@/components/ui/primitives";
import { api, ApiError } from "@/lib/studio/client";
import { headlineText, photoForSpec } from "@/lib/studio/doc";
import { LIMITS, textToHeadline } from "@/lib/studio/guardrails";
import type { About, PhotoAsset, StudioDoc } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { PhotoFlow } from "../photo-flow";
import { useWidth } from "../shared";
import { AccentPicker, SuggestionButton } from "./canvas";
import type { StudioStore } from "./store";

const brandOf = (d: StudioDoc, about: About) => d.banner.brand ?? { name: about.name || "Me" };

function Section({ title, children, action, id }: { title: string; children: React.ReactNode; action?: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="flex scroll-mt-4 flex-col gap-3 border-b border-line px-4 py-5 last:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Tiny live banner (thumbnails in pickers). */
function Mini({ spec }: { spec: BannerSpec }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  return (
    <div ref={ref} className="pointer-events-none aspect-[4/1] w-full overflow-hidden rounded-md">
      {w > 0 && <Scaled w={BANNER_W} h={BANNER_H} scale={w / BANNER_W}><Banner spec={spec} /></Scaled>}
    </div>
  );
}

/* ── Content ─────────────────────────────────────────────────── */

export function ContentPanel({ store, projectId, about, focus }: { store: StudioStore; projectId: string; about: About; focus?: string | null }) {
  const t = useTranslations("studio.content");
  const b = store.doc.banner;
  const upd = (patch: Partial<BannerSpecInput>, key?: string) => store.update((d) => ({ ...d, banner: { ...d.banner, ...patch } }), key);
  const [regen, setRegen] = React.useState(false);
  const [newChip, setNewChip] = React.useState("");
  React.useEffect(() => {
    if (focus) document.getElementById(`panel-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus]);

  const regenerate = async () => {
    setRegen(true);
    try {
      const r = await api<{ headlines: HeadlinePart[][]; usedModel: boolean }>(`/api/projects/${projectId}/copy`, { method: "POST", json: { about, style: b.style } });
      store.update((d) => ({ ...d, copy: { options: r.headlines, source: r.usedModel ? "ollama" : "rules" } }));
      if (!r.usedModel) toast.message(t("aiOff"));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : t("regenFailed"));
    } finally {
      setRegen(false);
    }
  };

  const chips = b.chips ?? [];
  const proofType = b.proof?.type ?? "none";

  return (
    <div>
      <Section title={t("eyebrow")}>
        <Field label={t("eyebrowLabel")} counter={{ value: b.eyebrow.length, max: LIMITS.eyebrow }}>
          <Input value={b.eyebrow} maxLength={LIMITS.eyebrow} onChange={(e) => upd({ eyebrow: e.target.value }, "eyebrow")} />
        </Field>
      </Section>
      <Section title={t("headline")} action={
        <Button size="sm" variant="ghost" loading={regen} onClick={regenerate}><RefreshCw />{t("regenerate")}</Button>
      }>
        <Field label={t("headlineLabel")} hint={t("headlineHint")} counter={{ value: headlineText(b.headline).length, max: LIMITS.headlineChars }}>
          <Textarea rows={2} value={headlineText(b.headline)} maxLength={LIMITS.headlineChars}
            onChange={(e) => upd({ headline: textToHeadline(e.target.value, b.headline) }, "headline")} />
        </Field>
        <AccentPicker store={{ ...store, doc: { ...store.doc, copy: undefined } }} />
        {store.doc.copy?.options.length ? (
          <div className="flex flex-col gap-1.5">
            <Label>{t("suggestions")}</Label>
            {store.doc.copy.options.slice(0, 3).map((h, i) => (
              <SuggestionButton key={i} parts={h} active={headlineText(h) === headlineText(b.headline)} onPick={() => upd({ headline: h })} />
            ))}
          </div>
        ) : (
          <Button variant="secondary" size="sm" loading={regen} onClick={regenerate}><Sparkles />{t("suggest")}</Button>
        )}
      </Section>
      <Section title={t("subline")} action={b.subline !== undefined && (
        <Button size="sm" variant="ghost" onClick={() => upd({ subline: undefined })}><X />{t("remove")}</Button>
      )}>
        {b.subline !== undefined ? (
          <Field label={t("sublineLabel")} counter={{ value: (b.subline ?? "").length, max: LIMITS.subline }}>
            <Textarea rows={2} value={b.subline ?? ""} maxLength={LIMITS.subline} onChange={(e) => upd({ subline: e.target.value || " " }, "subline")} />
          </Field>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => upd({ subline: about.value || t("sublineDefault") })}><Plus />{t("addSubline")}</Button>
        )}
      </Section>
      <Section title={t("chips")} action={<span className="text-xs text-subtle">{chips.length}/{LIMITS.chips}</span>}>
        <ul className="flex flex-col gap-1.5">
          {chips.map((c, i) => (
            <li key={`${c}-${i}`} className="flex items-center gap-1">
              <Input aria-label={t("chipN", { n: i + 1 })} value={c} maxLength={LIMITS.chip} className="h-9"
                onChange={(e) => upd({ chips: chips.map((x, k) => (k === i ? e.target.value : x)) }, `chip${i}`)} />
              <Button size="icon-sm" variant="ghost" aria-label={t("moveUp")} disabled={i === 0}
                onClick={() => { const n = [...chips]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; upd({ chips: n }); }}><ArrowUp /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={t("moveDown")} disabled={i === chips.length - 1}
                onClick={() => { const n = [...chips]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; upd({ chips: n }); }}><ArrowDown /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={t("removeChip", { chip: c })} onClick={() => upd({ chips: chips.filter((_, k) => k !== i) })}><Trash2 /></Button>
            </li>
          ))}
        </ul>
        {chips.length < LIMITS.chips && (
          <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (newChip.trim()) { upd({ chips: [...chips, newChip.trim()] }); setNewChip(""); } }}>
            <Input aria-label={t("addChip")} placeholder={t("addChipPh")} value={newChip} maxLength={LIMITS.chip} className="h-9" onChange={(e) => setNewChip(e.target.value)} />
            <Button type="submit" size="sm" variant="secondary" disabled={!newChip.trim()}><Plus />{t("add")}</Button>
          </form>
        )}
        <p className="text-xs text-subtle">{t("chipsHint")}</p>
      </Section>
      <Section id="panel-stats" title={t("proof")}>
        <Segmented label={t("proof")} size="sm" value={proofType} onValueChange={(v) => {
          if (v === "none") upd({ proof: undefined });
          if (v === "avatars") upd({ proof: { type: "avatars", count: about.clientsCount ?? 50, label: about.language === "fr" ? "clients accompagnés" : "clients served" } });
          if (v === "logos") upd({ proof: { type: "logos", items: about.clients?.length ? about.clients.slice(0, 4) : ["Acme", "Northwind"] } });
          if (v === "stats") upd({ proof: { type: "stats", items: about.stats?.length ? about.stats : [{ value: "10+", label: about.language === "fr" ? "ans" : "years" }] } });
        }} options={[{ value: "none", label: t("proofNone") }, { value: "avatars", label: t("proofAvatars") }, { value: "logos", label: t("proofLogos") }, { value: "stats", label: t("proofStats") }]} />
        {b.proof?.type === "avatars" && (() => {
          const av = b.proof;
          return (
            <div className="grid grid-cols-[96px_1fr] gap-2">
              <Field label={t("count")}><Input type="number" min={0} max={99999} value={av.count} onChange={(e) => upd({ proof: { ...av, count: Number(e.target.value) } }, "proof")} /></Field>
              <Field label={t("label")}><Input value={av.label} maxLength={LIMITS.proofLabel} onChange={(e) => upd({ proof: { ...av, label: e.target.value } }, "proof")} /></Field>
            </div>
          );
        })()}
        {b.proof?.type === "logos" && <LogosEditor store={store} projectId={projectId} />}
        {b.proof?.type === "stats" && (
          <div className="flex flex-col gap-1.5">
            {b.proof.items.map((s, i) => (
              <div key={i} className="grid grid-cols-[80px_1fr_auto] gap-1.5">
                <Input aria-label={t("statValue")} value={s.value} maxLength={LIMITS.statValue} className="h-9"
                  onChange={(e) => upd({ proof: { type: "stats", items: (b.proof as { items: { value: string; label: string }[] }).items.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)) } }, `stat${i}`)} />
                <Input aria-label={t("statLabel")} value={s.label} maxLength={LIMITS.statLabel} className="h-9"
                  onChange={(e) => upd({ proof: { type: "stats", items: (b.proof as { items: { value: string; label: string }[] }).items.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) } }, `stat${i}`)} />
                <Button size="icon-sm" variant="ghost" aria-label={t("removeStat")} disabled={b.proof!.type === "stats" && (b.proof as { items: unknown[] }).items.length === 1}
                  onClick={() => upd({ proof: { type: "stats", items: (b.proof as { items: { value: string; label: string }[] }).items.filter((_, k) => k !== i) } })}><Trash2 /></Button>
              </div>
            ))}
            {b.proof.items.length < 3 && (
              <Button size="sm" variant="secondary" className="self-start" onClick={() => upd({ proof: { type: "stats", items: [...(b.proof as { items: { value: string; label: string }[] }).items, { value: "1", label: "" }] } })}><Plus />{t("addStat")}</Button>
            )}
            <p className="text-xs text-subtle">{t("statsHint")}</p>
          </div>
        )}
      </Section>
      <Section title={t("cta")} action={<Switch aria-label={t("ctaToggle")} checked={b.cta !== undefined}
        onCheckedChange={(on) => upd({ cta: on ? (about.language === "fr" ? "Prendre rendez-vous" : "Book 30 min") : undefined })} />}>
        {b.cta !== undefined ? (
          <Field label={t("ctaLabel")} counter={{ value: (b.cta ?? "").length, max: LIMITS.cta }}>
            <Input value={b.cta ?? ""} maxLength={LIMITS.cta} onChange={(e) => upd({ cta: e.target.value || " " }, "cta")} />
          </Field>
        ) : <p className="text-xs text-subtle">{t("ctaOff")}</p>}
      </Section>
    </div>
  );
}

function LogosEditor({ store, projectId }: { store: StudioStore; projectId: string }) {
  const t = useTranslations("studio.content");
  const proof = store.doc.banner.proof as { type: "logos"; items: string[] };
  const [busy, setBusy] = React.useState(false);
  const set = (items: string[]) => store.update((d) => ({ ...d, banner: { ...d.banner, proof: items.length ? { type: "logos", items } : undefined } }), "logos");
  const upload = async (f: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", f);
      const { url } = await api<{ url: string }>(`/api/projects/${projectId}/assets`, { method: "POST", body: fd });
      set([...proof.items, url].slice(0, 4));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : t("uploadFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div id="panel-logos" className="flex flex-col gap-1.5">
      {proof.items.map((l, i) => (
        <div key={i} className="flex items-center gap-1.5">
          {/^https?:/.test(l) ? (
            <div className="flex h-9 flex-1 items-center gap-2 rounded-lg border border-line-strong bg-[#101320] px-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l} alt="" className="h-5 w-auto max-w-[120px] object-contain opacity-60 [filter:brightness(0)_invert(1)]" />
              <span className="ms-auto text-2xs text-white/50">{t("logoImage")}</span>
            </div>
          ) : (
            <Input aria-label={t("logoN", { n: i + 1 })} value={l} maxLength={LIMITS.logo} className="h-9" onChange={(e) => set(proof.items.map((x, k) => (k === i ? e.target.value : x)))} />
          )}
          <Button size="icon-sm" variant="ghost" aria-label={t("removeLogo")} onClick={() => set(proof.items.filter((_, k) => k !== i))}><Trash2 /></Button>
        </div>
      ))}
      {proof.items.length < 4 && (
        <div className="flex gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => set([...proof.items, t("logoNew")])}><Plus />{t("addName")}</Button>
          <label className="inline-flex">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="peer sr-only" disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            <span className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs font-medium hover:bg-hover peer-focus-visible:ring-4 peer-focus-visible:ring-ring/40", busy && "opacity-50")}>
              <Upload className="size-3.5" />{busy ? t("uploading") : t("uploadLogo")}
            </span>
          </label>
        </div>
      )}
      <p className="text-xs text-subtle">{t("logosHint")}</p>
    </div>
  );
}

/* ── Style ───────────────────────────────────────────────────── */

export function StylePanel({ store, spec, about }: { store: StudioStore; spec: BannerSpec; about: About }) {
  const t = useTranslations("studio.style");
  const fonts = PRESET_OPTIONS[spec.style]?.fontPairs ?? PRESET_OPTIONS["midnight-glow"].fontPairs;
  const curFonts = spec.brand?.fonts ?? (spec.style === "gold-prestige" ? { sans: "inter", serif: "playfair" } : { sans: "geist", serif: "instrument-serif" });
  return (
    <div>
      <Section title={t("preset")}>
        <div role="radiogroup" aria-label={t("preset")} className="flex flex-col gap-2">
          {Object.values(themes).map((th) => {
            const active = spec.style === th.id;
            return (
              <button key={th.id} type="button" role="radio" aria-checked={active}
                onClick={() => store.update((d) => {
                  // Curated palettes belong to a preset; brand/custom colours travel with the user.
                  const keep = d.paletteId === "brand" || d.paletteId === "custom";
                  const brand = d.banner.brand ? { ...d.banner.brand, palette: keep ? d.banner.brand.palette : undefined, fonts: undefined } : undefined;
                  return { ...d, paletteId: keep ? d.paletteId : PRESET_OPTIONS[th.id].palettes[0].id, banner: { ...d.banner, style: th.id, palette: keep ? "brand" : undefined, voice: undefined, brand } };
                })}
                className={cn("rounded-xl border p-1.5 text-start transition-colors", active ? "border-accent shadow-[0_0_0_2px_var(--ring)]" : "border-line hover:border-line-strong")}>
                <Mini spec={{ ...spec, style: th.id, brand: spec.brand && (store.doc.paletteId === "brand" || store.doc.paletteId === "custom") ? { ...spec.brand, fonts: undefined } : undefined }} />
                <span className="flex items-center gap-2 px-1 pt-1.5 pb-0.5 text-[13px] font-medium">{th.name}
                  <span className="truncate text-xs font-normal text-subtle">{th.goodFor.slice(0, 3).join(" · ")}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Section>
      <Section title={t("layout")}>
        <div role="radiogroup" aria-label={t("layout")} className="grid grid-cols-2 gap-2">
          {(["text-right-photo-left", "text-center"] as const).map((l) => {
            const active = (spec.layout ?? "text-right-photo-left") === l;
            return (
              <button key={l} type="button" role="radio" aria-checked={active} onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, layout: l } }))}
                className={cn("rounded-xl border p-1.5 text-start transition-colors", active ? "border-accent shadow-[0_0_0_2px_var(--ring)]" : "border-line hover:border-line-strong")}>
                <Mini spec={{ ...spec, layout: l }} />
                <span className="block px-1 pt-1.5 text-xs font-medium">{t(l === "text-center" ? "centered" : "right")}</span>
              </button>
            );
          })}
        </div>
      </Section>
      <Section title={t("fonts")}>
        <div role="radiogroup" aria-label={t("fonts")} className="flex flex-col gap-1.5">
          {fonts.map((f) => {
            const active = curFonts.sans === f.sans && curFonts.serif === f.serif;
            return (
              <button key={f.name} type="button" role="radio" aria-checked={active}
                onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, brand: { ...brandOf(d, about), fonts: { sans: f.sans, serif: f.serif } } } }))}
                className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5 text-start transition-colors", active ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong")}>
                <span className="text-[22px] leading-none tracking-tight" style={{ fontFamily: `var(--font-${f.sans})`, fontWeight: 650 }}>
                  Aa<span style={{ fontFamily: `var(--font-${f.serif === "playfair" ? "playfair" : "instrument-serif"})`, fontStyle: "italic", fontWeight: 400 }}> Aa</span>
                </span>
                <span className="text-xs text-muted">{f.name}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-subtle">{t("fontsHint")}</p>
      </Section>
    </div>
  );
}

/* ── Colours ─────────────────────────────────────────────────── */

export function ColoursPanel({ store, spec, about, projectId }: { store: StudioStore; spec: BannerSpec; about: About; projectId: string }) {
  const t = useTranslations("studio.colours");
  const palettes = PRESET_OPTIONS[spec.style]?.palettes ?? [];
  const cur = store.doc.paletteId;
  // Curated → spec.palette = its id (brand colours stay remembered); brand/custom → "brand" + generated palette.
  const setPalette = (id: string, palette?: BrandPalette, logo?: string) =>
    store.update((d) => {
      const own = id === "brand" || id === "custom";
      const prev = brandOf(d, about);
      return { ...d, paletteId: id, banner: { ...d.banner, palette: own ? "brand" : id, brand: { ...prev, palette: own ? palette : prev.palette, ...(logo ? { logo } : {}) } } };
    });
  const custom = spec.brand?.palette ?? { base: resolveTheme(spec).colors.baseTo, accent: resolveTheme(spec).colors.accent };
  const [draft, setDraft] = React.useState<BrandPalette>(custom);
  const gen = generateColors(draft);
  const adjustedAccent = gen.accent.toLowerCase() !== draft.accent.toLowerCase();
  const [url, setUrl] = React.useState("");
  const [busy, setBusy] = React.useState<"logo" | "url" | null>(null);
  const [brandErr, setBrandErr] = React.useState<string | null>(null);

  const fetchBrand = async (kind: "logo" | "url", body: FormData | { url: string }) => {
    setBusy(kind);
    setBrandErr(null);
    try {
      const r = await api<BrandPalette & { logo?: string }>("/api/brand", body instanceof FormData ? { method: "POST", body } : { method: "POST", json: body });
      setPalette("brand", { base: r.base, accent: r.accent }, r.logo);
      setDraft({ base: r.base, accent: r.accent });
    } catch (e) {
      setBrandErr(e instanceof ApiError ? e.message : t("brandFailed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <Section title={t("curated", { preset: themes[spec.style]?.name ?? "" })}>
        <div role="radiogroup" aria-label={t("curatedLabel")} className="grid grid-cols-2 gap-2">
          {palettes.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={cur === p.id} onClick={() => setPalette(p.id, p.palette)}
              className={cn("flex items-center gap-2.5 rounded-xl border p-2 text-start transition-colors", cur === p.id ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong")}>
              <span className="relative h-9 w-12 shrink-0 overflow-hidden rounded-md border border-line-strong" style={{ background: `linear-gradient(120deg, ${p.swatch[0]} 0%, ${p.swatch[0]} 55%, ${p.swatch[1]} 100%)` }} />
              <span className="text-xs font-medium">{p.name}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title={t("brand")} action={cur === "brand" && <Badge size="sm" tone="accent">{t("active")}</Badge>}>
        <p className="text-xs text-subtle">{brandErr ?? t("brandHint")}</p>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex">
            <input type="file" accept="image/png,image/jpeg,image/webp" className="peer sr-only" disabled={busy !== null}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) { const fd = new FormData(); fd.set("logo", f); fd.set("projectId", projectId); fetchBrand("logo", fd); } e.target.value = ""; }} />
            <span className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs font-medium hover:bg-hover peer-focus-visible:ring-4 peer-focus-visible:ring-ring/40", busy && "opacity-50")}>
              <ImagePlus className="size-3.5" />{busy === "logo" ? t("reading") : t("fromLogo")}
            </span>
          </label>
        </div>
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (url.trim()) fetchBrand("url", { url: url.trim() }); }}>
          <div className="relative flex-1">
            <Globe aria-hidden className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
            <Input aria-label={t("urlLabel")} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourcompany.com" className="h-8 ps-8 text-xs sm:text-xs" />
          </div>
          <Button type="submit" size="sm" variant="secondary" loading={busy === "url"} disabled={!url.trim()}>{t("fetch")}</Button>
        </form>
      </Section>
      <Section title={t("custom")} action={cur === "custom" && <Badge size="sm" tone="accent">{t("active")}</Badge>}>
        <div className="grid grid-cols-2 gap-2">
          {(["base", "accent"] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1.5">
              <Label htmlFor={`c-${k}`}>{t(k)}</Label>
              <div className="flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-sunken px-1.5">
                <input id={`c-${k}`} type="color" value={draft[k]} aria-label={t(k)}
                  onChange={(e) => { const next = { ...draft, [k]: e.target.value }; setDraft(next); setPalette("custom", next); }}
                  className="size-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
                <input value={draft[k]} aria-label={t("hex", { k: t(k) })} maxLength={7} spellCheck={false}
                  onChange={(e) => { const v = e.target.value; setDraft({ ...draft, [k]: v }); if (/^#[0-9a-f]{6}$/i.test(v)) setPalette("custom", { ...draft, [k]: v }); }}
                  className="w-full min-w-0 bg-transparent font-mono text-xs uppercase outline-none" />
              </div>
            </div>
          ))}
        </div>
        {cur === "custom" && adjustedAccent && (
          <Callout tone="info" title={t("adjustedTitle")}>
            <span className="flex items-center gap-2">
              <span className="size-3.5 rounded border border-line-strong" style={{ background: draft.accent }} />→
              <span className="size-3.5 rounded border border-line-strong" style={{ background: gen.accent }} />
              {t("adjusted", { ratio: gen.contrast })}
            </span>
          </Callout>
        )}
        <p className="text-xs text-subtle">{t("customHint")}</p>
      </Section>
    </div>
  );
}

/* ── Light ───────────────────────────────────────────────────── */

export function LightPanel({ store, spec }: { store: StudioStore; spec: BannerSpec }) {
  const t = useTranslations("studio.light");
  const theme = resolveTheme(spec);
  const R = theme.lighting;
  const colLeft = spec.photo ? 800 : 640;
  const base = resolveLighting(R, spec.lightSeed, { columnLeft: colLeft });
  const { lighting, adjusted } = adjustLighting(base, R, spec.light, { columnLeft: colLeft });
  const glow = spec.light?.glow ?? rangePos(R.glows[0].intensity, lighting.glows[0].intensity);
  const hero = lighting.streaks.find((s) => s.hero) ?? lighting.streaks[0];
  const angle = spec.light?.angle ?? rangePos(R.streaks.angle, hero.angle);
  const setLight = (patch: { glow?: number; angle?: number }, key: string) =>
    store.update((d) => ({ ...d, banner: { ...d.banner, light: { ...d.banner.light, ...patch } } }), key);
  return (
    <div>
      <Section title={t("seed")}>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, lightSeed: newLightSeed(), light: undefined } }))}><Shuffle />{t("shuffle")}</Button>
          <Button variant="ghost" disabled={spec.lightSeed === undefined && !spec.light} onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, lightSeed: undefined, light: undefined } }))}><RotateCcw />{t("reset")}</Button>
        </div>
        <p className="text-xs text-subtle">{spec.lightSeed !== undefined ? t("seedN", { seed: spec.lightSeed }) : t("canonical")}</p>
      </Section>
      <Section title={t("tune")}>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between"><Label>{t("glow")}</Label><span className="text-xs tabular-nums text-subtle">{Math.round(glow * 100)}%</span></div>
          <Slider aria-label={t("glow")} min={0} max={1} step={0.01} value={[glow]} onValueChange={([v]) => setLight({ glow: v }, "light-glow")} />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between"><Label>{t("angle")}</Label><span className="text-xs tabular-nums text-subtle">{Math.round(hero.angle)}°</span></div>
          <Slider aria-label={t("angle")} min={0} max={1} step={0.01} value={[angle]} onValueChange={([v]) => setLight({ angle: v }, "light-angle")} />
        </div>
        {adjusted && <Callout tone="info">{t("adjusted")}</Callout>}
        <p className="text-xs text-subtle">{t("rangesHint", { preset: theme.name })}</p>
      </Section>
    </div>
  );
}

/* ── Photo ───────────────────────────────────────────────────── */

export function PhotoPanel({ store, spec, projectId, photo, onPhoto }: {
  store: StudioStore; spec: BannerSpec; projectId: string; photo: PhotoAsset | null; onPhoto: (p: PhotoAsset | null) => void;
}) {
  const t = useTranslations("studio.photo");
  const [swap, setSwap] = React.useState(false);
  const [touch, setTouch] = React.useState(false);
  const adj = spec.photoAdjust ?? { dx: 0, dy: 0, zoom: 1 };
  const light = spec.photoLight ?? { relight: 1, rim: true };
  const p = photo?.processed;
  const setAdj = (patch: Partial<typeof adj>, key: string) => store.update((d) => ({ ...d, banner: { ...d.banner, photoAdjust: { ...adj, ...patch } } }), key);
  const setLight = (patch: Partial<typeof light>, key?: string) => store.update((d) => ({ ...d, banner: { ...d.banner, photoLight: { ...light, ...patch } } }), key);
  const applyPhoto = (ph: PhotoAsset | null) => {
    onPhoto(ph);
    if (ph?.processed) store.update((d) => ({ ...d, banner: { ...d.banner, photo: photoForSpec(ph), photoAdjust: undefined } }));
  };

  return (
    <div>
      {!p ? (
        <Section title={t("title")}>
          <p className="text-sm text-muted">{t("none")}</p>
          <Button variant="primary" onClick={() => setSwap(true)}><Upload />{t("add")}</Button>
        </Section>
      ) : (
        <>
          <Section title={t("title")} action={<Button size="sm" variant="ghost" onClick={() => setSwap(true)}><RefreshCw />{t("swap")}</Button>}>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.files.profile_400 ?? p.files.relit} alt={t("yours")} className="size-14 rounded-full border border-line-strong object-cover" />
              <div className="min-w-0 text-xs text-subtle">
                <p className="text-sm font-medium text-fg">{t("ready")}</p>
                <p>{t("facePx", { px: p.face?.sizePx ?? 0 })}{p.face?.upscaled ? ` · ${t("enhanced")}` : ""}</p>
              </div>
            </div>
            {p.warnings.map((w) => <Callout key={w.code} tone="warning">{w.message}</Callout>)}
            {!spec.photo && <Button variant="secondary" size="sm" onClick={() => applyPhoto(photo)}>{t("useOnBanner")}</Button>}
          </Section>
          <Section title={t("light")}>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between"><Label>{t("relight")}</Label><span className="text-xs tabular-nums text-subtle">{Math.round(light.relight * 100)}%</span></div>
              <Slider aria-label={t("relight")} min={0} max={1} step={0.01} value={[light.relight]} onValueChange={([v]) => setLight({ relight: v }, "relight")} />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="rim">{t("rim")}</Label>
              <Switch id="rim" checked={light.rim} disabled={!p.files.relit_norim} onCheckedChange={(v) => setLight({ rim: v })} />
            </div>
            {!p.files.relit_norim && <p className="text-xs text-subtle">{t("rimOld")}</p>}
          </Section>
          <Section title={t("position")} action={<Button size="sm" variant="ghost" disabled={adj.dx === 0 && adj.dy === 0 && adj.zoom === 1} onClick={() => setAdj({ dx: 0, dy: 0, zoom: 1 }, "reset")}><Undo2 />{t("ideal")}</Button>}>
            {([["zoom", 0.85, 1.2, 0.01], ["dx", -90, 90, 1], ["dy", -40, 60, 1]] as const).map(([k, min, max, step]) => (
              <div key={k} className="flex flex-col gap-2">
                <div className="flex items-center justify-between"><Label>{t(k)}</Label><span className="text-xs tabular-nums text-subtle">{k === "zoom" ? `${Math.round(adj.zoom * 100)}%` : `${adj[k]} px`}</span></div>
                <Slider aria-label={t(k)} min={min} max={max} step={step} value={[adj[k]]} onValueChange={([v]) => setAdj({ [k]: v }, `adj-${k}`)} />
              </div>
            ))}
            <p className="text-xs text-subtle">{t("positionHint")}</p>
          </Section>
          <Section title={t("touchup")}>
            <p className="text-xs text-subtle">{t("touchupHint")}</p>
            <Button variant="secondary" size="sm" className="self-start" disabled={!p.files.aligned} onClick={() => setTouch(true)}><Brush />{t("touchupOpen")}</Button>
            {photo?.touchedUp && <Badge size="sm" tone="success" className="self-start">{t("touched")}</Badge>}
          </Section>
          <Section title={t("remove")}>
            <Button variant="ghost" size="sm" className="self-start text-danger" onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, photo: undefined, photoAdjust: undefined, photoLight: undefined } }))}><Trash2 />{t("removeFromBanner")}</Button>
          </Section>
        </>
      )}
      <Dialog open={swap} onOpenChange={setSwap}>
        <DialogContent title={p ? t("swap") : t("add")} description={t("dialogHint")} className="max-w-3xl">
          <PhotoFlow projectId={projectId} photo={p ? null : photo} style={spec.style}
            onChange={(ph) => { if (ph?.processed) { applyPhoto(ph); setSwap(false); toast.success(t("swapped")); } else onPhoto(ph); }} />
        </DialogContent>
      </Dialog>
      {p && touch && <TouchUpDialog projectId={projectId} photo={photo!} onClose={() => setTouch(false)} onDone={(ph) => { applyPhoto(ph); setTouch(false); }} />}
    </div>
  );
}

/** Restore / erase brush on the cutout matte (applied server-side to every photo file). */
function TouchUpDialog({ projectId, photo, onClose, onDone }: { projectId: string; photo: PhotoAsset; onClose: () => void; onDone: (p: PhotoAsset) => void }) {
  const t = useTranslations("studio.photo");
  const p = photo.processed!;
  const view = React.useRef<HTMLCanvasElement>(null);
  const mask = React.useRef<HTMLCanvasElement | null>(null);
  const imgs = React.useRef<{ cut: HTMLImageElement; aligned: HTMLImageElement } | null>(null);
  const [mode, setMode] = React.useState<"erase" | "restore">("erase");
  const [size, setSize] = React.useState(40);
  const [ready, setReady] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const drawing = React.useRef(false);
  const W = p.canvas.width, H = p.canvas.height;

  const paint = React.useCallback(() => {
    const c = view.current, m = mask.current, im = imgs.current;
    if (!c || !m || !im) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, W, H);
    // Checkerboard = transparent
    for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) { g.fillStyle = ((x + y) / 32) % 2 ? "#2a2a2e" : "#1c1c1f"; g.fillRect(x, y, 32, 32); }
    const tmp = document.createElement("canvas");
    tmp.width = W; tmp.height = H;
    const tg = tmp.getContext("2d")!;
    tg.drawImage(im.aligned, 0, 0, W, H);
    tg.globalCompositeOperation = "destination-in";
    tg.drawImage(m, 0, 0);
    g.drawImage(tmp, 0, 0);
  }, [W, H]);

  React.useEffect(() => {
    const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = src; });
    Promise.all([load(p.files.cutout), load(p.files.aligned!)]).then(([cut, aligned]) => {
      imgs.current = { cut, aligned };
      const m = document.createElement("canvas");
      m.width = W; m.height = H;
      m.getContext("2d")!.drawImage(cut, 0, 0, W, H);
      mask.current = m;
      setReady(true);
      paint();
    }).catch(() => toast.error(t("touchupLoadFailed")));
  }, [p.files.cutout, p.files.aligned, W, H, paint, t]);

  const stroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = view.current!, m = mask.current;
    if (!m) return;
    const r = c.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    const g = m.getContext("2d")!;
    g.globalCompositeOperation = mode === "erase" ? "destination-out" : "source-over";
    const grad = g.createRadialGradient(x, y, 0, x, y, size);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.7, "rgba(255,255,255,0.9)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.fill();
    setDirty(true);
    paint();
  };

  const apply = async () => {
    if (!mask.current) return;
    setSaving(true);
    try {
      const blob = await new Promise<Blob>((res) => mask.current!.toBlob((b) => res(b!), "image/png"));
      const fd = new FormData();
      fd.set("mask", blob, "mask.png");
      const { photo: ph } = await api<{ photo: PhotoAsset }>(`/api/projects/${projectId}/photo/touchup`, { method: "POST", body: fd });
      onDone(ph);
      toast.success(t("touchupDone"));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : t("touchupFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t("touchup")} description={t("touchupDialogHint")} className="max-w-2xl">
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="relative mx-auto w-full max-w-[300px] overflow-hidden rounded-xl border border-line">
            <canvas ref={view} width={W} height={H} className={cn("block h-auto w-full touch-none", ready ? "cursor-crosshair" : "skeleton")}
              onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); stroke(e); }}
              onPointerMove={(e) => drawing.current && stroke(e)} onPointerUp={() => { drawing.current = false; }} />
          </div>
          <div className="flex flex-1 flex-col gap-4">
            <Segmented label={t("brush")} value={mode} onValueChange={setMode}
              options={[{ value: "erase", label: t("erase"), icon: <Eraser /> }, { value: "restore", label: t("restore"), icon: <Brush /> }]} />
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between"><Label>{t("brushSize")}</Label><span className="text-xs tabular-nums text-subtle">{size}px</span></div>
              <Slider aria-label={t("brushSize")} min={8} max={120} step={1} value={[size]} onValueChange={([v]) => setSize(v)} />
            </div>
            <p className="text-xs leading-relaxed text-subtle">{t("touchupHow")}</p>
            <Separator />
            <div className="mt-auto flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>{t("cancel")}</Button>
              <Button variant="primary" loading={saving} disabled={!dirty} onClick={apply}>{t("apply")}</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Profile photo artboard ─────────────────────────────────── */

export function ProfilePanel({ store, spec, onShowFrame, showFrame }: { store: StudioStore; spec: BannerSpec; onShowFrame: (v: boolean) => void; showFrame: boolean }) {
  const t = useTranslations("studio.profile");
  const art = store.doc.profile;
  const set = (patch: Partial<typeof art>, key?: string) => store.update((d) => ({ ...d, profile: { ...d.profile, ...patch } }), key);
  const canvas = typeof spec.photo === "object" ? spec.photo.canvas : undefined;
  const face = profileFaceBox(art, canvas);
  const inFrame = !!spec.photo && face.chin > PROFILE_FRAME_Y * 800;
  return (
    <div>
      <Section title={t("background")}>
        <Segmented label={t("background")} size="sm" value={art.background} onValueChange={(v) => set({ background: v })}
          options={[{ value: "gradient", label: t("gradient") }, { value: "solid", label: t("solid") }, { value: "blur", label: t("blur") }]} />
        {art.background === "blur" && typeof spec.photo === "object" && !spec.photo.files.aligned && <p className="text-xs text-subtle">{t("blurOld")}</p>}
      </Section>
      <Section title={t("framing")} action={<Button size="sm" variant="ghost" disabled={art.zoom === 1 && art.x === 0 && art.y === 0} onClick={() => set({ zoom: 1, x: 0, y: 0 })}><Undo2 />{t("ideal")}</Button>}>
        {([["zoom", 0.8, 1.5, 0.01], ["x", -20, 20, 0.5], ["y", -20, 20, 0.5]] as const).map(([k, min, max, step]) => (
          <div key={k} className="flex flex-col gap-2">
            <div className="flex items-center justify-between"><Label>{t(k)}</Label><span className="text-xs tabular-nums text-subtle">{k === "zoom" ? `${Math.round(art.zoom * 100)}%` : `${art[k]}%`}</span></div>
            <Slider aria-label={t(k)} min={min} max={max} step={step} value={[art[k]]} onValueChange={([v]) => set({ [k]: v }, `profile-${k}`)} />
          </div>
        ))}
        <p className="text-xs text-subtle">{t("hint")}</p>
        {inFrame && (
          <Callout tone="warning" title={t("frameTitle")} action={<Button size="sm" variant="secondary" onClick={() => set({ y: Math.max(-20, art.y - ((face.chin - PROFILE_FRAME_Y * 800) / 800) * 100 - 1), zoom: Math.min(art.zoom, 1.1) })}>{t("fix")}</Button>}>
            {t("frameBody")}
          </Callout>
        )}
        <div className="flex items-center justify-between">
          <Label htmlFor="frame">{t("showFrame")}</Label>
          <Switch id="frame" checked={showFrame} onCheckedChange={onShowFrame} />
        </div>
      </Section>
      <Section title={t("ring")}>
        <div className="flex items-center justify-between">
          <Label htmlFor="ring">{t("ringLabel")}</Label>
          <Switch id="ring" checked={art.ring} onCheckedChange={(v) => set({ ring: v })} />
        </div>
        <p className="text-xs text-subtle">{t("ringHint")}</p>
      </Section>
    </div>
  );
}

/* ── Featured cards & posts ─────────────────────────────────── */

export function KitPanel({ store, board }: { store: StudioStore; board: "featured" | "posts" }) {
  const t = useTranslations("studio.kit");
  if (board === "featured") {
    return (
      <div>
        {store.doc.featured.map((c, i) => {
          const set = (patch: Partial<typeof c>, key?: string) => store.update((d) => ({ ...d, featured: d.featured.map((x, k) => (k === i ? { ...x, ...patch } : x)) }), key);
          return (
            <Section key={c.id} title={t("card", { n: i + 1 })}>
              <Segmented label={t("type")} size="sm" value={c.kind} onValueChange={(v) => set({ kind: v })}
                options={[{ value: "call", label: t("call") }, { value: "service", label: t("service") }, { value: "testimonial", label: t("testimonial") }]} />
              <Field label={t("kicker")}><Input value={c.kicker} maxLength={LIMITS.featuredKicker} onChange={(e) => set({ kicker: e.target.value }, `f${i}k`)} /></Field>
              <Field label={t("title")} hint={t("starsHint")} counter={{ value: c.title.length, max: LIMITS.featuredTitle }}>
                <Textarea rows={2} value={c.title} maxLength={LIMITS.featuredTitle} onChange={(e) => set({ title: e.target.value }, `f${i}t`)} />
              </Field>
              {c.kind !== "testimonial" && (
                <Field label={t("body")} counter={{ value: c.body.length, max: LIMITS.featuredBody }}>
                  <Textarea rows={2} value={c.body} maxLength={LIMITS.featuredBody} onChange={(e) => set({ body: e.target.value }, `f${i}b`)} />
                </Field>
              )}
              <Field label={c.kind === "testimonial" ? t("author") : t("cta")}><Input value={c.cta} maxLength={LIMITS.featuredCta} onChange={(e) => set({ cta: e.target.value }, `f${i}c`)} /></Field>
            </Section>
          );
        })}
      </div>
    );
  }
  return (
    <div>
      {store.doc.posts.map((c, i) => {
        const set = (patch: Partial<typeof c>, key?: string) => store.update((d) => ({ ...d, posts: d.posts.map((x, k) => (k === i ? { ...x, ...patch } : x)) }), key);
        return (
          <Section key={c.id} title={t("post", { n: i + 1 })}>
            <Segmented label={t("type")} size="sm" value={c.kind} onValueChange={(v) => set({ kind: v })}
              options={[{ value: "quote", label: t("quote") }, { value: "tip", label: t("tip") }]} />
            <Field label={t("kicker")}><Input value={c.kicker} maxLength={LIMITS.postKicker} onChange={(e) => set({ kicker: e.target.value }, `p${i}k`)} /></Field>
            <Field label={t("text")} hint={t("starsHint")} counter={{ value: c.text.length, max: LIMITS.postText }}>
              <Textarea rows={4} value={c.text} maxLength={LIMITS.postText} onChange={(e) => set({ text: e.target.value }, `p${i}t`)} />
            </Field>
            <Field label={t("footer")}><Input value={c.footer} maxLength={LIMITS.postFooter} onChange={(e) => set({ footer: e.target.value }, `p${i}f`)} /></Field>
          </Section>
        );
      })}
    </div>
  );
}
