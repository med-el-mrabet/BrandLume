"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Theme } from "../themes/types";
import type { HeadlinePart, Photo } from "../spec";
import { Grain, Lighting, baseBackground, type LightingProps } from "./light";

/** Marks an element for the renderer's measurements (see packages/renderer/src/layout.ts). */
export const qa = (role: string, kind: "text" | "box") => ({ "data-qa": role, "data-qa-kind": kind });

/**
 * Canvas for one kit item. After fonts + images are ready it fits every `[data-fit]` text
 * (shrinks from max to min px until it fits its line budget AND its `[data-fit-box]` container),
 * flags `data-overflow="true"` when something still doesn't fit, then sets `data-ready`.
 */
export function KitCanvas({ theme, w, h, light, children, attempt = 0 }: {
  theme: Theme; w: number; h: number; light?: Omit<LightingProps, "theme"> | false; children: ReactNode; attempt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      const root = ref.current;
      if (cancelled || !root) return;
      await Promise.all(Array.from(root.querySelectorAll("img")).map((img) => img.decode().catch(() => undefined)));
      let overflow = false;
      root.querySelectorAll<HTMLElement>("[data-fit]").forEach((el) => {
        const max = Number(el.dataset.fitMax), min = Number(el.dataset.fitMin);
        const lines = Number(el.dataset.fitLines), lh = Number(el.dataset.fitLh);
        // No fit box → only the element's own line budget (the root's scrollHeight includes the
        // oversized blurred light layers, so it can never be the container).
        const box = el.closest<HTMLElement>("[data-fit-box]");
        let size = max;
        const fits = () => {
          el.style.fontSize = `${size}px`;
          return el.scrollHeight <= size * lh * lines + 4 && (!box || box.scrollHeight <= box.clientHeight + 1)
            && el.scrollWidth <= el.clientWidth + 1;
        };
        while (size > min && !fits()) size -= 1;
        if (!fits()) overflow = true;
      });
      root.dataset.overflow = String(overflow);
      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
  }, []);
  return (
    <div ref={ref} data-ready={ready ? "true" : "false"} data-attempt={attempt} style={{
      position: "relative", width: w, height: h, overflow: "hidden", isolation: "isolate",
      fontFamily: theme.fonts.sans, color: theme.colors.text, background: baseBackground(theme),
    }}>
      {light !== false && <Lighting theme={theme} {...light} />}
      {children}
      <Grain theme={theme} />
    </div>
  );
}

/** Text that auto-fits (see KitCanvas). */
export function fit(max: number, min: number, lines: number, lh: number) {
  return { "data-fit": "", "data-fit-max": max, "data-fit-min": min, "data-fit-lines": lines, "data-fit-lh": lh };
}

/** Two-font headline: heavy tight sans + ONE italic-serif accent part in the accent gradient. */
export function Headline({ parts, theme, max, min, lines = 2, lh = 1.04, style, role = "headline" }: {
  parts: HeadlinePart[]; theme: Theme; max: number; min: number; lines?: number; lh?: number; style?: CSSProperties; role?: string;
}) {
  const c = theme.colors, f = theme.fonts;
  return (
    <h1 {...qa(role, "text")} {...fit(max, min, lines, lh)} style={{
      margin: 0, fontSize: max, lineHeight: lh, fontWeight: f.headlineWeight,
      letterSpacing: `${f.headlineTracking}em`, textWrap: "balance", color: c.text, ...style,
    }}>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && " "}
          {p.accent ? <Accent theme={theme}>{p.t}</Accent> : p.t}
        </span>
      ))}
    </h1>
  );
}

/** `repeat`: the same accent shown again on a mockup (book cover) — not a second accent. */
export function Accent({ theme, children, repeat }: { theme: Theme; children: ReactNode; repeat?: boolean }) {
  const c = theme.colors;
  return (
    <span {...(repeat ? { "data-accent-repeat": "" } : { "data-accent": "" })} style={{
      fontFamily: theme.fonts.serif, fontStyle: "italic", fontWeight: 400,
      fontSize: "1.1em", letterSpacing: "-0.01em", lineHeight: 0.9,
      background: `linear-gradient(100deg, ${c.accentLight} 0%, ${c.accent} 85%)`,
      WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
      paddingRight: "0.08em", marginRight: "-0.04em",
    }}>{children}</span>
  );
}

