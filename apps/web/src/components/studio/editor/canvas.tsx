"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Check, Sparkles } from "lucide-react";
import {
  ARTBOARDS, Banner, BANNER_H, BANNER_W, FeaturedCardArt, PostArt, PROFILE_FRAME_Y, ProfilePhotoArt, Scaled,
  type BannerSpec, type HeadlinePart,
} from "@banner/templates";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { LIMITS, textToHeadline } from "@/lib/studio/guardrails";
import { headlineText } from "@/lib/studio/doc";
import type { About, StudioDoc } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import type { StudioStore } from "./store";

export type Artboard = "banner" | "profile" | "featured" | "posts";
export type Zoom = "fit" | 1 | 2;

/** Ideal photo placement (template constants): eyes at (606, 150) in banner px. */
const EYES = { x: 606, y: 150 };
const SNAP_PX = 8;
const SNAP_ZOOM = 0.025;

type Rect = { x: number; y: number; w: number; h: number };
type BannerField = "eyebrow" | "headline" | "subline" | "chip" | "cta" | "proof";
type Editing =
  | { board: "banner"; field: BannerField; index?: number }
  | { board: "featured"; card: number; field: "kicker" | "title" | "body" | "cta" }
  | { board: "posts"; card: number; field: "kicker" | "text" | "footer" };

const ROLE_FIELD: Record<string, BannerField | "panel:stats" | "panel:logos"> = {
  headline: "headline", accent: "headline", eyebrow: "eyebrow", role: "eyebrow", subline: "subline", chip: "chip", cta: "cta",
  proof: "proof", stats: "panel:stats", logo: "panel:logos", "brand-logo": "panel:logos",
};

export function Canvas({ store, spec, artboard, zoom, about, compare, onFocusPanel, onBannerRoot, onPhotoTab, showFrame }: {
  store: StudioStore;
  spec: BannerSpec;
  artboard: Artboard;
  zoom: Zoom;
  about: About;
  compare?: { spec: BannerSpec; name: string } | null;
  onFocusPanel: (what: "stats" | "logos" | "photo" | "content") => void;
  onBannerRoot: (el: HTMLElement | null) => void;
  onPhotoTab: () => void;
  showFrame: boolean;
}) {
  const t = useTranslations("studio.canvas");
  const box = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  React.useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const person = { name: about.name, role: about.role };
  const pad = size.w < 640 ? 16 : 32;

  return (
    <div ref={box} id="main" className={cn("relative min-h-0 flex-1 dot-grid", zoom === "fit" ? "overflow-hidden" : "overflow-auto")}
      aria-label={t("label")} role="region">
      {size.w > 0 && (
        <div className={cn("flex min-h-full min-w-full", zoom === "fit" ? "items-center justify-center" : "items-start justify-start")} style={{ padding: pad }}>
          {compare && artboard === "banner" ? (
            <CompareView a={spec} b={compare.spec} bName={compare.name} width={Math.min(size.w - pad * 2, 1584)} />
          ) : artboard === "banner" ? (
            <BannerStage store={store} spec={spec} scale={zoom === "fit" ? Math.min((size.w - pad * 2) / BANNER_W, (size.h - pad * 2 - 80) / BANNER_H) : zoom}
              onFocusPanel={onFocusPanel} onRoot={onBannerRoot} onPhotoTab={onPhotoTab} />
          ) : artboard === "profile" ? (
            <ProfileStage store={store} spec={spec} name={about.name} showFrame={showFrame}
              scale={zoom === "fit" ? Math.min((size.w - pad * 2) / 800, (size.h - pad * 2) / 800, 0.8) : zoom} />
          ) : (
            <KitStage store={store} spec={spec} board={artboard} person={person}
              width={zoom === "fit" ? size.w - pad * 2 : (artboard === "featured" ? ARTBOARDS.featured.w : ARTBOARDS.post.w) * (zoom as number)}
              height={size.h - pad * 2} fit={zoom === "fit"} />
          )}
        </div>
      )}
    </div>
  );
}

/* ── Banner: inline editing, click-to-accent, photo drag/zoom with snapping ── */

