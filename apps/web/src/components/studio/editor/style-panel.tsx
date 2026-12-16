"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Dices, RotateCcw, Sparkles } from "lucide-react";
import {
  DECOR_KEYS, FONTS, getPack, isDecorOn, rawContent, SANS_FONT_IDS, SERIF_FONT_IDS, USER_LAYOUTS,
  type BannerSpec, type DecorKey, type FontId, type Voice,
} from "@banner/templates";
import { Button } from "@/components/ui/button";
import { Segmented, Slider, Switch } from "@/components/ui/primitives";
import type { About } from "@/lib/studio/types";
import { matchesMood, MOOD_FILTERS, rankStyles, recommendedStyle, surprise, type MoodFilter } from "@/lib/studio/styles";
import { cn } from "@/lib/utils";
import { brandOf, Mini, Section } from "./panels";
import type { StudioStore } from "./store";

type Mode = "simple" | "advanced";
const MODE_KEY = "studio:style-mode";

/** Simple = named choices only (style, layout, voice, details). Advanced adds fonts, sizes, density. */
function useMode(): [Mode, (m: Mode) => void] {
  const [mode, setMode] = React.useState<Mode>("simple");
  React.useEffect(() => { if (localStorage.getItem(MODE_KEY) === "advanced") setMode("advanced"); }, []);
  return [mode, (m) => { setMode(m); localStorage.setItem(MODE_KEY, m); }];
}

