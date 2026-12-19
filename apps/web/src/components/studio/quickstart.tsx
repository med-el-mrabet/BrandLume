"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Check, ClipboardPaste, Dices, FileText, Globe, ImagePlus, PencilLine, RefreshCw, Shuffle, Sparkles, Upload, Wand2,
} from "lucide-react";
import { BannerSpec as BannerSpecSchema, getPack, newLightSeed, PRESET_OPTIONS, STYLE_PACKS, type BannerSpec, type BannerSpecInput, type BrandPalette, type HeadlinePart } from "@banner/templates";
import { useSearchParams } from "next/navigation";
import { matchesMood, MOOD_FILTERS, rankStyles, recommendedStyle, surprise, type MoodFilter } from "@/lib/studio/styles";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Textarea } from "@/components/ui/field";
import { Badge, Callout, Card, Skeleton } from "@/components/ui/surfaces";
import { Progress, Segmented, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { api, ApiError, streamSSE } from "@/lib/studio/client";
import { buildDoc, placeholderAbout, quickSpec } from "@/lib/studio/doc";
import { INDUSTRIES, type About, type PhotoAsset, type ProjectDTO, type VariantDTO } from "@/lib/studio/types";
import type { Copy } from "@banner/art-director";
import { cn, EASE_OUT } from "@/lib/utils";
import { PhotoFlow } from "./photo-flow";
import { Dropzone, FitBanner, TagInput } from "./shared";
import { StudioTopBar } from "./topbar";
import { ProjectGone } from "./project-gone";

type Step = "about" | "photo" | "style" | "results";
const STEPS: Step[] = ["about", "photo", "style"];


export type Look = { key: string; style: string; paletteId: string; name: string; palette?: BrandPalette; logo?: string };

export function looksFor(brand: (BrandPalette & { logo?: string }) | null): Look[] {
  return Object.keys(PRESET_OPTIONS).flatMap((style) => [
    ...(brand ? [{ key: `${style}:brand`, style, paletteId: "brand", name: "brand", palette: { base: brand.base, accent: brand.accent }, logo: brand.logo }] : []),
    ...PRESET_OPTIONS[style].palettes.map((p) => ({ key: `${style}:${p.id}`, style, paletteId: p.id, name: p.name, palette: p.palette })),
  ]);
}

export function lookSpec(about: About, look: Look, photo: PhotoAsset | null, headline?: HeadlinePart[]): BannerSpec {
  const base = quickSpec(about, look.style, photo, headline);
  return look.palette ? { ...base, palette: "brand", brand: { name: about.name || "Me", palette: look.palette, required: [] } } : { ...base, palette: look.paletteId };
}

export function QuickStart({ project: initial }: { project: ProjectDTO }) {
  const t = useTranslations("start");
  const locale = useLocale();
  const router = useRouter();
  const [project, setProject] = React.useState(initial);
  const [step, setStep] = React.useState<Step>(initial.variants?.length ? "results" : initial.about ? (initial.photo?.processed ? "style" : "photo") : "about");
  const [about, setAbout] = React.useState<About>(initial.about ?? { ...placeholderAbout(locale === "fr" ? "fr" : "en"), name: "", role: "", audience: "", value: "", skills: [] });
  const [copy, setCopy] = React.useState<{ copy: Copy; headlines: HeadlinePart[][]; usedModel: boolean } | null>(null);
  const [look, setLook] = React.useState<Look | null>(null);
  const [brand, setBrand] = React.useState<(BrandPalette & { logo?: string }) | null>(null);
  const [photoBusy, setPhotoBusy] = React.useState(false);
  const copyReq = React.useRef<Promise<unknown> | null>(null);
  // The project was deleted elsewhere (another tab, My designs): a designed dead-end-free state.
  const [gone, setGone] = React.useState(false);
  const isGone = (e: unknown) => e instanceof ApiError && e.status === 404;

  // A style chosen on the landing ("Use this style" → ?style=) wins over the recommendation.
  const params = useSearchParams();
  const wanted = params.get("style");
  const recommended = recommendedStyle(about.industry);
  const startStyle = wanted && STYLE_PACKS.some((p) => p.id === wanted) ? wanted : recommended;
  const previewLook: Look = look ?? looksFor(null).find((l) => l.style === startStyle)!;
  const headline = copy?.headlines[0];

  const saveAbout = async (a: About) => {
    setAbout(a);
    const { project: p } = await api<{ project: ProjectDTO }>(`/api/projects/${project.id}`, {
      method: "PATCH", json: { about: a, ...(a.name && project.name === "Untitled banner" ? { name: a.name } : {}) },
    }).catch((e) => { if (isGone(e)) setGone(true); throw e; });
    setProject(p);
    // Prefetch AI copy in the background: ready by the time the gallery opens.
    copyReq.current = api<{ copy: Copy; headlines: HeadlinePart[][]; usedModel: boolean }>(`/api/projects/${project.id}/copy`, { method: "POST", json: { about: a, style: startStyle } })
      .then(setCopy).catch(() => undefined);
  };

  React.useEffect(() => {
    if (initial.about && !copy && !copyReq.current) {
      copyReq.current = api<{ copy: Copy; headlines: HeadlinePart[][]; usedModel: boolean }>(`/api/projects/${initial.id}/copy`, { method: "POST", json: {} })
        .then(setCopy).catch(() => undefined);
    }
  }, [initial, copy]);

  const stepIndex = STEPS.indexOf(step === "results" ? "style" : step);
  if (gone) return <ProjectGone />;

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <StudioTopBar projectName={project.name} center={
        <ol className="hidden items-center gap-1 md:flex" aria-label={t("progress")}>
          {STEPS.map((s, i) => {
            const done = i < stepIndex;
            const current = i === stepIndex;
            return (
              <li key={s} className="flex items-center gap-1">
                {i > 0 && <span aria-hidden className="mx-1 h-px w-6 bg-line-strong" />}
                <button type="button" disabled={!done} onClick={() => setStep(s)} aria-current={current ? "step" : undefined}
                  className={cn("inline-flex h-8 items-center gap-2 rounded-full px-3 text-[13px] font-medium transition-colors",
                    current ? "bg-elevated text-fg shadow-[0_0_0_1px_var(--line-strong)]" : done ? "text-muted hover:text-fg" : "text-subtle")}>
                  <span className={cn("grid size-5 place-items-center rounded-full text-2xs", done ? "bg-success/15 text-success" : current ? "bg-accent text-on-accent" : "border border-line-strong")}>
                    {done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
                  </span>
                  {t(`steps.${s}`)}
                </button>
              </li>
            );
          })}
        </ol>
      } />
      <div className="border-b border-line px-4 py-2 md:hidden">
        <Progress value={((stepIndex + 1) / STEPS.length) * 100} label={t("progress")} />
        <p className="mt-1.5 text-xs text-subtle">{t("stepOf", { n: stepIndex + 1, total: STEPS.length })} · {t(`steps.${STEPS[stepIndex]}`)}</p>
      </div>

      {project.photo?.sample && step !== "results" && (
        <div className="border-b border-line bg-accent-soft/50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
            <p className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-fg"><Sparkles className="size-4 shrink-0 text-accent-ink" />{t("demo.bar", { name: about.name })}</p>
            <div className="flex gap-2">
              {step !== "about" && <Button size="sm" variant="ghost" onClick={() => setStep("about")}>{t("demo.details")}</Button>}
              {step !== "photo" && <Button size="sm" variant="secondary" onClick={() => setStep("photo")}><Upload />{t("demo.photo")}</Button>}
            </div>
          </div>
        </div>
      )}

      <main id="main" className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2, ease: EASE_OUT }}>
            {step === "about" && (
              <TwoCol preview={<PreviewCard spec={lookSpec(about, previewLook, project.photo, headline)} name={about.name} />}>
                <AboutStep projectId={project.id} about={about} onChange={setAbout}
                  onSkip={async () => { await saveAbout(placeholderAbout(locale === "fr" ? "fr" : "en")); setStep("photo"); }}
                  onNext={async (a) => { await saveAbout(a); setStep("photo"); }} />
              </TwoCol>
            )}
            {step === "photo" && (
              <TwoCol preview={<PreviewCard spec={lookSpec(about, previewLook, project.photo, headline)} busy={photoBusy} name={about.name} />}>
                <StepHeading title={t.rich("photo.title", { em })} lede={t("photo.lede")} />
                <div className="mt-8">
                  <PhotoFlow projectId={project.id} photo={project.photo} style={previewLook.style}
                    onChange={(p) => setProject((x) => ({ ...x, photo: p }))}
                    onPhase={(ph) => setPhotoBusy(ph === "uploading" || ph === "processing")} />
                </div>
                <StepFooter onBack={() => setStep("about")} backLabel={t("back")}
                  secondary={project.photo?.processed ? undefined : <Button variant="ghost" onClick={() => setStep("style")}>{photoBusy ? t("photo.continueWhile") : t("photo.skip")}</Button>}
                  primary={project.photo?.processed ? <Button variant="primary" onClick={() => setStep("style")}>{t("continue")}<ArrowRight className="rtl:-scale-x-100" /></Button> : null} />
              </TwoCol>
            )}
            {step === "style" && (
              <StyleStep projectId={project.id} about={about} photo={project.photo} headline={headline} recommended={recommended} initialStyle={startStyle}
                look={look} onLook={setLook} brand={brand} onBrand={setBrand} copyReady={!!copy}
                onBack={() => setStep("photo")} onGenerate={() => setStep("results")} />
            )}
            {step === "results" && (
              <ResultsStep project={project} about={about} look={look ?? previewLook} copy={copy?.copy} usedModel={copy?.usedModel}
                onBack={() => setStep("style")} onGone={() => setGone(true)}
                onUse={async (v, headlines) => {
                  const doc = buildDoc(about, v.spec, headlines ?? copy?.headlines, (look ?? previewLook).paletteId);
                  if (brand?.logo && (look ?? previewLook).paletteId === "brand") doc.banner = { ...doc.banner, brand: { ...doc.banner.brand!, logo: brand.logo } };
                  await api(`/api/projects/${project.id}`, { method: "PATCH", json: { doc, stage: "studio" } })
                    .catch((e) => { if (isGone(e)) setGone(true); throw e; });
                  router.push(`/studio/${project.id}`);
                }} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

const em = (chunks: React.ReactNode) => <em className="accent-serif not-italic">{chunks}</em>;

/**
 * A rendered banner PNG (2×, ~2 MB). While it loads, the SAME spec is drawn live underneath (or a
 * skeleton without one), so the card is never empty and the PNG swaps in without a visible change.
 */
function LoadingImage({ src, alt, spec }: { src: string; alt: string; spec?: BannerSpecInput }) {
  const [loaded, setLoaded] = React.useState(false);
  const live = React.useMemo(() => { try { return spec ? BannerSpecSchema.parse(spec) : null; } catch { return null; } }, [spec]);
  return (
    <div className="relative aspect-[4/1] w-full overflow-hidden rounded-lg bg-sunken">
      {!loaded && (live ? <div aria-hidden className="absolute inset-0"><FitBanner spec={live} rounded={false} /></div> : <Skeleton className="absolute inset-0 rounded-none" />)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} decoding="async" onLoad={() => setLoaded(true)} ref={(el) => { if (el?.complete && el.naturalWidth) setLoaded(true); }}
        className={cn("relative size-full transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

function TwoCol({ children, preview }: { children: React.ReactNode; preview: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 sm:px-6 md:py-12 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-14">
      <div className="min-w-0">{children}</div>
      <aside className="hidden lg:block">
        <div className="sticky top-24">{preview}</div>
      </aside>
    </div>
  );
}

function StepHeading({ title, lede }: { title: React.ReactNode; lede: string }) {
  return (
    <div>
      <h1 className="text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)] font-semibold leading-tight tracking-[-0.03em] text-balance">{title}</h1>
      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{lede}</p>
    </div>
  );
}

function StepFooter({ onBack, backLabel, primary, secondary }: { onBack?: () => void; backLabel: string; primary?: React.ReactNode; secondary?: React.ReactNode }) {
  return (
    <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
      {onBack && <Button variant="ghost" onClick={onBack}><ArrowLeft className="rtl:-scale-x-100" />{backLabel}</Button>}
      <div className="ms-auto flex flex-wrap items-center gap-2">{secondary}{primary}</div>
    </div>
  );
}

function PreviewCard({ spec, busy, name }: { spec: BannerSpec; busy?: boolean; name?: string }) {
  const t = useTranslations("start");
  const ph = spec.photo;
  // A ready profile crop fills the circle; a bare cutout is zoomed to the face.
  const profile = ph && typeof ph !== "string" ? ph.files.profile_400 : undefined;
  const avatar = !ph ? null : typeof ph === "string" ? ph : profile ?? ph.files.cutout;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="text-xs font-medium text-muted">{t("preview.title")}</span>
        <Badge size="sm" tone={busy ? "accent" : "neutral"}>{busy ? t("preview.photoComing") : t("preview.live")}</Badge>
      </div>
      <div className="p-4">
        <FitBanner spec={spec} />
        <div className="mt-4 flex items-center gap-3">
          <span className="relative size-10 shrink-0 overflow-hidden rounded-full border border-line-strong bg-elevated">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {avatar && <img src={avatar} alt="" className={profile ? "size-full object-cover" : "absolute inset-x-0 top-[-6%] mx-auto h-[150%] w-auto max-w-none"} />}
          </span>
          {name ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-subtle">{spec.eyebrow}</p>
            </div>
          ) : (
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-2.5 w-28 rounded-full bg-press" />
              <div className="h-2 w-44 rounded-full bg-hover" />
            </div>
          )}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-subtle">{t("preview.hint")}</p>
      </div>
    </Card>
  );
}

/* ── Step 1 · About you ──────────────────────────────────────── */

function AboutStep({ projectId, about, onChange, onNext, onSkip }: {
  projectId: string; about: About; onChange: (a: About) => void; onNext: (a: About) => Promise<void>; onSkip: () => Promise<void>;
}) {
  const t = useTranslations("start.about");
  const ti = useTranslations("industries");
  const [mode, setMode] = React.useState("form");
  const [paste, setPaste] = React.useState("");
  const [busy, setBusy] = React.useState<"paste" | "pdf" | "next" | "skip" | null>(null);
  const [errors, setErrors] = React.useState<Partial<Record<keyof About, string>>>({});
  const [prefillError, setPrefillError] = React.useState<string | null>(null);
  const set = <K extends keyof About>(k: K, v: About[K]) => onChange({ ...about, [k]: v });

  const prefill = async (kind: "paste" | "pdf", body: FormData | { text: string }) => {
    setBusy(kind);
    setPrefillError(null);
    try {
      const res = await api<{ about: Partial<About>; usedModel: boolean }>(`/api/projects/${projectId}/prefill`, body instanceof FormData ? { method: "POST", body } : { method: "POST", json: body });
      const merged: About = { ...about };
      for (const [k, v] of Object.entries(res.about)) if (v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)) (merged as Record<string, unknown>)[k] = v;
      onChange(merged);
      setMode("form");
      toast.success(t("prefilled"), { description: res.usedModel ? t("prefilledModel") : t("prefilledRules") });
    } catch (e) {
      setPrefillError(e instanceof ApiError ? e.message : t("prefillFailed"));
    } finally {
      setBusy(null);
    }
  };

  const next = async () => {
    const errs: typeof errors = {};
    if (!about.name.trim()) errs.name = t("errName");
    if (!about.role.trim()) errs.role = t("errRole");
    setErrors(errs);
    // Errors live on the form: show it, and focus the first problem.
    if (Object.keys(errs).length) {
      setMode("form");
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    setBusy("next");
    try { await onNext(about); } catch (e) { toast.error(e instanceof ApiError ? e.message : t("saveFailed")); } finally { setBusy(null); }
  };

  return (
    <div>
      <StepHeading title={t.rich("title", { em })} lede={t("lede")} />
      <Tabs value={mode} onValueChange={setMode} className="mt-8">
        <TabsList aria-label={t("modeLabel")}>
          <TabsTrigger value="form"><PencilLine />{t("modeForm")}</TabsTrigger>
          <TabsTrigger value="paste"><ClipboardPaste />{t("modePaste")}</TabsTrigger>
          <TabsTrigger value="pdf"><FileText />{t("modePdf")}</TabsTrigger>
        </TabsList>

        <TabsContent value="paste" className="mt-6">
          <Field label={t("pasteLabel")} hint={t("pasteHint")} counter={{ value: paste.length, max: 6000 }}>
            <Textarea value={paste} onChange={(e) => setPaste(e.target.value.slice(0, 6000))} rows={8} placeholder={t("pastePlaceholder")} />
          </Field>
          {prefillError && <Callout tone="danger" className="mt-4" title={t("prefillErrorTitle")}>{prefillError}</Callout>}
          <Button className="mt-4" variant="primary" loading={busy === "paste"} disabled={paste.trim().length < 20}
            onClick={() => prefill("paste", { text: paste })}><Wand2 />{t("pasteAction")}</Button>
        </TabsContent>

        <TabsContent value="pdf" className="mt-6">
          <Dropzone accept="application/pdf" icon={<FileText />} title={busy === "pdf" ? t("pdfReading") : t("pdfTitle")} hint={t("pdfHint")} disabled={busy === "pdf"}
            onFile={(f) => { const fd = new FormData(); fd.set("pdf", f); prefill("pdf", fd); }} />
          {busy === "pdf" && <Progress className="mt-4" value={66} label={t("pdfReading")} />}
          {prefillError && <Callout tone="danger" className="mt-4" title={t("prefillErrorTitle")}>{prefillError}</Callout>}
          <p className="mt-4 text-xs leading-relaxed text-subtle">{t("pdfPrivacy")}</p>
        </TabsContent>

        <TabsContent value="form" className="mt-6">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
            <Field label={t("name")} error={errors.name}>
              <Input value={about.name} autoComplete="name" onChange={(e) => set("name", e.target.value.slice(0, 60))} placeholder={t("namePh")} />
            </Field>
            <Field label={t("role")} error={errors.role} counter={about.role.length > 45 ? { value: about.role.length, max: 60 } : undefined}>
              <Input value={about.role} autoComplete="organization-title" onChange={(e) => set("role", e.target.value.slice(0, 60))} placeholder={t("rolePh")} />
            </Field>
            <Field label={t("company")} optional optionalLabel={t("optional")}>
              <Input value={about.company} autoComplete="organization" onChange={(e) => set("company", e.target.value.slice(0, 60))} placeholder={t("companyPh")} />
            </Field>
            <Field label={t("audience")} hint={t("audienceHint")}>
              <Input value={about.audience} onChange={(e) => set("audience", e.target.value.slice(0, 60))} placeholder={t("audiencePh")} />
            </Field>
            <div className="sm:col-span-2">
              <Label>{t("industry")}</Label>
              <div role="radiogroup" aria-label={t("industry")} className="mt-2 flex flex-wrap gap-1.5">
                {INDUSTRIES.map((i) => (
                  <button key={i} type="button" role="radio" aria-checked={about.industry === i} onClick={() => set("industry", i)}
                    className={cn("h-8 rounded-full border px-3 text-[13px] transition-colors duration-150",
                      about.industry === i ? "border-transparent bg-fg text-bg" : "border-line-strong text-muted hover:border-[color-mix(in_oklab,var(--fg)_30%,transparent)] hover:text-fg")}>
                    {ti(i)}
                  </button>
                ))}
              </div>
            </div>
            <Field className="sm:col-span-2" label={t("value")} hint={t("valueHint")} counter={{ value: about.value.length, max: 160 }}>
              <Textarea rows={3} value={about.value} onChange={(e) => set("value", e.target.value.slice(0, 160))} placeholder={t("valuePh")} />
            </Field>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <div className="flex items-baseline justify-between"><Label htmlFor="skills">{t("skills")}</Label><span className="text-xs text-subtle">{about.skills.length}/5</span></div>
              <TagInput id="skills" aria-describedby="skills-hint" value={about.skills} onChange={(v) => set("skills", v)} max={5} placeholder={t("skillsPh")} removeLabel={(x) => t("remove", { x })} />
              <p id="skills-hint" className="text-xs text-subtle">{t("skillsHint")}</p>
            </div>
            <Field className="sm:col-span-2" label={t("achievement")} optional optionalLabel={t("optional")} hint={t("achievementHint")}>
              <Input value={about.achievements[0] ?? ""} onChange={(e) => set("achievements", e.target.value ? [e.target.value.slice(0, 120)] : [])} placeholder={t("achievementPh")} />
            </Field>
            <div className="flex flex-col gap-2">
              <Label>{t("language")}</Label>
              <Segmented label={t("language")} value={about.language} onValueChange={(v) => set("language", v)}
                options={[{ value: "en", label: "English" }, { value: "fr", label: "Français" }]} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
      <StepFooter backLabel=""
        secondary={<Button variant="ghost" loading={busy === "skip"} onClick={async () => { setBusy("skip"); try { await onSkip(); } finally { setBusy(null); } }}>{t("skip")}</Button>}
        primary={<Button variant="primary" loading={busy === "next"} onClick={next}>{t("continue")}<ArrowRight className="rtl:-scale-x-100" /></Button>} />
    </div>
  );
}

/* ── Step 3 · Style gallery (live, with THEIR photo and words) ───── */

function StyleStep({ projectId, about, photo, headline, recommended, initialStyle, look, onLook, brand, onBrand, copyReady, onBack, onGenerate }: {
  projectId: string; about: About; photo: PhotoAsset | null; headline?: HeadlinePart[]; recommended: string; initialStyle: string;
  look: Look | null; onLook: (l: Look) => void; brand: (BrandPalette & { logo?: string }) | null; onBrand: (b: (BrandPalette & { logo?: string }) | null) => void;
  copyReady: boolean; onBack: () => void; onGenerate: () => void;
}) {
  const t = useTranslations("start.style");
  const tm = useTranslations("landing.styles.moods");
  const lang = useLocale() === "fr" ? "fr" : "en";
  const [mood, setMood] = React.useState<MoodFilter>("all");
  const all = looksFor(brand);
  /** The card of a style: brand colours if the user gave them, else the style's own palette. */
  const cardLook = (style: string) => all.find((l) => l.style === style && l.paletteId === (brand ? "brand" : PRESET_OPTIONS[style].palettes[0].id))!;
  const selected = look ?? cardLook(initialStyle);
  React.useEffect(() => { if (!look) onLook(selected); }, [look, selected, onLook]);
  const packs = rankStyles(about.industry).filter((p) => matchesMood(p, mood));
  const colourways = all.filter((l) => l.style === selected.style);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <StepHeading title={t.rich("title", { em })} lede={copyReady ? t("lede") : t("ledeWriting")} />
        <Button variant="secondary" data-testid="surprise" onClick={() => {
          const s = surprise(selected.style);
          onLook(all.find((l) => l.style === s.style && l.paletteId === (brand ? "brand" : s.palette)) ?? cardLook(s.style));
        }}><Dices />{t("surprise")}</Button>
      </div>

      <BrandPicker projectId={projectId} brand={brand} onBrand={(b) => { onBrand(b); if (b) onLook({ key: `${selected.style}:brand`, style: selected.style, paletteId: "brand", name: "brand", palette: b, logo: b.logo }); }} />

      <div role="group" aria-label={t("filter")} className="-mx-4 mt-6 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {MOOD_FILTERS.map((m) => (
          <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)}
            className={cn("h-8 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition-colors", mood === m ? "border-transparent bg-fg text-bg" : "border-line-strong text-muted hover:text-fg")}>
            {tm(m)}
          </button>
        ))}
      </div>

      <motion.div layout className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label={t("gallery")}>
        {packs.map((p) => {
          const active = selected.style === p.id;
          const l = active ? selected : cardLook(p.id);
          return (
            <motion.button key={p.id} type="button" role="radio" aria-checked={active} onClick={() => onLook(l)}
              aria-label={`${p.name} · ${p.tagline[lang]}${p.id === recommended ? ` · ${t("recommended")}` : ""}`}
              data-testid={`look-${p.id}`} transition={{ duration: 0.2, ease: EASE_OUT }}
              className={cn("group relative rounded-2xl border bg-panel p-2 text-start transition-[border-color,box-shadow] duration-150 [content-visibility:auto]",
                active ? "border-accent shadow-[0_0_0_3px_var(--ring)]" : "border-line hover:border-line-strong")}>
              <div className="relative">
                <div aria-hidden><FitBanner spec={lookSpec(about, l, photo, headline)} /></div>
                {p.id === recommended && <Badge size="sm" tone="accent" className="absolute start-2 top-2 shadow-pop backdrop-blur"><Sparkles />{t("recommended")}</Badge>}
              </div>
              <div className="flex items-center gap-2 px-1.5 pb-1 pt-2.5">
                <span className="shrink-0 whitespace-nowrap text-[13px] font-medium">{p.name}</span>
                <span className="min-w-0 truncate text-[13px] text-subtle">· {p.tagline[lang]}</span>
                {active && <span className="ms-auto grid size-5 shrink-0 place-items-center rounded-full bg-accent text-on-accent"><Check className="size-3" strokeWidth={3} /></span>}
              </div>
            </motion.button>
          );
        })}
      </motion.div>
      {packs.length === 0 && <p className="mt-6 text-center text-sm text-muted">{t("empty")}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3">
        <span className="text-[13px] font-medium">{t("colourway", { style: getPack(selected.style).name })}</span>
        <div role="radiogroup" aria-label={t("colourwayLabel")} className="flex flex-wrap gap-1.5">
          {colourways.map((l) => {
            const pal = getPack(l.style).palettes.find((x) => x.id === l.paletteId);
            const sw = l.paletteId === "brand" && l.palette ? [l.palette.base, l.palette.accent] : pal ? [pal.swatch[0], pal.swatch[2]] : [];
            const name = l.paletteId === "brand" ? t("yourBrand") : pal?.name[lang] ?? l.name;
            return (
              <button key={l.key} type="button" role="radio" aria-checked={selected.key === l.key} onClick={() => onLook(l)} title={name}
                className={cn("flex h-8 items-center gap-2 rounded-full border ps-1 pe-3 text-xs transition-colors", selected.key === l.key ? "border-accent bg-accent-soft text-fg" : "border-line text-muted hover:text-fg")}>
                <span aria-hidden className="size-6 rounded-full border border-line-strong" style={{ background: `linear-gradient(135deg, ${sw[0]} 50%, ${sw[1]} 50%)` }} />
                {name}
              </button>
            );
          })}
        </div>
      </div>

      <StepFooter onBack={onBack} backLabel={t("back")}
        secondary={<p className="me-2 hidden text-xs text-subtle sm:block">{t("generateHint")}</p>}
        primary={<Button variant="primary" size="lg" onClick={onGenerate}><Sparkles />{t("generate")}</Button>} />
    </div>
  );
}