function BannerStage({ store, spec, scale, onFocusPanel, onRoot, onPhotoTab }: {
  store: StudioStore; spec: BannerSpec; scale: number; onFocusPanel: (w: "stats" | "logos" | "photo" | "content") => void; onRoot: (el: HTMLElement | null) => void; onPhotoTab: () => void;
}) {
  const t = useTranslations("studio.canvas");
  const stage = React.useRef<HTMLDivElement>(null);
  const [hover, setHover] = React.useState<{ rect: Rect; label: string } | null>(null);
  const [editing, setEditing] = React.useState<Editing | null>(null);
  const [editRect, setEditRect] = React.useState<Rect | null>(null);
  const [drag, setDrag] = React.useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const [snapped, setSnapped] = React.useState(false);
  const adj = spec.photoAdjust ?? { dx: 0, dy: 0, zoom: 1 };

  const root = () => stage.current?.querySelector<HTMLElement>("[data-ready]") ?? null;
  React.useEffect(() => { onRoot(root()); });

  const relRect = (el: Element): Rect => {
    const s = stage.current!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
  };

  const findEl = React.useCallback((e: Editing): Element | null => {
    const r = stage.current;
    if (!r || e.board !== "banner") return null;
    if (e.field === "chip") return r.querySelectorAll("[data-chip]")[e.index ?? 0] ?? null;
    if (e.field === "eyebrow") return r.querySelector('[data-qa="eyebrow"],[data-qa="role"]');
    return r.querySelector(`[data-qa="${e.field}"]`);
  }, []);

  // Keep the editor anchored while the text (and its fitted size) changes.
  React.useLayoutEffect(() => {
    if (!editing) return setEditRect(null);
    const el = findEl(editing);
    setEditRect(el ? relRect(el) : null);
  }, [editing, spec, scale, findEl]);

  const hit = (target: EventTarget | null) => {
    const el = (target as Element | null)?.closest?.("[data-qa],[data-photo]");
    return el && stage.current?.contains(el) ? el : null;
  };

  const onMove = (e: React.PointerEvent) => {
    if (drag) {
      let dx = drag.dx + (e.clientX - drag.x) / scale;
      let dy = drag.dy + (e.clientY - drag.y) / scale;
      const snap = Math.abs(dx) < SNAP_PX && Math.abs(dy) < SNAP_PX;
      if (snap) { dx = 0; dy = 0; }
      setSnapped(snap);
      store.update((d) => ({ ...d, banner: { ...d.banner, photoAdjust: { zoom: adj.zoom, dx: Math.round(dx), dy: Math.round(dy) } } }), "photo-drag");
      return;
    }
    const el = hit(e.target);
    if (!el) return setHover(null);
    const role = el.getAttribute("data-qa");
    setHover({ rect: relRect(el), label: role ? t(`roles.${ROLE_FIELD[role]?.replace("panel:", "") ?? "headline"}` as never) : t("roles.photo") });
  };

  const onDown = (e: React.PointerEvent) => {
    const el = hit(e.target);
    if (el?.hasAttribute("data-photo")) {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDrag({ x: e.clientX, y: e.clientY, dx: adj.dx, dy: adj.dy });
      setEditing(null);
      e.preventDefault();
    }
  };

  const onClick = (e: React.MouseEvent) => {
    if (drag) return;
    const el = hit(e.target);
    if (!el) return setEditing(null);
    if (el.hasAttribute("data-photo")) return;
    const role = el.getAttribute("data-qa")!;
    const f = ROLE_FIELD[role];
    if (!f) return;
    if (f === "panel:stats") return onFocusPanel("stats");
    if (f === "panel:logos") return onFocusPanel("logos");
    if (f === "headline" && editing?.board === "banner" && editing.field === "headline") {
      // Second click on a word while editing the headline → that word becomes the accent.
      const part = (e.target as Element).closest("[data-part]");
      if (part) {
        const i = Number(part.getAttribute("data-part"));
        store.update((d) => ({ ...d, banner: { ...d.banner, headline: d.banner.headline.map((p, k) => (k === i ? { t: p.t, accent: true } : { t: p.t })) } }));
        return;
      }
    }
    const index = f === "chip" ? Array.from(stage.current!.querySelectorAll("[data-chip]")).indexOf(el.closest("[data-chip]")!) : undefined;
    setEditing({ board: "banner", field: f, index });
  };

  // Scroll on the photo = zoom (native listener: must be non-passive to stop the page scrolling).
  React.useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.target as Element).closest?.("[data-photo]")) return;
      e.preventDefault();
      const cur = store.doc.banner.photoAdjust ?? { dx: 0, dy: 0, zoom: 1 };
      let z = (cur.zoom ?? 1) - e.deltaY * 0.0012;
      const snap = Math.abs(z - 1) < SNAP_ZOOM;
      if (snap) z = 1;
      setSnapped(snap);
      store.update((d) => ({ ...d, banner: { ...d.banner, photoAdjust: { dx: cur.dx ?? 0, dy: cur.dy ?? 0, zoom: Math.round(z * 1000) / 1000 } } }), "photo-zoom");
    };
    s.addEventListener("wheel", onWheel, { passive: false });
    return () => s.removeEventListener("wheel", onWheel);
  }, [store]);

  const w = BANNER_W * scale;
  const h = BANNER_H * scale;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        ref={stage}
        className={cn("relative shrink-0 overflow-visible rounded-[6px] shadow-[0_30px_80px_-30px_rgb(0_0_0/0.7)] ring-1 ring-line", drag ? "cursor-grabbing" : "")}
        style={{ width: w, height: h }}
        onPointerMove={onMove}
        onPointerDown={onDown}
        onPointerUp={() => { setDrag(null); setTimeout(() => setSnapped(false), 600); }}
        onPointerLeave={() => !drag && setHover(null)}
        onClick={onClick}
        data-testid="banner-stage"
      >
        <div className="absolute inset-0 overflow-hidden rounded-[6px] [&_[data-photo]]:cursor-grab [&_[data-qa]]:cursor-text">
          <Scaled w={BANNER_W} h={BANNER_H} scale={scale}><Banner spec={spec} /></Scaled>
        </div>
        {/* Hover outline */}
        {hover && !drag && (!editing || hover.rect.x !== editRect?.x) && (
          <div aria-hidden className="pointer-events-none absolute rounded-[3px] border border-dashed border-white/70" style={{ left: hover.rect.x - 3, top: hover.rect.y - 3, width: hover.rect.w + 6, height: hover.rect.h + 6 }}>
            <span className="absolute -top-5 start-0 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">{hover.label}</span>
          </div>
        )}
        {/* Snap guides at the ideal head position */}
        {snapped && spec.photo && (
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute inset-y-0 w-px bg-accent" style={{ left: (EYES.x + adj.dx) * scale }} />
            <div className="absolute inset-x-0 h-px bg-accent" style={{ top: (EYES.y + adj.dy) * scale }} />
            <span className="absolute rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-on-accent" style={{ left: (EYES.x + adj.dx) * scale + 6, top: (EYES.y + adj.dy) * scale + 6 }}>{t("snapped")}</span>
          </div>
        )}
        {editing && editRect && (
          <>
            <div aria-hidden className="pointer-events-none absolute rounded-[3px] ring-2 ring-accent" style={{ left: editRect.x - 3, top: editRect.y - 3, width: editRect.w + 6, height: editRect.h + 6 }} />
            <InlineEditor key={`${editing.board}-${"field" in editing ? editing.field : ""}-${"index" in editing ? editing.index : ""}`}
              editing={editing} store={store} onClose={() => setEditing(null)}
              style={{ left: Math.max(0, Math.min(editRect.x, w - 380)), top: h + 12 }} />
          </>
        )}
      </div>
      <p className={cn("text-xs text-subtle transition-opacity", editing && "opacity-0")}>
        {spec.photo ? t("hintPhoto") : t("hint")}{" "}
        {!spec.photo && <button type="button" onClick={onPhotoTab} className="font-medium text-accent-ink underline-offset-2 hover:underline">{t("addPhoto")}</button>}
      </p>
    </div>
  );
}