export function Eyebrow({ text, theme, size = 13 }: { text: string; theme: Theme; size?: number }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: size * 0.77, fontSize: size, fontWeight: 600,
      letterSpacing: "0.2em", textTransform: "uppercase", color: theme.colors.textSubtle,
    }}>
      <span style={{ width: size * 1.7, height: Math.max(1, size / 13), background: theme.colors.accent, opacity: 0.9 }} />
      <span {...qa("eyebrow", "text")}>{text}</span>
    </div>
  );
}

export const glassStyle = (theme: Theme, radius: number): CSSProperties => ({
  borderRadius: radius, background: theme.glass.fill, border: `1px solid ${theme.glass.border}`,
  backdropFilter: `blur(${theme.glass.blur}px)`, WebkitBackdropFilter: `blur(${theme.glass.blur}px)`,
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 30px 80px -30px rgba(0,0,0,.6)",
});

/** Glass pill with the accent dot (chips, kickers). */
export function Pill({ label, theme, size = 14, role = "chip" }: { label: string; theme: Theme; size?: number; role?: string }) {
  return (
    <span {...qa(role, "box")} style={{
      ...glassStyle(theme, 999), boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
      display: "inline-flex", alignItems: "center", gap: size * 0.57, height: size * 2.43, padding: `0 ${size}px`,
      fontSize: size, fontWeight: 500, color: theme.colors.text, whiteSpace: "nowrap",
    }}>
      <span style={{ width: size * 0.36, height: size * 0.36, borderRadius: 999, background: theme.colors.accent, boxShadow: `0 0 8px ${theme.colors.accent}` }} />
      {label}
    </span>
  );
}

/** Accent CTA pill with arrow disc; `cursor` adds the pointer arrow "clicking" it. */
export function Cta({ label, theme, size = 15, cursor }: { label: string; theme: Theme; size?: number; cursor?: boolean }) {
  const c = theme.colors;
  const h = size * 2.8;
  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <span {...qa("cta", "box")} style={{
        display: "inline-flex", alignItems: "center", gap: size * 0.67, height: h, padding: `0 ${size * 0.53}px 0 ${size * 1.33}px`,
        borderRadius: 999, background: `linear-gradient(180deg, ${c.accentLight} -40%, ${c.accent} 60%)`,
        color: c.onAccent, fontSize: size, fontWeight: 600, letterSpacing: "-0.01em", whiteSpace: "nowrap",
        boxShadow: `0 0 0 1px ${c.accentLight}55 inset, 0 ${size * 0.53}px ${size * 1.9}px -${size * 0.4}px ${c.accent}aa`,
      }}>
        {label}
        <span style={{
          width: h * 0.67, height: h * 0.67, borderRadius: 999, background: c.onAccent, color: c.accentLight,
          display: "grid", placeItems: "center", fontSize: size * 0.93,
        }}>→</span>
      </span>
      {cursor && <Cursor size={size * 2.2} style={{ position: "absolute", right: -size * 0.9, bottom: -size * 1.5 }} />}
    </span>
  );
}

/** macOS-style pointer arrow (white, dark outline, soft shadow). */
export function Cursor({ size, style }: { size: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ filter: "drop-shadow(0 4px 8px rgba(0,0,0,.45))", ...style }}>
      <path d="M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.6 20.7 L11.7 14.2 L18 14.2 Z" fill="#ffffff" stroke="#0b0b0f" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

export function Stars({ rating, theme, size = 22 }: { rating: number; theme: Theme; size?: number }) {
  const c = theme.colors;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.5 }}>
      <div style={{ display: "flex", gap: size * 0.12 }}>
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = Math.max(0, Math.min(1, rating - i));
          return (
            <svg key={i} width={size} height={size} viewBox="0 0 24 24">
              <defs>
                <linearGradient id={`s${i}`}>
                  <stop offset={fill} stopColor={c.accent} /><stop offset={fill} stopColor="rgba(255,255,255,.18)" />
                </linearGradient>
              </defs>
              <path d="M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.3l-6 3.3 1.3-6.7-5-4.7 6.8-.8z" fill={`url(#s${i})`} />
            </svg>
          );
        })}
      </div>
      <span {...qa("rating", "text")} style={{ fontSize: size * 0.82, fontWeight: 650, color: c.text, letterSpacing: "-0.02em" }}>
        {rating.toFixed(1)}
      </span>
    </div>
  );
}

