"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { ArrowLeft, Check, Download, ExternalLink, FileText, PackageCheck, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge, Callout, Card, EmptyState, Skeleton } from "@/components/ui/surfaces";
import { Progress } from "@/components/ui/primitives";
import { api, ApiError, streamSSE } from "@/lib/studio/client";
import { useAccount } from "@/components/site/account";
import { cn, EASE_OUT } from "@/lib/utils";
import type { KitDTO, KitFileDTO } from "@/server/export";
import { StudioTopBar } from "./topbar";
import { StepList, type StepState } from "./shared";

type Phase = { kind: "loading" } | { kind: "building"; done: number; total: number; stage: string } | { kind: "ready"; kit: KitDTO } | { kind: "error"; message: string };
const STAGES = ["review", "render", "guide", "zip"] as const;

const mb = (b: number, locale: string) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: b > 10e6 ? 0 : 1 }).format(b / 1e6)} MB`;

export function Delivery({ projectId, projectName, hasDesign }: { projectId: string; projectName: string; hasDesign: boolean }) {
  const t = useTranslations("deliver");
  const locale = useLocale();
  const [phase, setPhase] = React.useState<Phase>({ kind: "loading" });
  const abort = React.useRef<AbortController | null>(null);

  const build = React.useCallback(async (force = false) => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setPhase({ kind: "building", done: 0, total: 1, stage: "review" });
    let failed: string | null = null;
    let kit: KitDTO | null = null;
    try {
      await streamSSE(`/api/projects/${projectId}/export`, { force }, (event, data) => {
        const d = data as Record<string, unknown>;
        if (event === "stage") setPhase((p) => ({ kind: "building", done: p.kind === "building" ? p.done : 0, total: p.kind === "building" ? p.total : 1, stage: String(d.stage) }));
        else if (event === "item") setPhase({ kind: "building", done: Number(d.done), total: Number(d.total), stage: "render" });
        else if (event === "result") kit = (d as { kit: KitDTO }).kit;
        else if (event === "error") failed = String(d.message ?? t("errorBody"));
      }, ctl.signal);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      failed = e instanceof ApiError ? e.message : t("errorBody");
    }
    if (kit) setPhase({ kind: "ready", kit });
    else setPhase({ kind: "error", message: failed ?? t("errorBody") });
  }, [projectId, t]);

  React.useEffect(() => {
    if (!hasDesign) return;
    let off = false;
    // A kit for this exact design already exists → show it instantly; otherwise build it now.
    api<{ kit: KitDTO | null }>(`/api/projects/${projectId}/export`)
      .then((r) => { if (!off) { if (r.kit) setPhase({ kind: "ready", kit: r.kit }); else build(); } })
      .catch(() => { if (!off) build(); });
    return () => { off = true; abort.current?.abort(); };
  }, [projectId, hasDesign, build]);

  return (
    <div className="min-h-dvh bg-bg">
      <StudioTopBar projectName={projectName} right={
        <Button asChild size="sm" variant="ghost"><Link href={`/studio/${projectId}`}><ArrowLeft className="rtl:-scale-x-100" /><span className="hidden sm:inline">{t("back")}</span></Link></Button>
      } />
      <main id="main" className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 md:pt-14">
        {!hasDesign ? (
          <EmptyState icon={<PackageCheck />} title={t("noDesignTitle")} description={t("noDesignBody")}
            action={<Button asChild variant="primary"><Link href={`/studio/${projectId}/start`}>{t("noDesignCta")}</Link></Button>} />
        ) : phase.kind === "ready" ? (
          <Ready kit={phase.kit} locale={locale} onRebuild={() => build(true)} />
        ) : phase.kind === "error" ? (
          <div className="mx-auto max-w-xl">
            <Callout tone="danger" title={t("errorTitle")} action={<Button size="sm" variant="secondary" onClick={() => build()}><RefreshCw />{t("retry")}</Button>}>{phase.message}</Callout>
          </div>
        ) : (
          <Building phase={phase} />
        )}
      </main>
    </div>
  );
}

function Building({ phase }: { phase: Phase }) {
  const t = useTranslations("deliver");
  const b = phase.kind === "building" ? phase : { done: 0, total: 1, stage: "review" };
  const at = STAGES.indexOf(b.stage as (typeof STAGES)[number]);
  const pct = phase.kind === "loading" ? 2 : Math.round(((Math.max(0, at) + (b.stage === "render" ? b.done / Math.max(1, b.total) : 0)) / STAGES.length) * 100);
  const steps = STAGES.map((s, i) => ({
    id: s,
    label: s === "render" && b.stage === "render" ? t("stages.renderN", { done: b.done, total: b.total }) : t(`stages.${s}`),
    state: (phase.kind === "loading" ? "pending" : i < at ? "done" : i === at ? "active" : "pending") as StepState,
  }));
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t.rich("buildingTitle", { em: (c) => <em className="accent-serif not-italic">{c}</em> })}</h1>
        <p className="mt-3 max-w-xl text-muted">{t("buildingLede")}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Skeleton className="aspect-[4/1] w-full sm:col-span-2" />
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="aspect-[1200/627] w-full self-start" />
        </div>
      </div>
      <Card className="h-fit p-5">
        <Progress value={pct} label={t("progress")} />
        <div className="mt-5"><StepList steps={steps} /></div>
        <p className="mt-4 text-xs text-subtle">{t("buildingHint")}</p>
      </Card>
    </div>
  );
}

function Ready({ kit, locale, onRebuild }: { kit: KitDTO; locale: string; onRebuild: () => void }) {
  const t = useTranslations("deliver");
  const user = useAccount(); // undefined while loading, null when signed out
  const of = (k: KitFileDTO["kind"]) => kit.files.filter((f) => f.kind === k);
  const banner = of("banner").find((f) => !f.hd), bannerHd = of("banner").find((f) => f.hd);
  // Sections: one banner card (HD first), the Featured cards, then profile photo + posts on one row.
  const groups = [
    { k: "featured" as const, files: of("featured"), cols: "sm:grid-cols-2 xl:grid-cols-3" },
    { k: "profilePosts" as const, files: [...of("profile"), ...of("post")], cols: "grid-cols-2 sm:grid-cols-3" },
  ].filter((g) => g.files.length);
  const hard = kit.review.criteria.filter((c) => !c.soft);
  const passed = hard.filter((c) => c.pass).length;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Badge tone="success" className="mb-4"><Check />{t("readyBadge")}</Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t.rich("readyTitle", { em: (c) => <em className="accent-serif not-italic">{c}</em> })}</h1>
          <p className="mt-3 max-w-xl text-muted">{t("readyLede", { count: kit.files.length })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg" variant="primary" data-testid="download-zip">
            <a href={kit.zip.url} download={kit.zip.name}><Download />{t("downloadAll")}<span className="font-normal opacity-80">· {mb(kit.zip.bytes, locale)}</span></a>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <a href={kit.guide.download} download={kit.guide.name}><FileText />{t("guidePdf")}</a>
          </Button>
        </div>
      </div>

      <section aria-labelledby="qa" className="mt-8">
        <Card className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 p-5">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", kit.review.pass ? "bg-success/15 text-success" : "bg-[color-mix(in_oklab,var(--warning)_14%,transparent)] text-warning")}>
            {kit.review.pass ? <ShieldCheck className="size-5" /> : <TriangleAlert className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="qa" className="text-sm font-semibold">{kit.review.pass ? t("qaPass") : t("qaWarn")}</h2>
            <p className="text-sm text-muted">{t("qaBody", { passed, total: hard.length })}</p>
          </div>
          <ul className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1 md:col-start-2">
            {hard.map((c) => (
              <li key={c.id}><Badge size="sm" tone={c.pass ? "neutral" : "warning"} title={c.summary}>{c.pass ? <Check /> : <TriangleAlert />}{t.has(`criteria.${c.id}`) ? t(`criteria.${c.id}`) : c.label}</Badge></li>
            ))}
          </ul>
        </Card>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-10">
          {banner && (
            <section aria-labelledby="g-banner">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 id="g-banner" className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">{t("groups.banner")}</h2>
                <span className="text-xs text-subtle">{t("groupHint.banner")}</span>
              </div>
              <BannerCard f={banner} hd={bannerHd} locale={locale} />
            </section>
          )}
          {groups.map((g) => (
            <section key={g.k} aria-labelledby={`g-${g.k}`}>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 id={`g-${g.k}`} className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">{t(`groups.${g.k}`)}</h2>
                <span className="text-xs text-subtle">{t(`groupHint.${g.k}`)}</span>
              </div>
              <div className={cn("grid gap-4", g.cols)}>
                {g.files.map((f) => <FileCard key={f.name} f={f} locale={locale} compact />)}
              </div>
            </section>
          ))}
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:h-fit">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">{t("howTitle")}</h2>
            <ol className="mt-3 flex flex-col gap-3 text-sm text-muted">
              {(["s1", "s2", "s3", "s4"] as const).map((s, i) => (
                <li key={s} className="flex gap-3"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-elevated text-2xs font-semibold text-fg">{i + 1}</span><span>{t(`how.${s}`)}</span></li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="secondary"><a href="https://www.linkedin.com/in/me/" target="_blank" rel="noopener noreferrer"><ExternalLink />{t("openLinkedIn")}</a></Button>
              <Button asChild size="sm" variant="ghost"><a href={kit.guide.url} target="_blank" rel="noopener noreferrer"><FileText />{t("guideOpen")}</a></Button>
            </div>
          </Card>
          {user === null && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold">{t("saveTitle")}</h2>
              <p className="mt-1 text-sm text-muted">{t("saveBody")}</p>
              <Button asChild size="sm" variant="secondary" className="mt-3"><Link href={{ pathname: "/signup", query: { next: typeof window === "undefined" ? "/studio" : window.location.pathname } }}>{t("saveCta")}</Link></Button>
            </Card>
          )}
          <p className="px-1 text-xs text-subtle">
            {t("rebuildHint")} <button type="button" onClick={onRebuild} className="font-medium text-muted underline underline-offset-2 hover:text-fg">{t("rebuild")}</button>
          </p>
        </aside>
      </div>
    </motion.div>
  );
}

/** What a file is, in words ("Testimonial card", "Quote post"); falls back to the kind. */
function useFileName() {
  const t = useTranslations("deliver");
  return (f: KitFileDTO) => (t.has(`names.${f.label}`) ? t(`names.${f.label}`) : t(`kinds.${f.kind}`));
}

/** The banner: one preview, HD as the main download (sharpest on LinkedIn), standard size as an option. */
function BannerCard({ f, hd, locale }: { f: KitFileDTO; hd?: KitFileDTO; locale: string }) {
  const t = useTranslations("deliver");
  const [loaded, setLoaded] = React.useState(false);
  const main = hd ?? f;
  return (
    <Card className="flex flex-col overflow-hidden p-2">
      <div className="relative aspect-[4/1] overflow-hidden rounded-lg bg-sunken">
        {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={f.url} alt={t("alt.banner")} decoding="async" onLoad={() => setLoaded(true)}
          ref={(el) => { if (el?.complete && el.naturalWidth) setLoaded(true); }}
          className={cn("relative size-full object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")} />
      </div>
      <div className="flex flex-wrap items-center gap-3 px-1.5 pb-1 pt-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium">{t("kinds.banner")}</p>
          <p className="truncate font-mono text-2xs text-subtle">{main.w} × {main.h} · {mb(main.bytes, locale)}</p>
        </div>
        {hd && (
          <Button asChild size="sm" variant="ghost" aria-label={t("downloadFile", { name: f.name })}>
            <a href={f.download} download={f.name}><Download />{t("standardSize", { w: f.w, h: f.h })}</a>
          </Button>
        )}
        <Button asChild size="sm" variant="secondary" aria-label={t("downloadFile", { name: main.name })}>
          <a href={main.download} download={main.name}><Download />{hd ? t("downloadHd") : t("download")}</a>
        </Button>
      </div>
    </Card>
  );
}

function FileCard({ f, locale, compact }: { f: KitFileDTO; locale: string; compact?: boolean }) {
  const t = useTranslations("deliver");
  const name = useFileName();
  const [loaded, setLoaded] = React.useState(false);
  return (
    <Card className="flex flex-col overflow-hidden p-2">
      <div className="relative overflow-hidden rounded-lg bg-sunken" style={{ aspectRatio: `${f.w} / ${f.h}` }}>
        {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={f.url} alt={t(`alt.${f.kind}`)} loading="lazy" decoding="async" onLoad={() => setLoaded(true)}
          ref={(el) => { if (el?.complete && el.naturalWidth) setLoaded(true); }}
          className={cn("relative size-full object-cover transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0", f.kind === "profile" && "rounded-full")} />
      </div>
      <div className="flex items-center gap-3 px-1.5 pb-1 pt-2.5">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-[13px] font-medium">
            {name(f)}
          </p>
          <p className="truncate font-mono text-2xs text-subtle" title={f.name}>{f.w} × {f.h}{!compact && ` · ${mb(f.bytes, locale)}`}</p>
        </div>
        <Button asChild size={compact ? "icon-sm" : "sm"} variant="secondary" aria-label={t("downloadFile", { name: f.name })}>
          <a href={f.download} download={f.name}><Download /><span className={cn("hidden", !compact && "sm:inline")}>{t("download")}</span></a>
        </Button>
      </div>
    </Card>
  );
}
