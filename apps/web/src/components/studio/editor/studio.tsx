"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CircleCheck, CloudOff, Columns2, Eye, GalleryHorizontalEnd, History, Image as ImageIcon, Keyboard, Layers, Palette,
  CircleHelp, Redo2, Save, Send, SlidersHorizontal, Sparkles, Sun, Type, Undo2, UserRound, X,
} from "lucide-react";
import { Banner, BANNER_W, BannerSpec, newLightSeed, type BannerSpecInput } from "@banner/templates";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge, Callout, EmptyState, Kbd, Skeleton } from "@/components/ui/surfaces";
import { Dialog, DialogContent, Segmented, Tabs, TabsContent, TabsList, TabsTrigger, Tooltip } from "@/components/ui/primitives";
import { api, ApiError } from "@/lib/studio/client";
import { liveChecks, measureBanner, type FixKind, type LiveCheck } from "@/lib/studio/checks";
import { applyFix, FIX_FIELDS, LIMITS } from "@/lib/studio/guardrails";
import type { PhotoAsset, ProjectDTO, StudioDoc, VersionDTO } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { StudioTopBar } from "../topbar";
import { ProjectGone } from "../project-gone";
import { Canvas, type Artboard, type Zoom } from "./canvas";
import { StudioTour, useTour } from "./tour";
import { ColoursPanel, ContentPanel, KitPanel, LightPanel, PhotoPanel, ProfilePanel, StylePanel } from "./panels";
import { LinkedInPreview, PreviewControls, QualityPanel, ScoreRing } from "./quality";
import { useStudioDoc } from "./store";
import { useScore } from "./use-score";

type Tab = "content" | "style" | "colours" | "light" | "photo";
const ARTBOARDS: { id: Artboard; icon: React.ReactNode }[] = [
  { id: "banner", icon: <GalleryHorizontalEnd /> }, { id: "profile", icon: <UserRound /> },
  { id: "featured", icon: <Layers /> }, { id: "posts", icon: <ImageIcon /> },
];