function BrandPicker({ projectId, brand, onBrand }: { projectId: string; brand: (BrandPalette & { logo?: string }) | null; onBrand: (b: (BrandPalette & { logo?: string }) | null) => void }) {
  const t = useTranslations("brand");
  const [url, setUrl] = React.useState("");
  const [busy, setBusy] = React.useState<"logo" | "url" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const run = async (kind: "logo" | "url", body: FormData | { url: string }) => {
    setBusy(kind);
    setError(null);
    try {
      const r = await api<BrandPalette & { colors: string[]; logo?: string }>("/api/brand", body instanceof FormData ? { method: "POST", body } : { method: "POST", json: body });
      onBrand({ base: r.base, accent: r.accent, logo: r.logo });
      toast.success(t("found"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("failed"));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card className="mt-8 flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-elevated text-muted"><ImagePlus className="size-4" /></span>
        <div className="min-w-0">
          <p className="text-sm font-medium">{brand ? t("using") : t("title")}</p>
          <p className="text-xs text-subtle">{error ?? (brand ? t("usingHint") : t("hint"))}</p>
        </div>
        {brand && (
          <span className="ms-2 flex gap-1">
            <span className="size-6 rounded-md border border-line-strong" style={{ background: brand.base }} title={brand.base} />
            <span className="size-6 rounded-md border border-line-strong" style={{ background: brand.accent }} title={brand.accent} />
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex">
          <input type="file" accept="image/png,image/jpeg,image/webp" className="peer sr-only" disabled={busy !== null}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) { const fd = new FormData(); fd.set("logo", f); fd.set("projectId", projectId); run("logo", fd); } e.target.value = ""; }} />
          <span className={cn("inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line-strong px-3 text-[13px] font-medium text-fg transition-colors hover:bg-hover peer-focus-visible:ring-4 peer-focus-visible:ring-ring/40", busy && "opacity-50")}>
            <Upload className="size-4" />{busy === "logo" ? t("reading") : t("logo")}
          </span>
        </label>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (url.trim()) run("url", { url: url.trim() }); }}>
          <div className="relative">
            <Globe aria-hidden className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input aria-label={t("urlLabel")} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourcompany.com" className="h-9 w-48 ps-8" />
          </div>
          <Button type="submit" size="sm" variant="secondary" loading={busy === "url"} disabled={!url.trim()}>{t("fetch")}</Button>
        </form>
        {brand && <Button size="sm" variant="ghost" onClick={() => onBrand(null)}>{t("clear")}</Button>}
      </div>
    </Card>
  );
}

