"use client";

/**
 * Style-specific decor, drawn BEHIND the content layer so the renderer's light/contrast check
 * measures it like any other light. Every decor:
 *  - is seeded (same spec → same pixels) and purely decorative (no data-qa, no invented facts:
 *    a card only shows numbers the user gave as their own stats);
 *  - fades out before the text column (`colStart`), so it never sits behind the headline;
 *  - is placed with logical properties (mirrors in RTL) and scales with `intensity` (0–1).
 */
import { useEffect, type CSSProperties, type ReactNode } from "react";
import type { Theme } from "./themes/types";
import { specDir, type BannerSpec } from "./spec";
import { BANNER_H, BANNER_W } from "./canvas";
import { rng, type Lighting } from "./lighting/engine";
import { lightColors } from "./lighting/Background";
import { rawContent } from "./content";
import type { SpecialDecor } from "../styles/types";

type DecorProps = {
  kind: SpecialDecor;
  intensity: number;
  theme: Theme;
  lighting: Lighting;
  spec: BannerSpec;
  /** Inline-start of the text column (banner px): decor fades out before it. */
  colStart: number;
  /** Spotlight layout: the person stands at the inline END. */
  photoEnd: boolean;
  /** A cutout stands in the banner (at the inline start unless photoEnd). */
  hasPhoto: boolean;
  onReady: (ready: boolean) => void;
};

export function SpecialDecorLayer(p: DecorProps) {
  const { onReady } = p;
  useEffect(() => onReady(true), [onReady]);
  const body = DECORS[p.kind]?.(p);
  if (!body) return null;
  return (
    <div aria-hidden data-layer="decor" data-decor={p.kind} style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {body}
    </div>
  );
}

const DECORS: Partial<Record<SpecialDecor, (p: DecorProps) => ReactNode>> = {
  swirls: (p) => <Swirls {...p} />,
  particles: (p) => <Particles {...p} />,
  testimonials: (p) => <TestimonialWall {...p} />,
  dashboard: (p) => <DashboardCard {...p} />,
};

/** Horizontal fade (logical): opaque at the start, gone just before the text column. */
function fadeBefore(colStart: number, softness = 220, rtl = false): CSSProperties {
  const end = Math.max(0, colStart - 24);
  const start = Math.max(0, end - softness);
  const mask = `linear-gradient(to ${rtl ? "left" : "right"}, #000 0px, #000 ${start}px, transparent ${end}px)`;
  return { maskImage: mask, WebkitMaskImage: mask };
}

/* ── Swirls (Ember Noir): sweeping ribbons of warm light ─────────── */

function Swirls({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 7) ^ 0x5eed);
  const j = (n: number) => (r() - 0.5) * n;
  // Ribbons enter from the left ABOVE the profile-photo zones (y < 170 left of x 565) and sweep
  // up toward the top of the gap; one long arc rises from the floor behind the person.
  const ribbons = [
    `M -80 ${200 + j(20)} C 120 ${120 + j(30)}, 300 ${175 + j(30)}, 470 ${110 + j(20)} S 760 ${-10 + j(20)}, 900 -60`,
    `M -60 ${118 + j(20)} C 150 ${40 + j(20)}, 330 ${112 + j(20)}, 520 ${58 + j(16)} S 700 -20, 780 -70`,
    `M ${560 + j(40)} 460 C ${520 + j(30)} 330, ${600 + j(30)} 210, ${760 + j(30)} 120 S 960 20, 1040 -40`,
  ];
  const a = 0.55 + 0.45 * intensity;
  const rtl = specDir(spec) === "rtl";
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, mixBlendMode: "screen", transform: rtl ? "scaleX(-1)" : undefined, ...fadeBefore(colStart, 260) }}>
      <defs>
        <linearGradient id="sw-g" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={k.glow} stopOpacity="0" />
          <stop offset="0.35" stopColor={k.glow} stopOpacity="1" />
          <stop offset="0.7" stopColor={k.accent} stopOpacity="1" />
          <stop offset="1" stopColor={k.accentLight} stopOpacity="0" />
        </linearGradient>
        <filter id="sw-b1" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="22" /></filter>
        <filter id="sw-b2" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
      </defs>
      {ribbons.map((d, i) => {
        const w = i === 2 ? 0.8 : 1;
        return (
          <g key={i} opacity={a * w}>
            <path d={d} fill="none" stroke="url(#sw-g)" strokeWidth={70} filter="url(#sw-b1)" opacity={0.55} />
            <path d={d} fill="none" stroke="url(#sw-g)" strokeWidth={14} filter="url(#sw-b2)" opacity={0.85} />
            <path d={d} fill="none" stroke={k.accentLight} strokeWidth={1.6} opacity={0.75} />
          </g>
        );
      })}
    </svg>
  );
}

