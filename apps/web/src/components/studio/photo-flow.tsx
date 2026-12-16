"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout, Skeleton } from "@/components/ui/surfaces";
import { api, ApiError, streamSSE } from "@/lib/studio/client";
import type { PhotoAsset } from "@/lib/studio/types";
import { CompareSlider, Dropzone, StepList, type StepState } from "./shared";
import { cn } from "@/lib/utils";

const STEPS = ["upload", "detect", "enhance", "background", "align", "relight", "profile"] as const;
type Step = (typeof STEPS)[number];

export type PhotoPhase = "idle" | "uploading" | "processing" | "done" | "error";

/**
 * Upload → live processing (server-sent events from the vision service, every stage visible)
 * → before/after. Used by the quick start and by the Studio's "Swap photo".
 */
export function PhotoFlow({ projectId, photo, style, onChange, onPhase, layout = "split" }: {
  projectId: string;
  photo: PhotoAsset | null;
  style: string;
  onChange: (p: PhotoAsset | null) => void;
  onPhase?: (p: PhotoPhase) => void;
  layout?: "split" | "stack";
}) {
  const t = useTranslations("photo");
  const [phase, setPhaseState] = React.useState<PhotoPhase>(photo?.processed ? "done" : "idle");
  const [steps, setSteps] = React.useState<Record<Step, StepState>>(() => Object.fromEntries(STEPS.map((s) => [s, "pending"])) as Record<Step, StepState>);
  const [error, setError] = React.useState<string | null>(null);
  const [local, setLocal] = React.useState<string | null>(null);
  const abort = React.useRef<AbortController | null>(null);
  const setPhase = React.useCallback((p: PhotoPhase) => { setPhaseState(p); onPhase?.(p); }, [onPhase]);

  React.useEffect(() => () => abort.current?.abort(), []);

  const process = React.useCallback(async () => {
    setPhase("processing");
    setError(null);
    setSteps((s) => ({ ...s, upload: "done" }));
    abort.current = new AbortController();
    let failed: string | null = null;
    try {
      await streamSSE(`/api/projects/${projectId}/photo/process`, { style }, (event, data) => {
        if (event === "step") {
          const d = data as { step: Step; state: StepState };
          if (STEPS.includes(d.step)) setSteps((s) => ({ ...s, [d.step]: d.state }));
        } else if (event === "result") {
          onChange((data as { photo: PhotoAsset }).photo);
          setPhase("done");
        } else if (event === "error") {
          failed = (data as { message: string }).message;
        }
      }, abort.current.signal);
    } catch (e) {
      failed = e instanceof ApiError ? e.message : t("errorGeneric");
    }
    if (failed) {
      setError(failed);
      setSteps((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === "active" ? "error" : v])) as Record<Step, StepState>);
      setPhase("error");
    }
  }, [projectId, style, onChange, setPhase, t]);

  const upload = async (file: File) => {
    if (!/^image\//.test(file.type)) { setError(t("errorType")); setPhase("error"); return; }
    if (file.size > 15 * 1024 * 1024) { setError(t("errorSize")); setPhase("error"); return; }
    setLocal(URL.createObjectURL(file));
    setSteps(Object.fromEntries(STEPS.map((s) => [s, s === "upload" ? "active" : "pending"])) as Record<Step, StepState>);
    setPhase("uploading");
    setError(null);
    try {
      const fd = new FormData();
      fd.set("photo", file);
      const { photo: asset } = await api<{ photo: PhotoAsset }>(`/api/projects/${projectId}/photo`, { method: "POST", body: fd });
      onChange(asset);
      await process();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("errorGeneric"));
      setSteps((s) => ({ ...s, upload: "error" }));
      setPhase("error");
    }
  };

  const labels: Record<Step, string> = {
    upload: t("steps.upload"), detect: t("steps.detect"), enhance: t("steps.enhance"), background: t("steps.background"),
    align: t("steps.align"), relight: t("steps.relight"), profile: t("steps.profile"),
  };
  const original = local ?? photo?.originalUrl;

  // Demo mode: the sample person — no before/after, just an invitation to use your own photo.
  if (photo?.sample && phase === "done") {
    return (
      <div className={cn("grid gap-6", layout === "split" && "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
        <div className="relative aspect-square overflow-hidden rounded-2xl border border-line" style={{ background: "radial-gradient(120% 90% at 50% 100%, #1f4fd1 0%, #0b1a4a 55%, #050b24 100%)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.originalUrl} alt={t("sampleAlt")} className="absolute inset-x-0 bottom-0 mx-auto h-[112%] w-auto max-w-none object-contain" />
        </div>
        <div className="flex flex-col gap-4">
          <Callout tone="info" title={t("sampleTitle")}>{t("sampleBody")}</Callout>
          <Dropzone compact accept="image/jpeg,image/png,image/webp,image/heic" onFile={upload} title={t("sampleUpload")} icon={<Upload />} />
        </div>
      </div>
    );
  }

  if (phase === "idle") {
    return (
      <div className="flex flex-col gap-4">
        <Dropzone accept="image/jpeg,image/png,image/webp,image/heic" onFile={upload} title={t("dropTitle")} hint={t("dropHint")} />
        <ul className="grid gap-2 text-xs text-subtle sm:grid-cols-3">
          {(["tip1", "tip2", "tip3"] as const).map((k) => (
            <li key={k} className="flex items-start gap-2 rounded-lg border border-line px-3 py-2.5"><span className="mt-1 size-1.5 shrink-0 rounded-full bg-accent" />{t(k)}</li>
          ))}
        </ul>
      </div>
    );
  }

  const processed = photo?.processed;
  const busy = phase === "uploading" || phase === "processing";

  return (
    <div className={cn("grid gap-6", layout === "split" && "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
      <div>
        {phase === "done" && processed && original ? (
          <CompareSlider before={original} after={processed.files.profile_800 ?? processed.files.relit}
            beforeLabel={t("before")} afterLabel={t("after")} label={t("compareLabel")} />
        ) : (
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-sunken">
            {original ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={original} alt={t("yourPhoto")} className={cn("size-full object-cover transition-[filter] duration-500", busy && "saturate-50")} />
            ) : <Skeleton className="size-full rounded-none" />}
            {busy && <div aria-hidden className="skeleton absolute inset-0 rounded-none opacity-70" />}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {phase !== "done" && (
          <div>
            <p className="text-sm font-medium">{busy ? t("working") : t("stopped")}</p>
            <p className="mt-1 text-xs text-subtle">{busy ? t("workingHint") : ""}</p>
          </div>
        )}
        {phase !== "done" && <StepList steps={STEPS.map((s) => ({ id: s, label: labels[s], state: steps[s] }))} />}
        {phase === "done" && processed && (
          <div className="flex flex-col gap-3">
            <Callout tone="success" title={t("doneTitle")}>{t("doneBody")}</Callout>
            {processed.warnings.map((w) => (
              <Callout key={w.code} tone="warning" title={t(`warn.${w.code}` as never)}>{w.message}</Callout>
            ))}
          </div>
        )}
        {phase === "error" && error && (
          <Callout tone="danger" title={t("errorTitle")} action={photo ? (
            <Button size="sm" variant="secondary" onClick={() => process()}><RefreshCw />{t("retry")}</Button>
          ) : undefined}>{error}</Callout>
        )}
        {(phase === "done" || phase === "error") && (
          <Dropzone compact accept="image/jpeg,image/png,image/webp,image/heic" onFile={upload} title={t("another")} icon={<Upload />} />
        )}
      </div>
    </div>
  );
}
