"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, ChevronDown, Monitor, RefreshCw, Smartphone, Wand2, XCircle } from "lucide-react";
import { Banner, ProfilePhotoArt, Scaled, type BannerSpec } from "@banner/templates";
import { ProfilePreview, type PreviewMode } from "@/components/ProfilePreview";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/field";
import { Segmented, Switch, Tooltip } from "@/components/ui/primitives";
import { Skeleton } from "@/components/ui/surfaces";
import type { CheckStatus, FixKind, LiveCheck } from "@/lib/studio/checks";
import { SERVER_CRITERIA } from "@/lib/studio/checks";
import type { ProfileArt } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import type { ScoreState } from "./use-score";

/** Scales any node to the available width (keeps its natural layout). */
export function AutoScale({ children, className }: { children: React.ReactNode; className?: string }) {
  const outer = React.useRef<HTMLDivElement>(null);
  const inner = React.useRef<HTMLDivElement>(null);
  const [dim, setDim] = React.useState({ s: 0, h: 0 });
  React.useLayoutEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const w = i.scrollWidth, h = i.scrollHeight;
      if (!w) return;
      const s = Math.min(1, o.clientWidth / w);
      setDim({ s, h: h * s });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className={cn("relative w-full overflow-hidden", className)} style={{ height: dim.h || undefined }}>
      <div ref={inner} style={{ width: "max-content", transform: `scale(${dim.s})`, transformOrigin: "0 0", visibility: dim.s ? "visible" : "hidden" }}>{children}</div>
    </div>
  );
}

export function LinkedInPreview({ spec, profile, name, role, mode, zones, large }: {
  spec: BannerSpec; profile: ProfileArt; name: string; role: string; mode: PreviewMode; zones: boolean; large?: boolean;
}) {
  return (
    <AutoScale className={cn("rounded-xl", large ? "" : "border border-line")}>
      <ProfilePreview mode={mode} showSafeZones={zones} banner={<Banner spec={spec} />} name={name || " "} headline={role}
        photoArt={(px) => <Scaled w={800} h={800} scale={px / 800}><ProfilePhotoArt spec={spec} art={profile} name={name} /></Scaled>} />
    </AutoScale>
  );
}

const ICON: Record<CheckStatus, React.ReactNode> = {
  pass: <CheckCircle2 className="size-4 text-success" />,
  warn: <AlertTriangle className="size-4 text-warning" />,
  fail: <XCircle className="size-4 text-danger" />,
};

export function ScoreRing({ score, checking, size = 64 }: { score: number | null; checking?: boolean; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const v = score ?? 0;
  const color = score == null ? "var(--line-strong)" : v >= 80 ? "var(--success)" : v >= 60 ? "var(--warning)" : "var(--danger)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--press)" strokeWidth={5} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: "stroke-dashoffset 400ms var(--ease-out), stroke 200ms" }} />
      </svg>
      <span className={cn("absolute inset-0 grid place-items-center font-semibold tabular-nums tracking-tight transition-opacity", size > 48 ? "text-lg" : "text-xs", checking && "opacity-50")}>
        {score ?? "–"}
      </span>
    </div>
  );
}

export type QualityRow = { id: string; status: CheckStatus; title: string; detail?: string; fix?: () => void };

export function QualityPanel({ live, score, onFix, onFixCriterion }: {
  live: LiveCheck[]; score: ScoreState & { recheck: () => void }; onFix: (k: FixKind) => void; onFixCriterion: (id: string) => void;
}) {
  const t = useTranslations("studio.quality");
  const rows: QualityRow[] = live.map((c) => ({
    id: c.id, status: c.status, title: t(`live.${c.id}`), detail: t(`msg.${c.key}` as never, c.values as never),
    fix: c.status !== "pass" && c.fix ? () => onFix(c.fix!) : undefined,
  }));
  for (const id of SERVER_CRITERIA) {
    const c = score.card?.criteria.find((x) => x.id === id);
    if (!c) continue;
    const status: CheckStatus = !c.pass ? "fail" : c.score < 40 ? "warn" : "pass";
    rows.push({ id, status, title: t(`server.${id}`), detail: c.summary, fix: status !== "pass" ? () => onFixCriterion(id) : undefined });
  }
  const order = { fail: 0, warn: 1, pass: 2 };
  rows.sort((a, b) => order[a.status] - order[b.status]);
  const issues = rows.filter((r) => r.status !== "pass").length;
  const overall = score.card?.overall ?? null;

  return (
    <div className="flex flex-col gap-4" data-testid="quality-panel">
      <div className="flex items-center gap-4">
        <ScoreRing score={overall} checking={score.checking} />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{overall == null ? t("checking") : overall >= 80 ? t("great") : overall >= 60 ? t("good") : t("weak")}</p>
          <p className="mt-0.5 text-xs text-subtle" aria-live="polite">
            {score.error ? t("paused") : score.checking ? t("verifying") : issues ? t("issues", { n: issues }) : t("allPass")}
          </p>
        </div>
        {score.error && <Button size="icon-sm" variant="ghost" aria-label={t("retry")} className="ms-auto" onClick={score.recheck}><RefreshCw /></Button>}
      </div>
      {rows.length === 0 ? (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {[0, 1, 2].map((i) => <li key={i} className="p-3"><Skeleton className="h-4 w-3/4" /></li>)}
        </ul>
      ) : (
        <>
          {issues > 0 && <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">{rows.filter((r) => r.status !== "pass").map((r) => <Row key={r.id} r={r} />)}</ul>}
          <details className="group rounded-xl border border-line" open={issues === 0}>
            <summary className="flex cursor-pointer list-none items-center gap-3 p-3 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
              <CheckCircle2 className="size-4 text-success" />
              {t("passing", { n: rows.length - issues })}
              <ChevronDown className="ms-auto size-4 text-subtle transition-transform group-open:rotate-180" />
            </summary>
            <ul className="flex flex-col divide-y divide-line border-t border-line">{rows.filter((r) => r.status === "pass").map((r) => <Row key={r.id} r={r} />)}</ul>
          </details>
        </>
      )}
      <p className="text-2xs leading-relaxed text-subtle">{t("explain")}</p>
    </div>
  );
}

function Row({ r }: { r: QualityRow }) {
  const t = useTranslations("studio.quality");
  return (
    <li className="flex items-start gap-3 p-3" data-check={r.id} data-status={r.status}>
      <span className="mt-0.5">{ICON[r.status]}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium leading-snug">{r.title}</p>
        {r.detail && <p className="mt-0.5 text-xs leading-relaxed text-subtle">{r.detail}</p>}
      </div>
      {r.fix && <Button size="sm" variant="secondary" onClick={r.fix}><Wand2 />{t("fix")}</Button>}
    </li>
  );
}

export function PreviewControls({ mode, setMode, zones, setZones }: { mode: PreviewMode; setMode: (m: PreviewMode) => void; zones: boolean; setZones: (v: boolean) => void }) {
  const t = useTranslations("studio.preview");
  return (
    <div className="flex items-center justify-between gap-2">
      <Segmented label={t("device")} size="sm" value={mode} onValueChange={setMode}
        options={[{ value: "desktop", label: t("desktop"), icon: <Monitor /> }, { value: "mobile", label: t("mobile"), icon: <Smartphone /> }]} />
      <Tooltip content={t("zonesHint")}>
        <div className="flex items-center gap-2">
          <Label htmlFor="zones" className="text-xs text-muted">{t("zones")}</Label>
          <Switch id="zones" checked={zones} onCheckedChange={setZones} />
        </div>
      </Tooltip>
    </div>
  );
}