/* ── Photo ──────────────────────────────────────────────────── */

type Geo = { width: number; height: number; eyesY: number; headTopY: number; eyesX: number; bottomCut?: number | null };
function geo(photo: Photo): { src: string; g: Geo } {
  if (typeof photo === "string") return { src: photo, g: { width: 1024, height: 1280, eyesY: 0.38, headTopY: 0.12, eyesX: 0.5 } };
  return { src: photo.files.relit, g: photo.canvas };
}

/**
 * Place a cutout so the head-top→eyes distance is `head` px with the eyes at (eyesX, eyesY).
 * Same rule as the banner: identical head size for everyone, whatever the original photo.
 * `fillBottom` (y px) zooms in (≤ 1.35×, about the eyes) when the cutout would end above it.
 */
export function cutoutBox(photo: Photo, head: number, eyesX: number, eyesY: number, fillBottom?: number) {
  const { src, g } = geo(photo);
  let height = head / (g.eyesY - g.headTopY);
  const cut = g.bottomCut ?? 1;
  if (fillBottom !== undefined) {
    const bottom = eyesY + (cut - g.eyesY) * height;
    if (bottom < fillBottom) height *= Math.min(1.35, (fillBottom - eyesY) / ((cut - g.eyesY) * height));
  }
  const width = height * (g.width / g.height);
  return { src, width, height, left: eyesX - g.eyesX * width, top: eyesY - g.eyesY * height };
}

export function Cutout({ photo, head, eyesX, eyesY, fillBottom, shadow = true }: {
  photo: Photo; head: number; eyesX: number; eyesY: number; fillBottom?: number; shadow?: boolean;
}) {
  const b = cutoutBox(photo, head, eyesX, eyesY, fillBottom);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={b.src} alt="" style={{
      position: "absolute", left: b.left, top: b.top, width: b.width, height: b.height,
      filter: shadow ? "drop-shadow(0 18px 40px rgba(0,0,0,.45))" : undefined,
    }} />
  );
}

/** The person in a lit circle: same light as the profile photo, so it reads as the same image. */
export function PhotoCircle({ photo, theme, size, ring = true, initials }: {
  photo?: Photo; theme: Theme; size: number; ring?: boolean; initials?: string;
}) {
  const c = theme.colors;
  return (
    <div {...qa("photo", "box")} style={{
      position: "relative", width: size, height: size, borderRadius: "50%", overflow: "hidden", flex: "none",
      background: `radial-gradient(circle at 50% 30%, ${c.glow} 0%, ${c.glow2} 45%, ${c.baseFrom} 100%)`,
      boxShadow: ring ? `0 0 0 ${Math.max(2, size / 60)}px ${c.accentLight}66, 0 0 ${size / 4}px -${size / 20}px ${c.accent}aa` : undefined,
      isolation: "isolate",
    }}>
      {photo
        ? <Cutout photo={photo} head={size * 0.28} eyesX={size / 2} eyesY={size * 0.44} fillBottom={size} shadow={false} />
        : <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: size * 0.36, fontWeight: 600, color: c.text, letterSpacing: "-0.03em" }}>{initials}</span>}
    </div>
  );
}

export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

/** Simple monogram mark: the person's initials in a glass tile. */
export function Monogram({ name, theme, size }: { name: string; theme: Theme; size: number }) {
  return (
    <span {...qa("logo", "box")} style={{
      ...glassStyle(theme, size * 0.28), boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1)",
      width: size, height: size, display: "inline-grid", placeItems: "center", flex: "none",
      fontFamily: theme.fonts.serif, fontStyle: "italic", fontSize: size * 0.52, color: theme.colors.accentLight,
    }}>{initialsOf(name)}</span>
  );
}

export function domainOf(url: string | undefined): string {
  if (!url) return "";
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}