/** Floating editor anchored to the clicked text; edits apply live (< 100 ms) and go through the guardrails. */
function InlineEditor({ editing, store, onClose, style }: { editing: Editing; store: StudioStore; onClose: () => void; style: React.CSSProperties }) {
  const t = useTranslations("studio.canvas");
  const d = store.doc;
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  let value = "";
  let max = 60;
  let multiline = false;
  let set: (v: string) => void = () => undefined;
  let label = "";
  if (editing.board === "banner") {
    const b = d.banner;
    label = t(`roles.${editing.field}` as never);
    const upd = (patch: Partial<typeof b>) => store.update((x) => ({ ...x, banner: { ...x.banner, ...patch } }), `inline:${editing.field}:${editing.index ?? ""}`);
    switch (editing.field) {
      case "eyebrow": value = b.eyebrow; max = LIMITS.eyebrow; set = (v) => upd({ eyebrow: v }); break;
      case "headline": value = headlineText(b.headline); max = LIMITS.headlineChars; set = (v) => upd({ headline: textToHeadline(v, b.headline) }); break;
      case "subline": value = b.subline ?? ""; max = LIMITS.subline; multiline = true; set = (v) => upd({ subline: v }); break;
      case "cta": value = b.cta ?? ""; max = LIMITS.cta; set = (v) => upd({ cta: v }); break;
      case "chip": {
        const i = editing.index ?? 0;
        value = b.chips?.[i] ?? ""; max = LIMITS.chip;
        set = (v) => upd({ chips: (b.chips ?? []).map((c, k) => (k === i ? v : c)) });
        break;
      }
      case "proof": {
        if (b.proof?.type === "avatars") { const p = b.proof; value = p.label; max = LIMITS.proofLabel; set = (v) => upd({ proof: { ...p, label: v } }); }
        break;
      }
    }
  } else if (editing.board === "featured") {
    const c = d.featured[editing.card];
    const f = editing.field;
    label = t(`kit.${f}` as never);
    value = c[f]; max = f === "title" ? LIMITS.featuredTitle : f === "body" ? LIMITS.featuredBody : f === "cta" ? LIMITS.featuredCta : LIMITS.featuredKicker;
    multiline = f === "body" || f === "title";
    set = (v) => store.update((x) => ({ ...x, featured: x.featured.map((k, i) => (i === editing.card ? { ...k, [f]: v } : k)) }), `inline:f${editing.card}:${f}`);
  } else {
    const c = d.posts[editing.card];
    const f = editing.field;
    label = t(`kit.${f}` as never);
    value = c[f]; max = f === "text" ? LIMITS.postText : f === "footer" ? LIMITS.postFooter : LIMITS.postKicker;
    multiline = f === "text";
    set = (v) => store.update((x) => ({ ...x, posts: x.posts.map((k, i) => (i === editing.card ? { ...k, [f]: v } : k)) }), `inline:p${editing.card}:${f}`);
  }
  const accentable = (editing.board === "featured" && editing.field === "title") || (editing.board === "posts" && editing.field === "text");

  return (
    <div ref={ref} role="dialog" aria-label={t("editing", { what: label })} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}
      className="absolute z-30 w-[min(380px,calc(100vw-32px))] animate-fade-up rounded-xl border border-line-strong bg-elevated p-3 shadow-pop" style={style}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium text-muted">{label}</span>
        <span className={cn("text-2xs tabular-nums", value.length >= max ? "text-warning" : "text-subtle")}>{value.length}/{max}</span>
      </div>
      {multiline ? (
        <Textarea autoFocus rows={3} value={value} maxLength={max} onChange={(e) => set(e.target.value)} aria-label={label}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onClose(); }} />
      ) : (
        <Input autoFocus value={value} maxLength={max} onChange={(e) => set(e.target.value)} aria-label={label}
          onKeyDown={(e) => { if (e.key === "Enter") onClose(); }} />
      )}
      {editing.board === "banner" && editing.field === "headline" && <AccentPicker store={store} />}
      {accentable && <p className="mt-2 text-2xs text-subtle">{t("starsHint")}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-2xs text-subtle">{t("liveHint")}</span>
        <Button size="sm" variant="secondary" onClick={onClose}><Check />{t("done")}</Button>
      </div>
    </div>
  );
}

