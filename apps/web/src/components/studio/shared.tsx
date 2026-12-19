"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Check, ImageUp, Minus, X } from "lucide-react";
import { Banner, BANNER_H, BANNER_W, Scaled, type BannerSpec } from "@banner/templates";
import { cn } from "@/lib/utils";

/** Width of an element, live (ResizeObserver). */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = React.useRef<T>(null);
  const [w, setW] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Any fixed-size artboard scaled to the container width (live React render, no screenshot). */
export function FitArt({ w, h, children, className, rounded = true }: { w: number; h: number; children: React.ReactNode; className?: string; rounded?: boolean }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const scale = width / w;
  return (
    <div ref={ref} className={cn("relative w-full overflow-hidden", rounded && "rounded-lg", className)} style={{ aspectRatio: `${w} / ${h}` }}>
      {width > 0 && <Scaled w={w} h={h} scale={scale}>{children}</Scaled>}
    </div>
  );
}

export function FitBanner({ spec, className, rounded }: { spec: BannerSpec; className?: string; rounded?: boolean }) {
  return (
    <FitArt w={BANNER_W} h={BANNER_H} className={className} rounded={rounded}>
      <Banner spec={spec} />
    </FitArt>
  );
}

/* ── Drop zone ─────────────────────────────────────────────── */

export function Dropzone({ accept, onFile, title, hint, icon, className, disabled, compact }: {
  accept: string; onFile: (f: File) => void; title: string; hint?: string; icon?: React.ReactNode; className?: string; disabled?: boolean; compact?: boolean;
}) {
  const [over, setOver] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const id = React.useId();
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && !disabled) onFile(f);
      }}
      className={cn(
        "group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-sunken text-center transition-[border-color,background-color] duration-150",
        "hover:border-[color-mix(in_oklab,var(--fg)_30%,transparent)] focus-within:border-accent focus-within:ring-4 focus-within:ring-ring/30",
        over && "border-accent bg-accent-soft",
        compact ? "gap-2 px-4 py-6" : "gap-3 px-6 py-12",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <span className={cn("grid place-items-center rounded-xl border border-line bg-elevated text-muted transition-colors group-hover:text-fg [&_svg]:size-5", compact ? "size-10" : "size-12")}>
        {icon ?? <ImageUp />}
      </span>
      <span className="text-sm font-medium text-fg">{title}</span>
      {hint && <span className="max-w-xs text-xs text-subtle">{hint}</span>}
      <input
        ref={input} id={id} type="file" accept={accept} className="sr-only" disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

/* ── Tag input (skills, chips) ─────────────────────────────── */

export function TagInput({ value, onChange, max, maxLength = 28, placeholder, id, removeLabel, "aria-describedby": describedBy }: {
  value: string[]; onChange: (v: string[]) => void; max: number; maxLength?: number; placeholder?: string; id?: string; removeLabel: (t: string) => string; "aria-describedby"?: string;
}) {
  const [draft, setDraft] = React.useState("");
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, "").slice(0, maxLength);
    if (!t || value.length >= max || value.some((v) => v.toLowerCase() === t.toLowerCase())) return;
    onChange([...value, t]);
    setDraft("");
  };
  return (
    <div className="flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-lg border border-line-strong bg-sunken px-2 py-1.5 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-4 focus-within:ring-ring/40">
      {value.map((t) => (
        <span key={t} className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-elevated ps-2.5 pe-1 text-[13px] text-fg">
          {t}
          <button type="button" aria-label={removeLabel(t)} onClick={() => onChange(value.filter((v) => v !== t))}
            className="grid size-5 place-items-center rounded text-subtle hover:bg-hover hover:text-fg">
            <X className="size-3" />
          </button>
        </span>
      ))}
      {value.length < max && (
        <input
          id={id} aria-describedby={describedBy} value={draft} placeholder={value.length ? "" : placeholder} maxLength={maxLength}
          onChange={(e) => { const v = e.target.value; if (v.endsWith(",")) add(v); else setDraft(v); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); add(draft); }
            if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => add(draft)}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 text-base text-fg outline-none placeholder:text-subtle sm:text-sm"
        />
      )}
    </div>
  );
}

/* ── Step list (SSE processing) ────────────────────────────── */

export type StepState = "pending" | "active" | "done" | "skipped" | "error";

export function StepList({ steps }: { steps: { id: string; label: string; state: StepState }[] }) {
  return (
    <ol className="flex flex-col gap-0.5" aria-live="polite">
      {steps.map((s) => (
        <li key={s.id} className={cn("flex h-8 items-center gap-3 text-sm transition-colors duration-200",
          s.state === "pending" ? "text-subtle" : s.state === "active" ? "text-fg" : "text-muted")}>
          <span className={cn("grid size-5 place-items-center rounded-full border transition-colors duration-200",
            s.state === "done" && "border-transparent bg-success/15 text-success",
            s.state === "active" && "border-accent",
            s.state === "pending" && "border-line-strong",
            s.state === "skipped" && "border-line text-subtle",
            s.state === "error" && "border-transparent bg-danger-soft text-danger")}>
            {s.state === "done" && <Check className="size-3" strokeWidth={3} />}
            {s.state === "active" && <span className="size-2 animate-pulse rounded-full bg-accent" />}
            {s.state === "skipped" && <Minus className="size-3" />}
            {s.state === "error" && <X className="size-3" strokeWidth={3} />}
          </span>
          <span className={cn(s.state === "active" && "font-medium")}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

/* ── Before / after wipe ───────────────────────────────────── */

export function CompareSlider({ before, after, beforeLabel, afterLabel, label, className, imgClassName, afterStyle, children }: {
  before: string; after: string; beforeLabel: string; afterLabel: string; label: string; className?: string;
  /** Extra classes for both images (e.g. object-top for a portrait). */
  imgClassName?: string;
  /** Style for the "after" image only (Match lighting preview applies its filter here). */
  afterStyle?: React.CSSProperties;
  /** Extra nodes (e.g. an SVG filter definition the after image references). */
  children?: React.ReactNode;
}) {
  const [pos, setPos] = React.useState(50);
  return (
    <div className={cn("relative aspect-square w-full select-none overflow-hidden rounded-2xl border border-line bg-sunken", className)}>
      {children}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt="" className={cn("absolute inset-0 size-full object-cover", imgClassName)} style={afterStyle} draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={before} alt="" className={cn("absolute inset-0 size-full object-cover", imgClassName)} draggable={false} />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-white/80 shadow-[0_0_12px_rgb(0_0_0/0.5)]" style={{ left: `${pos}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-black/50 text-white backdrop-blur">
          <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><path d="M6 4 2 8l4 4M10 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
      <span className="pointer-events-none absolute start-3 top-3 rounded-md bg-black/55 px-2 py-1 text-2xs font-medium uppercase tracking-wider text-white backdrop-blur">{beforeLabel}</span>
      <span className="pointer-events-none absolute end-3 top-3 rounded-md bg-black/55 px-2 py-1 text-2xs font-medium uppercase tracking-wider text-white backdrop-blur">{afterLabel}</span>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label={label}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
    </div>
  );
}

/** Pulsing dot used for "in progress" in lists (no raw spinners). */
export function Pulse({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 animate-pulse rounded-full bg-accent", className)} />;
}

export function useT(ns: string) {
  return useTranslations(ns);
}
