"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Skippable first-visit tour of the Studio: a spotlight on one area at a time + a short card.
 * Steps whose target isn't on screen (mobile, narrow layouts) are skipped. Seen once per browser;
 * "Take the tour" in the top bar replays it. Never auto-starts under automation (tests, renderer).
 */
const STEPS = ["canvas", "style", "tips", "preview", "deliver"] as const;
type StepId = (typeof STEPS)[number];
/** Spotlight target per step; step 1 points at the headline itself ("click any text to edit"). */
const target = (s: StepId) =>
  (s === "canvas" ? document.querySelector('[data-tour="canvas"] [data-testid="banner-stage"] [data-qa="headline"]') : null)
  ?? document.querySelector(`[data-tour="${s}"]`);
const SEEN_KEY = "studio:tour-seen";

export function useTour() {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    if (navigator.webdriver || localStorage.getItem(SEEN_KEY)) return;
    const id = window.setTimeout(() => setOpen(true), 900);
    return () => window.clearTimeout(id);
  }, []);
  const close = React.useCallback(() => { setOpen(false); localStorage.setItem(SEEN_KEY, "1"); }, []);
  return { open, start: () => setOpen(true), close };
}

const visible = (el: Element | null): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
};

export function StudioTour({ open, onClose, onStep }: { open: boolean; onClose: () => void; onStep?: (s: StepId) => void }) {
  const t = useTranslations("studio.tour");
  const [i, setI] = React.useState(0);
  const [rect, setRect] = React.useState<DOMRect | null>(null);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const steps = React.useMemo(() => (open ? STEPS.filter((s) => visible(target(s))) : []), [open]);
  const step = steps[Math.min(i, steps.length - 1)];

  React.useEffect(() => { if (open) setI(0); }, [open]);
  React.useEffect(() => { if (open && step) onStep?.(step); }, [open, step, onStep]);

  // Track the target (layout shifts, resizes, scrolling panels).
  React.useLayoutEffect(() => {
    if (!open || !step) return;
    let raf = 0;
    const tick = () => {
      const el = target(step);
      const r = el?.getBoundingClientRect() ?? null;
      setRect((prev) => (r && prev && r.x === prev.x && r.y === prev.y && r.width === prev.width && r.height === prev.height ? prev : r));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [open, step]);

  React.useEffect(() => {
    if (!open) return;
    cardRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, steps.length - 1));
      else if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose, steps.length, i]);

  if (!open || !step || !rect || typeof document === "undefined") return null;

  const pad = 6;
  const hole = { x: rect.left - pad, y: rect.top - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 };
  const W = Math.min(340, window.innerWidth - 32);
  // Card beside the target when there is room, otherwise below/above it.
  const roomRight = window.innerWidth - (hole.x + hole.w) - 16;
  const roomLeft = hole.x - 16;
  let left: number; let top: number;
  if (roomRight >= W) { left = hole.x + hole.w + 12; top = hole.y; }
  else if (roomLeft >= W) { left = hole.x - W - 12; top = hole.y; }
  else { left = Math.min(Math.max(16, hole.x + hole.w / 2 - W / 2), window.innerWidth - W - 16); top = hole.y + hole.h + 12 > window.innerHeight - 220 ? Math.max(16, hole.y - 232) : hole.y + hole.h + 12; }
  top = Math.min(Math.max(16, top), window.innerHeight - 236);
  const last = i >= steps.length - 1;

  return createPortal(
    <div className="fixed inset-0 z-[80]" data-testid="studio-tour">
      {/* Dim everything except the target; clicks outside the card do nothing (no accidental edits). */}
      <div aria-hidden className="absolute rounded-xl transition-all duration-200 ease-out"
        style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, boxShadow: "0 0 0 9999px rgb(5 8 20 / 0.62), 0 0 0 2px var(--accent)" }} />
      <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" tabIndex={-1}
        className="absolute flex flex-col gap-3 rounded-2xl border border-line-strong bg-elevated p-4 shadow-2xl outline-none transition-all duration-200 ease-out"
        style={{ left, top, width: W }}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-accent-ink">{t("count", { n: i + 1, total: steps.length })}</p>
          <button type="button" onClick={onClose} aria-label={t("skip")} className="-me-1 -mt-1 grid size-7 place-items-center rounded-md text-subtle hover:bg-hover hover:text-fg"><X className="size-4" /></button>
        </div>
        <h2 id="tour-title" className="text-[15px] font-semibold leading-snug">{t(`${step}.title`)}</h2>
        <p id="tour-body" className="text-[13px] leading-relaxed text-muted">{t(`${step}.body`)}</p>
        <div className="mt-1 flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>{t("skip")}</Button>
          <span className="ms-auto" />
          {i > 0 && <Button size="sm" variant="secondary" aria-label={t("back")} onClick={() => setI(i - 1)}><ArrowLeft className="rtl:-scale-x-100" /></Button>}
          <Button size="sm" variant="primary" onClick={() => (last ? onClose() : setI(i + 1))} data-testid="tour-next">
            {last ? t("done") : t("next")}{!last && <ArrowRight className="rtl:-scale-x-100" />}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