/** Headline words as buttons: click one to make it THE accent word (exactly one, enforced). */
export function AccentPicker({ store }: { store: StudioStore }) {
  const t = useTranslations("studio.canvas");
  const parts = store.doc.banner.headline;
  const sugg = store.doc.copy?.options ?? [];
  return (
    <div className="mt-3">
      <p className="text-2xs font-medium uppercase tracking-wider text-subtle">{t("accentWord")}</p>
      <div role="radiogroup" aria-label={t("accentWord")} className="mt-1.5 flex flex-wrap gap-1">
        {parts.map((p, i) => (
          <button key={i} type="button" role="radio" aria-checked={!!p.accent}
            onClick={() => store.update((d) => ({ ...d, banner: { ...d.banner, headline: d.banner.headline.map((q, k) => (k === i ? { t: q.t, accent: true } : { t: q.t })) } }))}
            className={cn("h-7 rounded-md border px-2 text-[13px] transition-colors",
              p.accent ? "border-transparent bg-accent text-on-accent font-serif italic" : "border-line-strong text-muted hover:text-fg")}>
            {p.t}
          </button>
        ))}
      </div>
      {sugg.length > 0 && (
        <>
          <p className="mt-3 text-2xs font-medium uppercase tracking-wider text-subtle">{t("suggestions")}</p>
          <div className="mt-1.5 flex flex-col gap-1">
            {sugg.slice(0, 3).map((h, i) => <SuggestionButton key={i} parts={h} onPick={() => store.update((d) => ({ ...d, banner: { ...d.banner, headline: h } }))} />)}
          </div>
        </>
      )}
    </div>
  );
}