/* ── Particles (Gold Prestige): floating specks + soft bokeh ─────── */

function Particles({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 11) ^ 0xb0c3);
  const rtl = specDir(spec) === "rtl";
  const dots: { x: number; y: number; s: number; o: number; blur: number }[] = [];
  const n = Math.round(70 + 50 * intensity);
  for (let i = 0; i < n && dots.length < n; i++) {
    // Denser near the light (top of the gap), thinning toward the text.
    const x = Math.pow(r(), 1.25) * (colStart + 120);
    const y = Math.pow(r(), 1.4) * BANNER_H;
    const bokeh = r() < 0.26;
    const inColumn = x > colStart - 30 && y > 40 && y < BANNER_H - 40;
    if (inColumn && bokeh) continue; // only tiny specks may drift over the text column
    dots.push({ x, y, s: bokeh ? 10 + r() * 22 : 1.4 + r() * 2.8, o: bokeh ? 0.18 + r() * 0.26 : 0.5 + r() * 0.5, blur: bokeh ? 3 + r() * 6 : r() < 0.5 ? 0.6 : 0 });
  }
  return (
    <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", transform: rtl ? "scaleX(-1)" : undefined, opacity: 0.6 + 0.4 * intensity }}>
      {dots.map((d, i) => (
        <span key={i} style={{
          position: "absolute", left: d.x, top: d.y, width: d.s, height: d.s, borderRadius: "50%", transform: "translate(-50%, -50%)",
          background: `radial-gradient(circle, ${k.accentLight} 0%, ${k.accent} 45%, transparent 72%)`,
          opacity: d.o, filter: d.blur ? `blur(${d.blur}px)` : undefined,
        }} />
      ))}
    </div>
  );
}

/* ── Testimonial wall (Midnight Glow): blurred review cards in the background ── */

function TestimonialWall({ theme, intensity, colStart, spec }: DecorProps) {
  const c = theme.colors;
  const light = theme.polarity === "light";
  const cardW = 196, cardH = 112, gap = 16;
  const cols = Math.max(1, Math.floor((colStart - 30) / (cardW + gap)) + 1);
  const cards: { x: number; y: number }[] = [];
  for (let col = 0; col < cols; col++) {
    const offset = col % 2 ? -cardH / 2 : -18;
    for (let y = offset; y < BANNER_H; y += cardH + gap) cards.push({ x: 18 + col * (cardW + gap), y });
  }
  const ink = light ? "rgba(20,40,90," : "rgba(255,255,255,";
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 0.35 + 0.45 * intensity, filter: "blur(1.6px)", ...fadeBefore(colStart, 300, specDir(spec) === "rtl") }}>
      {cards.map((p, i) => (
        <div key={i} style={{
          position: "absolute", insetInlineStart: p.x, top: p.y, width: cardW, height: cardH, borderRadius: 14,
          background: `${ink}0.045)`, border: `1px solid ${ink}0.09)`, padding: 14, boxSizing: "border-box",
          display: "flex", flexDirection: "column", gap: 8,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 20, height: 20, borderRadius: 999, background: `linear-gradient(140deg, ${c.glow}, ${c.glow2})`, opacity: 0.8 }} />
            <span style={{ width: 70, height: 6, borderRadius: 3, background: `${ink}0.28)` }} />
            <span style={{ flex: 1 }} />
            <span style={{ display: "flex", gap: 2 }}>{Array.from({ length: 5 }, (_, s) => <span key={s} style={{ width: 6, height: 6, borderRadius: 1, background: c.accent, opacity: 0.7, transform: "rotate(45deg)" }} />)}</span>
          </div>
          {[1, 0.92, 0.6].map((w, l) => <span key={l} style={{ width: `${w * 100}%`, height: 5, borderRadius: 3, background: `${ink}0.16)` }} />)}
        </div>
      ))}
    </div>
  );
}