/* ── Results · the art director's top 3 ───────────────────────── */

function ResultsStep({ project, about, look, copy, usedModel, onBack, onUse, onGone }: {
  project: ProjectDTO; about: About; look: Look; copy?: Copy; usedModel?: boolean; onBack: () => void; onGone: () => void;
  onUse: (v: VariantDTO, headlines?: HeadlinePart[][]) => Promise<void>;
}) {
  const t = useTranslations("start.results");
  const [variants, setVariants] = React.useState<VariantDTO[] | null>(null);
  const [headlines, setHeadlines] = React.useState<HeadlinePart[][] | undefined>();
  const [progress, setProgress] = React.useState<{ stage: string; done: number; total: number }>({ stage: "copy", done: 0, total: 6 });
  const [error, setError] = React.useState<string | null>(null);
  const [aiOff, setAiOff] = React.useState(usedModel === false);
  const [fallback, setFallback] = React.useState(false);
  const [using, setUsing] = React.useState<string | null>(null);
  const abort = React.useRef<AbortController | null>(null);
  const copyRef = React.useRef(copy);

  const run = React.useCallback(async (opts: { lightSeed?: number; freshCopy?: boolean } = {}) => {
    abort.current?.abort();
    abort.current = new AbortController();
    setVariants(null);
    setError(null);
    setProgress({ stage: "copy", done: 0, total: 6 });
    try {
      await streamSSE(`/api/projects/${project.id}/variants`, {
        style: look.style,
        brand: look.palette ? { name: about.name || "Me", palette: look.palette, ...(look.logo ? { logo: look.logo } : {}) } : undefined,
        lightSeed: opts.lightSeed,
        copy: opts.freshCopy ? undefined : copyRef.current,
      }, (event, data) => {
        const d = data as Record<string, unknown>;
        if (event === "stage") setProgress((p) => ({ ...p, stage: String(d.stage) }));
        if (event === "planned") setProgress((p) => ({ ...p, total: Number(d.total) }));
        if (event === "rendered") setProgress((p) => ({ ...p, stage: "render", done: Number(d.done) }));
        if (event === "result") {
          setVariants(d.variants as VariantDTO[]);
          setHeadlines(d.headlines as HeadlinePart[][]);
          setAiOff(d.usedModel === false);
          setFallback(d.fallback === true);
        }
        if (event === "error") {
          if (d.code === "not_found") onGone();
          else setError(String(d.message));
        }
      }, abort.current.signal);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) onGone();
      else setError(e instanceof ApiError ? e.message : t("failed"));
    }
  }, [project.id, look, about.name, t, onGone]);

  React.useEffect(() => {
    if (project.variants?.length) setVariants(project.variants);
    else run();
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pct = progress.stage === "copy" ? 8 : 12 + (progress.done / Math.max(1, progress.total)) * 88;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <StepHeading title={t.rich("title", { em })} lede={variants ? t("lede") : t("ledeWorking")} />
        {variants && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => run({ lightSeed: newLightSeed() })}><Shuffle />{t("shuffle")}</Button>
            <Button variant="secondary" onClick={() => { copyRef.current = undefined; run({ freshCopy: true }); }}><RefreshCw />{t("more")}</Button>
          </div>
        )}
      </div>
      {fallback && variants && <Callout tone="warning" className="mt-6">{t("engineDown")}</Callout>}
      {aiOff && variants && <p className="mt-4 text-xs text-subtle">{t("aiOff")}</p>}

      {error ? (
        <Callout tone="danger" className="mt-8" title={t("errorTitle")} action={<Button size="sm" variant="secondary" onClick={() => run()}><RefreshCw />{t("retry")}</Button>}>{error}</Callout>
      ) : !variants ? (
        <div className="mt-8">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{progress.stage === "copy" ? t("stageCopy") : t("stageRender", { done: progress.done, total: progress.total })}</span>
            <span className="tabular-nums text-subtle">{Math.round(pct)}%</span>
          </div>
          <Progress className="mt-3" value={pct} label={t("progress")} />
          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-2xl border border-line bg-panel p-2">
                <Skeleton className="aspect-[4/1] w-full" />
                <div className="flex items-center gap-2 p-3"><Skeleton className="h-4 w-20" /><Skeleton className="ms-auto h-8 w-24" /></div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        // Best design first, full width; the two alternatives side by side below.
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2">
          {variants.map((v, i) => (
            <motion.div key={v.png ?? `${v.id}-${i}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE_OUT, delay: i * 0.06 }}
              className={cn("rounded-2xl border bg-panel p-2", i === 0 ? "border-line-strong md:col-span-2" : "border-line")}>
              {v.png ? (
                <LoadingImage src={v.png} spec={v.spec} alt={t("variantAlt", { n: i + 1 })} />
              ) : (
                // Fallback (engine down): the same spec rendered live in the browser.
                <div role="img" aria-label={t("variantAlt", { n: i + 1 })}><FitBanner spec={BannerSpecSchema.parse(v.spec)} /></div>
              )}
              <div className="flex items-center gap-2 p-3">
                {i === 0 && v.score != null && <Badge size="sm" tone="accent"><Sparkles />{t("best")}</Badge>}
                {v.score != null
                  ? <Badge size="sm" tone={v.score >= 80 ? "success" : v.score >= 60 ? "warning" : "danger"}>{t("quality", { score: v.score })}</Badge>
                  : <Badge size="sm">{t("noScore")}</Badge>}
                <span className="truncate text-xs text-subtle">{v.spec.layout === "text-center" ? t("layoutCentered") : v.spec.layout === "photo-right" ? t("layoutSpotlight") : t("layoutRight")}</span>
                <Button className="ms-auto" variant={i === 0 ? "primary" : "secondary"} size="sm" loading={using === v.id}
                  onClick={async () => { setUsing(v.id); try { await onUse(v, headlines); } catch { setUsing(null); toast.error(t("useFailed")); } }}>
                  {t("use")}
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
      <StepFooter onBack={onBack} backLabel={t("back")} />
    </div>
  );
}

export function ScoreBadge({ score, className }: { score: number; className?: string }) {
  const t = useTranslations("quality");
  const tone = score >= 80 ? "success" : score >= 60 ? "warning" : "danger";
  return <Badge size="sm" tone={tone} className={className}>{t("score", { score })}</Badge>;
}