export function SuggestionButton({ parts, onPick, active }: { parts: HeadlinePart[]; onPick: () => void; active?: boolean }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={active}
      className={cn("flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-start text-[13px] leading-snug transition-colors",
        active ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong hover:bg-hover")}>
      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-ink" />
      <span>{parts.map((p, i) => <React.Fragment key={i}>{i > 0 && " "}{p.accent ? <em className="accent-serif text-accent-ink">{p.t}</em> : p.t}</React.Fragment>)}</span>
    </button>
  );
}

/* ── Profile photo: circle mask, drag + scroll, frame warning zone ── */

function ProfileStage({ store, spec, name, scale, showFrame }: { store: StudioStore; spec: BannerSpec; name: string; scale: number; showFrame: boolean }) {
  const t = useTranslations("studio.canvas");
  const S = ARTBOARDS.profile.w;
  const art = store.doc.profile;
  const ref = React.useRef<HTMLDivElement>(null);
  const [drag, setDrag] = React.useState<{ x: number; y: number; ax: number; ay: number } | null>(null);
  const [snapped, setSnapped] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = store.doc.profile;
      let z = cur.zoom - e.deltaY * 0.0015;
      const snap = Math.abs(z - 1) < SNAP_ZOOM;
      if (snap) z = 1;
      setSnapped(snap);
      store.update((d) => ({ ...d, profile: { ...d.profile, zoom: Math.round(z * 1000) / 1000 } }), "profile-zoom");
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [store]);
  const px = S * scale;
  return (
    <div className="flex flex-col items-center gap-3">
      <div ref={ref} data-testid="profile-stage"
        className={cn("relative shrink-0 touch-none overflow-hidden rounded-[6px] ring-1 ring-line", drag ? "cursor-grabbing" : "cursor-grab")}
        style={{ width: px, height: px }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ x: e.clientX, y: e.clientY, ax: art.x, ay: art.y }); }}
        onPointerMove={(e) => {
          if (!drag) return;
          let x = drag.ax + ((e.clientX - drag.x) / px) * 100;
          let y = drag.ay + ((e.clientY - drag.y) / px) * 100;
          const snap = Math.abs(x) < 1.2 && Math.abs(y) < 1.2;
          if (snap) { x = 0; y = 0; }
          setSnapped(snap);
          store.update((d) => ({ ...d, profile: { ...d.profile, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } }), "profile-drag");
        }}
        onPointerUp={() => { setDrag(null); setTimeout(() => setSnapped(false), 600); }}>
        <Scaled w={S} h={S} scale={scale}><ProfilePhotoArt spec={spec} art={art} name={name} /></Scaled>
        {/* Live circle mask: what LinkedIn shows. */}
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at center, transparent calc(50% - 1px), rgb(10 10 11 / 0.72) 50%)" }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full border border-dashed border-white/40" />
        {showFrame && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 border-t-2 border-dashed border-warning/90 bg-warning/15" style={{ top: PROFILE_FRAME_Y * px }}>
            <span className="absolute end-2 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">{t("frameZone")}</span>
          </div>
        )}
        {snapped && (
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute inset-y-0 left-1/2 w-px bg-accent" />
            <div className="absolute inset-x-0 h-px bg-accent" style={{ top: 0.44 * px }} />
          </div>
        )}
      </div>
      <p className="text-xs text-subtle">{t("hintProfile")}</p>
    </div>
  );
}