export function StylePanel({ store, spec, about }: { store: StudioStore; spec: BannerSpec; about: About }) {
  const t = useTranslations("studio.style");
  const tm = useTranslations("landing.styles.moods");
  const lang = useLocale() === "fr" ? "fr" : "en";
  const [mode, setMode] = useMode();
  const [mood, setMood] = React.useState<MoodFilter>("all");
  const pack = getPack(spec.style);
  const rec = recommendedStyle(about.industry);
  const styles = rankStyles(about.industry).filter((p) => matchesMood(p, mood) || p.id === spec.style);
  const ownColours = store.doc.paletteId === "brand" || store.doc.paletteId === "custom";

  /** Switching style keeps the content AND the user's own colours; curated palettes belong to a style. */
  const setStyle = (id: string, extra?: { palette?: string; voice?: Voice["id"]; lightSeed?: number }) =>
    store.update((d) => {
      const keep = d.paletteId === "brand" || d.paletteId === "custom";
      const next = getPack(id);
      const palette = extra?.palette && !keep ? extra.palette : keep ? "brand" : next.palettes[0].id;
      const brand = d.banner.brand ? { ...d.banner.brand, palette: keep ? d.banner.brand.palette : undefined, fonts: undefined } : undefined;
      return {
        ...d, paletteId: keep ? d.paletteId : palette,
        banner: {
          ...d.banner, style: id, palette: keep ? "brand" : palette === next.palettes[0].id ? undefined : palette,
          voice: extra?.voice, fonts: undefined, brand,
          ...(extra?.lightSeed !== undefined ? { lightSeed: extra.lightSeed, light: undefined } : {}),
        },
      };
    }, "style");
  const setBanner = (patch: Partial<BannerSpec>, key?: string) => store.update((d) => ({ ...d, banner: { ...d.banner, ...patch } }), key);

  const voice = spec.voice ?? pack.voices[0].id;
  const fontsOverridden = !!(spec.fonts?.sans || spec.fonts?.serif || spec.brand?.fonts);
  const content = rawContent(spec);
  const has: Record<DecorKey, boolean> = {
    logos: !!content.logos?.length, avatars: !!content.avatars, stats: !!content.stats?.length,
    chips: spec.chips.length > 0, quote: !!spec.quote?.trim(), cta: !!spec.cta?.trim(), special: !!pack.decor.specials.length,
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <Segmented<Mode> size="sm" value={mode} onValueChange={setMode} label={t("mode")}
          options={[{ value: "simple", label: t("simple") }, { value: "advanced", label: t("advanced") }]} />
        <Button size="sm" variant="secondary" data-testid="surprise"
          onClick={() => { const s = surprise(spec.style); setStyle(s.style, s); }}>
          <Dices />{t("surprise")}
        </Button>
      </div>

      <Section title={t("preset")}>
        <div role="group" aria-label={t("moodFilter")} className="flex flex-wrap gap-1">
          {MOOD_FILTERS.map((m) => (
            <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)}
              className={cn("h-7 shrink-0 rounded-full border px-2.5 text-xs font-medium transition-colors",
                mood === m ? "border-transparent bg-fg text-bg" : "border-line text-muted hover:text-fg")}>
              {tm(m)}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label={t("preset")} className="grid grid-cols-2 gap-2">
          {styles.map((p) => {
            const active = spec.style === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={active} onClick={() => !active && setStyle(p.id)}
                data-testid={`style-${p.id}`} title={p.tagline[lang]}
                className={cn("rounded-xl border p-1 text-start transition-colors", active ? "border-accent shadow-[0_0_0_2px_var(--ring)]" : "border-line hover:border-line-strong")}>
                <Mini spec={{ ...spec, style: p.id, palette: ownColours ? spec.palette : undefined, voice: undefined, fonts: undefined }} />
                <span className="flex items-center gap-1 px-1 pb-0.5 pt-1.5">
                  <span className="truncate text-xs font-medium">{p.name}</span>
                  {p.id === rec && <Sparkles aria-label={t("recommended")} className="size-3 shrink-0 text-accent-ink" />}
                </span>
              </button>
            );
          })}
        </div>
        {rec === spec.style
          ? <p className="flex items-center gap-1.5 text-xs text-subtle"><Sparkles className="size-3 text-accent-ink" />{t("recommendedNote")}</p>
          : <p className="text-xs text-subtle">{pack.tagline[lang]}</p>}
      </Section>

      <Section title={t("layout")}>
        <div role="radiogroup" aria-label={t("layout")} className="grid grid-cols-3 gap-2">
          {USER_LAYOUTS.map((l) => {
            const active = (spec.layout ?? "text-right-photo-left") === l;
            return (
              <button key={l} type="button" role="radio" aria-checked={active} onClick={() => setBanner({ layout: l }, "layout")}
                data-testid={`layout-${l}`}
                className={cn("rounded-xl border p-1 text-start transition-colors", active ? "border-accent shadow-[0_0_0_2px_var(--ring)]" : "border-line hover:border-line-strong")}>
                <Mini spec={{ ...spec, layout: l }} />
                <span className="block px-0.5 pt-1.5 text-xs font-medium">{t(`layouts.${l}`)}</span>
              </button>
            );
          })}
        </div>
        {spec.layout === "text-center" && spec.photo && <p className="text-xs text-subtle">{t("centredNoPhoto")}</p>}
      </Section>

      <Section title={t("voice")} action={fontsOverridden && (
        <Button size="sm" variant="ghost" onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, fonts: undefined, brand: d.banner.brand ? { ...d.banner.brand, fonts: undefined } : undefined } }), "voice")}>
          <RotateCcw />{t("resetFonts")}
        </Button>
      )}>
        <div role="radiogroup" aria-label={t("voice")} className="flex flex-col gap-1.5">
          {pack.voices.map((v) => {
            const active = !fontsOverridden && voice === v.id;
            return (
              <button key={v.id} type="button" role="radio" aria-checked={active} data-testid={`voice-${v.id}`}
                onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, voice: v.id, fonts: undefined, brand: d.banner.brand ? { ...d.banner.brand, fonts: undefined } : undefined } }), "voice")}
                className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5 text-start transition-colors", active ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong")}>
                <VoiceSample v={v} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[13px] font-medium">{t(`voices.${v.id}`)}</span>
                  <span className="truncate text-xs text-subtle">{t(`voicesHint.${v.id}`)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      {mode === "advanced" && (
        <Section title={t("fonts")}>
          <FontSelect label={t("headlineFont")} ids={SANS_FONT_IDS} value={spec.fonts?.sans ?? (voiceOf(pack, voice).display ?? voiceOf(pack, voice).sans)}
            onChange={(id) => setBanner({ fonts: { ...spec.fonts, sans: id as never } }, "fonts")} />
          <FontSelect label={t("accentFont")} ids={SERIF_FONT_IDS} value={spec.fonts?.serif ?? voiceOf(pack, voice).serif}
            onChange={(id) => setBanner({ fonts: { ...spec.fonts, serif: id as never } }, "fonts")} />
          <p className="text-xs text-subtle">{t("fontsHint")}</p>
          <SliderRow label={t("headlineSize")} value={spec.headlineScale ?? 1} min={0.8} max={1.2} step={0.02}
            format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setBanner({ headlineScale: Math.round(v * 100) / 100 }, "headline-scale")} />
          <SliderRow label={t("spacing")} value={spec.spacing ?? 1} min={0.75} max={1.3} step={0.05}
            format={(v) => t(v < 0.95 ? "spacingTight" : v > 1.05 ? "spacingAiry" : "spacingDefault")} onChange={(v) => setBanner({ spacing: Math.round(v * 100) / 100 }, "spacing")} />
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium">{t("chipsShown")}</span>
            <Segmented<string> size="sm" value={String(spec.maxChips ?? 3)} onValueChange={(v) => setBanner({ maxChips: Number(v) }, "max-chips")} label={t("chipsShown")}
              options={["0", "1", "2", "3"].map((n) => ({ value: n, label: n }))} />
          </div>
        </Section>
      )}

      <Section title={t("details")}>
        <ul className="flex flex-col gap-1">
          {DECOR_KEYS.map((k) => {
            const on = isDecorOn(spec, k);
            const label = k === "special" ? t(`special.${pack.decor.specials[0] ?? "none"}`) : t(`decor.${k}`);
            return (
              <li key={k} className="flex items-center justify-between gap-3 py-1">
                <span className="flex min-w-0 flex-col">
                  <span className={cn("text-[13px]", has[k] ? "text-fg" : "text-subtle")}>{label}</span>
                  {!has[k] && <span className="text-xs text-subtle">{t("decorEmpty")}</span>}
                </span>
                <Switch checked={has[k] && on} disabled={!has[k]} aria-label={label} data-testid={`decor-${k}`}
                  onCheckedChange={(v) => setBanner({ decor: { ...spec.decor, [k]: v } }, `decor-${k}`)} />
              </li>
            );
          })}
        </ul>
        {mode === "advanced" && isDecorOn(spec, "special") && (
          <SliderRow label={t("intensity")} value={spec.decor?.intensity ?? 0.7} min={0} max={1} step={0.05}
            format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setBanner({ decor: { ...spec.decor, intensity: v } }, "decor-intensity")} />
        )}
      </Section>
    </div>
  );
}