function useMedia(q: string) {
  const [m, setM] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia(q);
    setM(mq.matches);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

export function Studio({ project }: { project: ProjectDTO }) {
  const t = useTranslations("studio");
  const tq = useTranslations("studio.quality");
  const router = useRouter();
  const store = useStudioDoc(project.id, project.doc!);
  const { doc } = store;
  const about = project.about!;
  const [photo, setPhoto] = React.useState<PhotoAsset | null>(project.photo);
  const [name, setName] = React.useState(project.name);
  const [artboard, setArtboard] = React.useState<Artboard>("banner");
  const [zoom, setZoom] = React.useState<Zoom>("fit");
  const [tab, setTab] = React.useState<Tab>("content");
  const [focus, setFocus] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<"desktop" | "mobile">("desktop");
  const [zones, setZones] = React.useState(false);
  const [showFrame, setShowFrame] = React.useState(false);
  const [compare, setCompare] = React.useState<VersionDTO | null>(null);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [keysOpen, setKeysOpen] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [deliverOpen, setDeliverOpen] = React.useState(false);
  const [addPhotoReq, setAddPhotoReq] = React.useState(0);
  const [checksOpen, setChecksOpen] = React.useState(false);
  const mobile = useMedia("(max-width: 767px)");
  const wide = useMedia("(min-width: 1280px)");

  // Last valid spec (guardrails make an invalid one practically impossible; never crash the canvas).
  const lastGood = React.useRef<BannerSpec | null>(null);
  const spec = React.useMemo(() => {
    const r = BannerSpec.safeParse(doc.banner);
    if (r.success) lastGood.current = r.data;
    return lastGood.current ?? BannerSpec.parse(project.doc!.banner);
  }, [doc.banner, project.doc]);

  /* ── Live checks: measured on an unscaled hidden banner after every change ── */
  const measureRef = React.useRef<HTMLDivElement>(null);
  const [live, setLive] = React.useState<LiveCheck[]>([]);
  React.useEffect(() => {
    const root = measureRef.current?.querySelector<HTMLElement>("[data-ready]");
    if (!root) return;
    const run = () => {
      const size = Number(root.getAttribute("data-headline-size")) || null;
      setLive(liveChecks(spec, measureBanner(root), size, photo));
    };
    const id = requestAnimationFrame(run);
    const mo = new MutationObserver(run);
    mo.observe(root, { attributes: true, attributeFilter: ["data-ready", "data-headline-size"] });
    return () => { cancelAnimationFrame(id); mo.disconnect(); };
  }, [spec, photo]);
  const score = useScore(doc.banner);

  /* ── Guardrail notes → small explanations, never errors ── */
  React.useEffect(() => {
    if (!store.notes) return;
    const seen = new Set<string>();
    for (const n of store.notes.notes) {
      if (seen.has(n.key)) continue;
      seen.add(n.key);
      toast.message(t("guard.title"), { id: `guard-${n.key}`, description: t(`guard.${n.key}` as never, n.values as never) });
    }
    store.clearNotes();
  }, [store.notes, store, t]);

  /* ── Fixes ── */
  const updBanner = (fn: (b: BannerSpecInput) => BannerSpecInput) => store.update((d) => ({ ...d, banner: fn(d.banner) }));
  const fixCriterion = (id: string) => {
    const fixes = (score.card?.fixes ?? []).filter((f) => FIX_FIELDS[id]?.includes(f.field));
    if (fixes.length) return updBanner((b) => fixes.reduce(applyFix, b));
    if (id === "light-contrast") return updBanner((b) => ({ ...b, scrim: Math.min(1, (b.scrim ?? 0) + 0.35) }));
    if (id === "balance" || id === "chips") return updBanner((b) => ({ ...b, chips: (b.chips ?? []).slice(0, Math.max(0, (b.chips?.length ?? 1) - 1)) }));
    if (id === "headline-fit" || id === "hierarchy") return updBanner((b) => ({ ...b, headlineScale: Math.min(1.3, (b.headlineScale ?? 1) + 0.1) }));
    if (id === "light-photo-zone") return updBanner((b) => ({ ...b, lightSeed: newLightSeed() }));
  };
  const fixLive = (k: FixKind) => {
    switch (k) {
      case "safe-zone": {
        const f = (score.card?.fixes ?? []).filter((x) => FIX_FIELDS["safe-zone"].includes(x.field));
        return updBanner((b) => (f.length ? f.reduce(applyFix, b) : { ...b, layout: "text-right-photo-left", chips: (b.chips ?? []).slice(0, 2) }));
      }
      case "contrast": return updBanner((b) => ({ ...b, scrim: Math.min(1, (b.scrim ?? 0) + 0.35) }));
      case "headline-size": {
        const f = (score.card?.fixes ?? []).filter((x) => FIX_FIELDS["headline-scale"].includes(x.field));
        if (f.length) return updBanner((b) => f.reduce(applyFix, b));
        return updBanner((b) => (b.headline.length > 6 ? { ...b, headline: keepAccent(b.headline, 6) } : { ...b, chips: (b.chips ?? []).slice(0, 2) }));
      }
      case "headline-length": return updBanner((b) => ({ ...b, headline: keepAccent(b.headline, 8) }));
      case "subline-length": return updBanner((b) => ({ ...b, subline: b.subline?.split(/\s+/).slice(0, 16).join(" ") }));
      case "photo": { setTab("photo"); setFocus("photo"); return; }
    }
  };

  /* ── Versions ── */
  const [versions, setVersions] = React.useState<VersionDTO[] | null>(null);
  const [versionsError, setVersionsError] = React.useState<string | null>(null);
  const loadVersions = React.useCallback(async () => {
    setVersionsError(null);
    try { setVersions((await api<{ versions: VersionDTO[] }>(`/api/projects/${project.id}/versions`)).versions); }
    catch (e) { setVersionsError(e instanceof ApiError ? e.message : t("history.loadFailed")); }
  }, [project.id, t]);
  React.useEffect(() => { if (historyOpen) loadVersions(); }, [historyOpen, loadVersions]);
  const snapshot = React.useCallback(async (label?: string) => {
    try {
      const { version } = await api<{ version: VersionDTO }>(`/api/projects/${project.id}/versions`, { method: "POST", json: { name: label ?? "", doc: store.doc } });
      setVersions((v) => (v ? [version, ...v] : v));
      toast.success(t("history.saved"), { description: version.name });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : t("history.saveFailed"));
    }
  }, [project.id, store.doc, t]);
  const restore = async (v: VersionDTO) => {
    await api(`/api/projects/${project.id}/versions`, { method: "POST", json: { name: t("history.beforeRestore", { name: v.name }), doc: store.doc, kind: "auto" } }).catch(() => undefined);
    store.replace(v.doc);
    setCompare(null);
    setHistoryOpen(false);
    toast.success(t("history.restored", { name: v.name }), { action: { label: t("history.undo"), onClick: store.undo } });
  };

  /* ── Keyboard shortcuts ── */
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z" && !typing) { e.preventDefault(); if (e.shiftKey) store.redo(); else store.undo(); return; }
      if (mod && e.key.toLowerCase() === "y" && !typing) { e.preventDefault(); store.redo(); return; }
      if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); snapshot(); return; }
      if (mod && e.key === "0") { e.preventDefault(); setZoom("fit"); return; }
      if (mod && e.key === "1") { e.preventDefault(); setZoom(1); return; }
      if (mod && e.key === "2") { e.preventDefault(); setZoom(2); return; }
      if (typing || mod || e.altKey) return;
      if (["1", "2", "3", "4"].includes(e.key)) { setArtboard(ARTBOARDS[Number(e.key) - 1].id); return; }
      if (e.key === "?") { setKeysOpen(true); return; }
      if (e.key.toLowerCase() === "p") { setPreviewOpen(true); return; }
      if (e.key.toLowerCase() === "l" && artboard === "banner") { updBanner((b) => ({ ...b, lightSeed: newLightSeed(), light: undefined })); return; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, snapshot, artboard]);

  const tour = useTour();
  const onTourStep = React.useCallback((s: string) => { if (s === "style") setTab("style"); }, []);

  const deliver = () => {
    // Warn only on a KNOWN problem: a failing live check, or a finished score below 80. A score still
    // computing isn't one: the Delivery page runs the full-resolution check itself.
    const low = score.card?.overall != null && score.card.overall < 80;
    if (low || live.some((c) => c.status === "fail")) setDeliverOpen(true);
    else router.push(`/studio/${project.id}/deliver`);
  };

  const saveName = async (v: string) => {
    const n = v.trim() || project.name;
    setName(n);
    try { await api(`/api/projects/${project.id}`, { method: "PATCH", json: { name: n } }); } catch { toast.error(t("bar.renameFailed")); }
  };

  /* ── Panels ── */
  const tabs: { id: Tab; icon: React.ReactNode }[] = mobile
    ? [{ id: "content", icon: <Type /> }, { id: "style", icon: <Palette /> }, { id: "photo", icon: <UserRound /> }]
    : [{ id: "content", icon: <Type /> }, { id: "style", icon: <SlidersHorizontal /> }, { id: "colours", icon: <Palette /> }, { id: "light", icon: <Sun /> }, { id: "photo", icon: <UserRound /> }];
  const contentPanel = artboard === "profile" ? <ProfilePanel store={store} spec={spec} showFrame={showFrame} onShowFrame={setShowFrame} />
    : artboard === "featured" || artboard === "posts" ? <KitPanel store={store} board={artboard} />
    : <ContentPanel store={store} projectId={project.id} about={about} focus={focus} />;
  const panel = (
    <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-2">
        <TabsList aria-label={t("panels.label")} className="w-full">
          {tabs.map((x) => (
            <TabsTrigger key={x.id} value={x.id} className="flex-1 px-1.5" aria-label={t(`panels.${x.id}`)}>
              <span className="hidden 2xl:contents">{x.icon}</span><span className="text-xs">{t(`panels.${x.id}`)}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <TabsContent value="content">{contentPanel}</TabsContent>
        <TabsContent value="style">
          <StylePanel store={store} spec={spec} about={about} />
          {mobile && <ColoursPanel store={store} spec={spec} about={about} projectId={project.id} />}
        </TabsContent>
        <TabsContent value="colours"><ColoursPanel store={store} spec={spec} about={about} projectId={project.id} /></TabsContent>
        <TabsContent value="light"><LightPanel store={store} spec={spec} /></TabsContent>
        <TabsContent value="photo"><PhotoPanel store={store} spec={spec} projectId={project.id} photo={photo} onPhoto={setPhoto} addRequest={addPhotoReq} /></TabsContent>
      </div>
    </Tabs>
  );

  const overall = score.card?.overall ?? null;
  const failing = live.filter((c) => c.status === "fail");
  const right = (
    <div className="flex flex-col gap-6 p-4">
      <section className="flex flex-col gap-3" aria-label={t("preview.title")}>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">{t("preview.title")}</h2>
          <Button size="sm" variant="ghost" onClick={() => setPreviewOpen(true)}><Eye />{t("preview.open")}</Button>
        </div>
        <PreviewControls mode={mode} setMode={setMode} zones={zones} setZones={setZones} />
        <LinkedInPreview spec={spec} profile={doc.profile} name={about.name} role={spec.eyebrow} mode={mode} zones={zones} />
      </section>
      <section className="flex flex-col gap-3" aria-label={t("quality.title")} data-tour={wide ? "tips" : undefined}>
        <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">{t("quality.title")}</h2>
        <QualityPanel live={live} score={score} onFix={fixLive} onFixCriterion={fixCriterion} />
      </section>
    </div>
  );

  if (store.save === "gone") return <ProjectGone />;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      <StudioTopBar
        nameSlot={
          <div className="flex min-w-0 items-center gap-2">
            <input aria-label={t("bar.name")} value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} onBlur={(e) => saveName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              className="h-8 min-w-0 max-w-[10rem] rounded-md bg-transparent px-1.5 text-sm font-medium outline-none transition-colors hover:bg-hover focus:bg-hover sm:max-w-[14rem]" />
            <SaveStatus state={store.save} onRetry={store.retrySave} />
          </div>
        }
        center={
          <div className="hidden items-center gap-1 md:flex">
            <Tooltip content={<span className="flex items-center gap-1.5">{t("bar.undo")} <Kbd>⌘Z</Kbd></span>}>
              <Button size="icon-sm" variant="ghost" aria-label={t("bar.undo")} disabled={!store.canUndo} onClick={store.undo}><Undo2 /></Button>
            </Tooltip>
            <Tooltip content={<span className="flex items-center gap-1.5">{t("bar.redo")} <Kbd>⇧⌘Z</Kbd></span>}>
              <Button size="icon-sm" variant="ghost" aria-label={t("bar.redo")} disabled={!store.canRedo} onClick={store.redo}><Redo2 /></Button>
            </Tooltip>
          </div>
        }
        right={
          <>
            {!wide && (
              <Button size="sm" variant="ghost" onClick={() => setChecksOpen(true)} aria-label={t("quality.title")} className="gap-2 px-2" data-tour="tips">
                <ScoreRing score={overall} checking={score.checking} size={26} />
                <span className="hidden sm:inline">{t("quality.short")}</span>
              </Button>
            )}
            <Tooltip content={t("bar.history")}><Button size="sm" variant="ghost" aria-label={t("bar.history")} className="px-2" onClick={() => setHistoryOpen(true)}><History /><span className="hidden min-[1400px]:inline">{t("bar.history")}</span></Button></Tooltip>
            <Tooltip content={t("tour.start")}><Button size="icon-sm" variant="ghost" aria-label={t("tour.start")} onClick={tour.start} data-testid="tour-start"><CircleHelp /></Button></Tooltip>
            <Tooltip content={t("bar.shortcuts")}><Button size="icon-sm" variant="ghost" aria-label={t("bar.shortcuts")} className="hidden md:inline-flex" onClick={() => setKeysOpen(true)}><Keyboard /></Button></Tooltip>
            <Button size="sm" variant="secondary" className="hidden md:inline-flex" onClick={() => setPreviewOpen(true)} data-tour="preview"><Eye />{t("bar.preview")}</Button>
            <Button size="sm" variant="primary" onClick={deliver} data-testid="deliver" data-tour="deliver"><Send className="rtl:-scale-x-100" /><span className="hidden sm:inline">{t("bar.deliver")}</span></Button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Left panel (desktop/tablet); on mobile it sits under the canvas */}
        {!mobile && <aside aria-label={t("panels.label")} data-tour="style" className="flex w-[300px] shrink-0 flex-col border-e border-line bg-panel lg:w-[320px]">{panel}</aside>}

        <div className={cn("flex min-w-0 flex-col", mobile ? "h-[44dvh] shrink-0 border-b border-line" : "flex-1")} data-tour="canvas">
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
            <Segmented label={t("artboards.label")} size="sm" value={artboard} onValueChange={(v) => { setArtboard(v); setCompare(null); if (v !== "banner" && tab !== "content" && tab !== "colours" && tab !== "light" && tab !== "style") setTab("content"); }}
              options={ARTBOARDS.map((a) => ({ value: a.id, label: <span className={cn(mobile && "sr-only")}>{t(`artboards.${a.id}`)}</span>, icon: a.icon }))} />
            {compare && (
              <Badge tone="accent" className="ms-1"><Columns2 />{t("history.comparing", { name: compare.name })}
                <button type="button" aria-label={t("history.stopCompare")} onClick={() => setCompare(null)} className="-me-1 ms-1 grid size-4 place-items-center rounded-full hover:bg-accent/20"><X className="size-3" /></button>
              </Badge>
            )}
            <div className="ms-auto hidden sm:block">
              <Segmented label={t("zoom.label")} size="sm" value={String(zoom)} onValueChange={(v) => setZoom(v === "fit" ? "fit" : (Number(v) as 1 | 2))}
                options={[{ value: "fit", label: t("zoom.fit") }, { value: "1", label: "100%" }, { value: "2", label: "200%" }]} />
            </div>
          </div>
          <Canvas store={store} spec={spec} artboard={artboard} zoom={mobile ? "fit" : zoom} about={about}
            compare={compare ? { spec: BannerSpec.parse(compare.doc.banner), name: compare.name } : null}
            onFocusPanel={(w) => { setTab(w === "photo" ? "photo" : "content"); setFocus(w); }}
            onBannerRoot={() => undefined} onPhotoTab={() => { setTab("photo"); setAddPhotoReq((n) => n + 1); }} showFrame={showFrame} />
        </div>

        {mobile && <div data-tour="style" className="flex min-h-0 flex-1 flex-col bg-panel">{panel}</div>}

        {wide && <aside aria-label={t("quality.title")} className="w-[360px] shrink-0 overflow-y-auto border-s border-line bg-panel">{right}</aside>}
      </div>

      {/* Offscreen, unscaled banner used for live measurements (not visible, not focusable). */}
      <div ref={measureRef} aria-hidden inert className="pointer-events-none fixed top-0 opacity-0" style={{ left: -BANNER_W - 100 }}>
        <Banner spec={spec} />
      </div>

      <StudioTour open={tour.open} onClose={tour.close} onStep={onTourStep} />

      {/* Checks drawer (narrow screens) */}
      <Dialog open={checksOpen && !wide} onOpenChange={setChecksOpen}>
        <DialogContent variant="sheet" title={t("quality.title")} className="w-[min(400px,100vw)] overflow-y-auto p-0 [&>div:first-child]:px-4 [&>div:first-child]:pt-4">{right}</DialogContent>
      </Dialog>

      <HistorySheet open={historyOpen} onOpenChange={setHistoryOpen} versions={versions} error={versionsError} onRetry={loadVersions}
        onSnapshot={snapshot} onRestore={restore} onCompare={(v) => { setCompare(v); setArtboard("banner"); setHistoryOpen(false); }} />

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent title={t("preview.title")} description={t("preview.dialogHint")} className="max-w-[min(1100px,calc(100vw-32px))]">
          <div className="flex flex-col gap-4">
            <PreviewControls mode={mode} setMode={setMode} zones={zones} setZones={setZones} />
            <div className="max-h-[70vh] overflow-y-auto rounded-xl bg-[#eef0f3] p-4">
              <LinkedInPreview spec={spec} profile={doc.profile} name={about.name} role={spec.eyebrow} mode={mode} zones={zones} large />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={keysOpen} onOpenChange={setKeysOpen}>
        <DialogContent title={t("keys.title")}>
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2.5 text-sm">
            {([["undo", "⌘ Z"], ["redo", "⇧ ⌘ Z"], ["snapshot", "⌘ S"], ["artboards", "1 – 4"], ["fit", "⌘ 0"], ["zoom100", "⌘ 1"], ["zoom200", "⌘ 2"], ["shuffle", "L"], ["preview", "P"], ["close", "Esc"], ["help", "?"]] as const).map(([k, keys]) => (
              <React.Fragment key={k}>
                <dt className="text-muted">{t(`keys.${k}`)}</dt>
                <dd className="flex gap-1">{keys.split(" ").map((x, i) => <Kbd key={i}>{x}</Kbd>)}</dd>
              </React.Fragment>
            ))}
          </dl>
        </DialogContent>
      </Dialog>

      <Dialog open={deliverOpen} onOpenChange={setDeliverOpen}>
        <DialogContent
          title={failing.length ? t("deliver.issuesTitle", { count: failing.length }) : t("deliver.title", { score: overall ?? 0 })}
          description={failing.length ? t("deliver.issuesBody") : t("deliver.body", { score: overall ?? 0 })}>
          {failing.length ? (
            <ul className="flex flex-col gap-2 rounded-xl border border-line p-3" data-testid="deliver-issues">
              {failing.map((c) => (
                <li key={c.id} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-danger" aria-hidden />
                  <span><span className="font-medium">{tq(`live.${c.id}`)}</span> <span className="text-muted">· {tq(`msg.${c.key}` as never, c.values as never)}</span></span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-4 rounded-xl border border-line p-3">
              <ScoreRing score={overall} size={48} />
              <p className="text-sm text-muted">{t("deliver.hint")}</p>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => router.push(`/studio/${project.id}/deliver`)}>{t("deliver.anyway")}</Button>
            <Button variant="primary" onClick={() => { setDeliverOpen(false); if (!wide) setChecksOpen(true); }}><Sparkles />{t("deliver.fix")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function keepAccent(parts: BannerSpecInput["headline"], n: number) {
  const out = parts.slice(0, n);
  if (!out.some((p) => p.accent)) {
    const a = parts.find((p) => p.accent);
    if (a) out[out.length - 1] = { t: a.t, accent: true };
  }
  return out;
}

function SaveStatus({ state, onRetry }: { state: string; onRetry: () => void }) {
  const t = useTranslations("studio.save");
  if (state === "error") {
    return (
      <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-danger hover:bg-danger-soft" data-testid="save-status" data-state={state}>
        <CloudOff className="size-3.5" /><span className="hidden sm:inline">{t("error")}</span>
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-subtle" aria-live="polite" data-testid="save-status" data-state={state}>
      {state === "saved" ? <CircleCheck className="size-3.5" /> : <Save className="size-3.5 animate-pulse" />}
      <span className="hidden sm:inline">{t(state as "saved")}</span>
    </span>
  );
}

function HistorySheet({ open, onOpenChange, versions, error, onRetry, onSnapshot, onRestore, onCompare }: {
  open: boolean; onOpenChange: (v: boolean) => void; versions: VersionDTO[] | null; error: string | null; onRetry: () => void;
  onSnapshot: (name?: string) => Promise<void>; onRestore: (v: VersionDTO) => void; onCompare: (v: VersionDTO) => void;
}) {
  const t = useTranslations("studio.history");
  const [label, setLabel] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent variant="sheet" title={t("title")} description={t("hint")} className="flex w-[min(400px,100vw)] flex-col">
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSnapshot(label.trim() || undefined); setLabel(""); setBusy(false); }}>
          <Input aria-label={t("name")} placeholder={t("namePh")} value={label} maxLength={LIMITS.eyebrow} onChange={(e) => setLabel(e.target.value)} />
          <Button type="submit" variant="primary" loading={busy}><Save />{t("save")}</Button>
        </form>
        <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
          {error ? (
            <Callout tone="danger" title={t("loadFailed")} action={<Button size="sm" variant="secondary" onClick={onRetry}>{t("retry")}</Button>}>{error}</Callout>
          ) : versions === null ? (
            <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : versions.length === 0 ? (
            <EmptyState icon={<History />} title={t("emptyTitle")} description={t("emptyBody")} />
          ) : (
            <ul className="flex flex-col gap-2">
              {versions.map((v) => (
                <li key={v.id} className="rounded-xl border border-line p-2">
                  <MiniBanner spec={v.doc.banner} />
                  <div className="flex items-center gap-2 px-1 pt-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{v.name}</p>
                      <p className="text-2xs text-subtle">{new Date(v.createdAt).toLocaleString()}{v.kind === "auto" ? ` · ${t("auto")}` : ""}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => onCompare(v)}><Columns2 />{t("compare")}</Button>
                    <Button size="sm" variant="secondary" onClick={() => onRestore(v)}>{t("restore")}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MiniBanner({ spec }: { spec: BannerSpecInput }) {
  const parsed = React.useMemo(() => BannerSpec.safeParse(spec), [spec]);
  if (!parsed.success) return <Skeleton className="aspect-[4/1] w-full" />;
  return (
    <div className="aspect-[4/1] w-full overflow-hidden rounded-md">
      <div style={{ width: BANNER_W, transform: "scale(var(--s))", transformOrigin: "0 0", ["--s" as string]: 344 / BANNER_W }}><Banner spec={parsed.data} /></div>
    </div>
  );
}

export type { StudioDoc };