/* ── Featured cards / posts: same brand, click any text to edit ── */

function KitStage({ store, spec, board, person, width, height, fit }: {
  store: StudioStore; spec: BannerSpec; board: "featured" | "posts"; person: { name: string; role: string }; width: number; height: number; fit: boolean;
}) {
  const [editing, setEditing] = React.useState<Editing | null>(null);
  const [rect, setRect] = React.useState<Rect | null>(null);
  const wrap = React.useRef<HTMLDivElement>(null);
  const items: StudioDoc["featured"] | StudioDoc["posts"] = board === "featured" ? store.doc.featured : store.doc.posts;
  const A = board === "featured" ? ARTBOARDS.featured : ARTBOARDS.post;
  const cols = board === "featured" ? (width > 1100 ? 2 : 1) : (width > 700 ? 2 : 1);
  const gap = 24;
  let scale = (width - gap * (cols - 1)) / cols / A.w;
  if (fit && board === "posts") scale = Math.min(scale, (height - 40) / A.h);
  scale = Math.min(scale, fit ? 0.6 : scale);

  const click = (e: React.MouseEvent, card: number) => {
    const el = (e.target as Element).closest("[data-edit]");
    if (!el) return setEditing(null);
    const field = el.getAttribute("data-edit") as never;
    const s = wrap.current!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setRect({ x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height });
    setEditing(board === "featured" ? { board, card, field } : { board: "posts", card, field });
  };

  return (
    <div ref={wrap} className="relative grid w-fit gap-6" style={{ gridTemplateColumns: `repeat(${cols}, ${A.w * scale}px)` }} onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
      {items.map((c, i) => (
        <div key={c.id} className="group relative cursor-text overflow-hidden rounded-[6px] ring-1 ring-line [&_[data-edit]:hover]:outline-dashed [&_[data-edit]:hover]:outline-1 [&_[data-edit]:hover]:outline-white/60"
          onClick={(e) => click(e, i)} data-testid={`${board}-card-${i}`}>
          <Scaled w={A.w} h={A.h} scale={scale}>
            {board === "featured"
              ? <FeaturedCardArt spec={spec} card={c as StudioDoc["featured"][number]} person={person} />
              : <PostArt spec={spec} post={c as StudioDoc["posts"][number]} person={person} />}
          </Scaled>
        </div>
      ))}
      {editing && rect && (
        <>
          <div aria-hidden className="pointer-events-none absolute rounded-[3px] ring-2 ring-accent" style={{ left: rect.x - 3, top: rect.y - 3, width: rect.w + 6, height: rect.h + 6 }} />
          <InlineEditor editing={editing} store={store} onClose={() => setEditing(null)} style={{ left: Math.max(0, rect.x), top: rect.y + rect.h + 10 }} />
        </>
      )}
    </div>
  );
}

/* ── Compare: current vs a saved version, side by side ── */

function CompareView({ a, b, bName, width }: { a: BannerSpec; b: BannerSpec; bName: string; width: number }) {
  const t = useTranslations("studio.canvas");
  const scale = width / BANNER_W;
  return (
    <div className="flex flex-col gap-6" data-testid="compare-view">
      {[{ s: a, label: t("current") }, { s: b, label: bName }].map(({ s, label }) => (
        <figure key={label} className="flex flex-col gap-2">
          <figcaption className="flex items-center gap-2 text-xs font-medium text-muted"><span className="size-1.5 rounded-full bg-accent" />{label}</figcaption>
          <div className="overflow-hidden rounded-[6px] ring-1 ring-line"><Scaled w={BANNER_W} h={BANNER_H} scale={scale}><Banner spec={s} /></Scaled></div>
        </figure>
      ))}
    </div>
  );
}