const voiceOf = (pack: ReturnType<typeof getPack>, id: string) => pack.voices.find((v) => v.id === id) ?? pack.voices[0];

/** "Aa Aa" set in the voice's own faces: headline face + its accent treatment. */
function VoiceSample({ v }: { v: Voice }) {
  const head = FONTS[v.display ?? v.sans];
  const acc = FONTS[v.serif];
  const colour = v.accent === "colour";
  return (
    <span aria-hidden className="w-16 shrink-0 text-[22px] leading-none tracking-tight" style={{ fontFamily: `var(${head.cssVar})`, fontWeight: Math.min(v.weight, 800), textTransform: v.uppercase ? "uppercase" : undefined }}>
      Aa<span style={colour ? { color: "var(--accent-ink)" } : { fontFamily: `var(${acc.cssVar})`, fontStyle: "italic", fontWeight: 400 }}> Aa</span>
    </span>
  );
}

function FontSelect({ label, ids, value, onChange }: { label: string; ids: readonly FontId[]; value: string; onChange: (id: string) => void }) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-lg border border-line-strong bg-sunken px-2.5 text-sm text-fg focus-visible:border-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40">
        {ids.map((f) => <option key={f} value={f} style={{ fontFamily: `var(${FONTS[f].cssVar})` }}>{FONTS[f].label}</option>)}
      </select>
    </div>
  );
}

function SliderRow({ label, value, min, max, step, format, onChange }: {
  label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between"><span className="text-[13px] font-medium">{label}</span><span className="text-xs tabular-nums text-subtle">{format(value)}</span></div>
      <Slider aria-label={label} min={min} max={max} step={step} value={[value]} onValueChange={([v]) => onChange(v)} />
    </div>
  );
}

export { brandOf };