/* ── Dashboard card (Clean Light): a mini results card on the start side ── */

function DashboardCard({ theme, intensity, spec, hasPhoto, photoEnd }: DecorProps) {
  // The card needs the empty start side: with the person standing there it only adds clutter.
  if (hasPhoto && !photoEnd) return null;
  const c = theme.colors;
  const light = theme.polarity === "light";
  const stat = rawContent(spec).stats?.[0];
  const W = 300, H = 196;
  // Smooth rising curve + 6 bars (shapes only; the only number shown is the user's own stat).
  const pts = [0.72, 0.62, 0.66, 0.48, 0.52, 0.34, 0.22];
  const path = pts.map((v, i) => `${i ? "L" : "M"} ${18 + (i * (W - 36)) / (pts.length - 1)} ${v * 70 + 96}`).join(" ");
  return (
    <div style={{
      position: "absolute", insetInlineStart: 236, top: 92, width: W, height: H, borderRadius: 18, boxSizing: "border-box",
      background: light ? "rgba(255,255,255,0.82)" : "rgba(255,255,255,0.06)",
      border: `1px solid ${light ? "rgba(30,50,110,0.10)" : "rgba(255,255,255,0.12)"}`,
      boxShadow: light ? "0 24px 60px -24px rgba(30,60,140,0.35)" : "0 24px 60px -24px rgba(0,0,0,0.6)",
      opacity: 0.55 + 0.45 * intensity, padding: 18, fontFamily: "inherit",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: 3, background: c.accent }} />
        <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ width: 84, height: 6, borderRadius: 4, background: light ? "rgba(11,21,51,0.2)" : "rgba(255,255,255,0.22)" }} />
          <span style={{ width: 52, height: 5, borderRadius: 4, background: light ? "rgba(11,21,51,0.1)" : "rgba(255,255,255,0.12)" }} />
        </span>
        <span style={{ flex: 1 }} />
        <span style={{ display: "grid", placeItems: "center", width: 26, height: 18, borderRadius: 999, background: `${c.accent}1f` }}>
          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 7 L5 3 L8 7" fill="none" stroke={c.accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
      {stat ? (
        <div style={{ marginTop: 12, fontSize: 30, fontWeight: 650, letterSpacing: "-0.03em", color: c.text, opacity: 0.88 }}>{stat.value}</div>
      ) : (
        <div style={{ marginTop: 16, width: 132, height: 18, borderRadius: 6, background: light ? "rgba(11,21,51,0.12)" : "rgba(255,255,255,0.14)" }} />
      )}
      <svg width={W - 36} height={H - 72} viewBox={`18 ${stat ? 70 : 70} ${W - 36} ${H - 72}`} style={{ position: "absolute", left: 18, bottom: 14 }}>
        <defs>
          <linearGradient id="db-f" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c.accent} stopOpacity="0.22" />
            <stop offset="1" stopColor={c.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${path} L ${W - 18} 190 L 18 190 Z`} fill="url(#db-f)" />
        <path d={path} fill="none" stroke={c.accent} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((v, i) => i === pts.length - 1 && (
          <circle key={i} cx={18 + (i * (W - 36)) / (pts.length - 1)} cy={v * 70 + 96} r={4.5} fill={light ? "#fff" : c.baseTo} stroke={c.accent} strokeWidth={2.4} />
        ))}
      </svg>
    </div>
  );
}
