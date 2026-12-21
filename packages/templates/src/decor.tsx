"use client";

/**
 * Style-specific decor, drawn BEHIND the content layer so the renderer's light/contrast check
 * measures it like any other light. Every decor:
 *  - is seeded (same spec → same pixels) and purely decorative (no data-qa, no invented facts:
 *    a card only shows numbers the user gave as their own stats);
 *  - fades out before the text column (`colStart`), so it never sits behind the headline;
 *  - is placed with logical properties (mirrors in RTL) and scales with `intensity` (0–1).
 */
import { useEffect, useId, type CSSProperties, type ReactNode } from "react";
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
  /** Something (client logos, brand logo, role pill) sits in the top-left zone: decor keeps clear of it. */
  topLeft?: boolean;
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
  planet: (p) => <Planet {...p} />,
  "line-grid": (p) => <LineGrid {...p} />,
  curve: (p) => <Curve {...p} />,
  "beam-rays": (p) => <BeamRays {...p} />,
  sheen: (p) => <Sheen {...p} />,
  "color-blocks": (p) => <ColorBlocks {...p} />,
  collage: (p) => <Collage {...p} />,
  editorial: (p) => <Editorial {...p} />,
};

/** SVG ids must be unique per banner: a gallery shows many banners on one page. */
const useSvgId = () => useId().replace(/:/g, "");

/** Horizontal fade (logical): opaque at the start, gone just before the text column. */
function fadeBefore(colStart: number, softness = 220, rtl = false): CSSProperties {
  const end = Math.max(0, colStart - 24);
  const start = Math.max(0, end - softness);
  const mask = `linear-gradient(to ${rtl ? "left" : "right"}, #000 0px, #000 ${start}px, transparent ${end}px)`;
  return { maskImage: mask, WebkitMaskImage: mask };
}

/* ── Swirls (Ember Noir): sweeping ribbons of warm light ─────────── */

function Swirls({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const id = useSvgId();
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 7) ^ 0x5eed);
  const j = (n: number) => (r() - 0.5) * n;
  // Ribbons enter from the left ABOVE the profile-photo zones (y < 170 left of x 565) and sweep
  // up toward the top of the gap; one long arc rises from the floor behind the person.
  const ribbons = [
    `M -80 ${200 + j(20)} C 120 ${120 + j(30)}, 300 ${175 + j(30)}, 470 ${110 + j(20)} S 760 ${-10 + j(20)}, 900 -60`,
    `M -60 ${118 + j(20)} C 150 ${40 + j(20)}, 330 ${112 + j(20)}, 520 ${58 + j(16)} S 700 -20, 780 -70`,
    `M ${690 + j(30)} 470 C ${640 + j(30)} 330, ${680 + j(30)} 210, ${800 + j(30)} 120 S 980 20, 1060 -40`,
  ];
  const a = 0.55 + 0.45 * intensity;
  const rtl = specDir(spec) === "rtl";
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, mixBlendMode: "screen", transform: rtl ? "scaleX(-1)" : undefined, ...fadeBefore(colStart, 260) }}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={k.glow} stopOpacity="0" />
          <stop offset="0.35" stopColor={k.glow} stopOpacity="1" />
          <stop offset="0.7" stopColor={k.accent} stopOpacity="1" />
          <stop offset="1" stopColor={k.accentLight} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}h`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={k.accent} stopOpacity="0" />
          <stop offset="0.45" stopColor={k.accentLight} stopOpacity="0.9" />
          <stop offset="1" stopColor={k.accent} stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}b0`} x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="46" /></filter>
        <filter id={`${id}b1`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
        <filter id={`${id}b2`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      {ribbons.map((d, i) => {
        const w = i === 2 ? 0.8 : 1;
        return (
          <g key={i} opacity={a * w}>
            {/* Molten flame ribbon: wide additive halo → body → hot core (no hairlines). */}
            <path d={d} fill="none" stroke={`url(#${id}g)`} strokeWidth={150} filter={`url(#${id}b0)`} opacity={0.42} />
            <path d={d} fill="none" stroke={`url(#${id}g)`} strokeWidth={62} filter={`url(#${id}b1)`} opacity={0.62} />
            <path d={d} fill="none" stroke={`url(#${id}h)`} strokeWidth={12} filter={`url(#${id}b2)`} opacity={0.8} />
          </g>
        );
      })}
    </svg>
  );
}

/* ── Particles (Gold Prestige): a few large soft bokeh discs + fine gold specks ─────── */

function Particles({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 11) ^ 0xb0c3);
  const rtl = specDir(spec) === "rtl";
  const dots: { x: number; y: number; s: number; o: number; blur: number }[] = [];
  const bokeh = Math.round(9 + 6 * intensity);
  for (let i = 0; i < 60 && dots.length < bokeh; i++) {
    const x = 60 + r() * (colStart - 180), y = r() * BANNER_H;
    dots.push({ x: q(x), y: q(y), s: q(26 + r() * 52), o: q(0.1 + r() * 0.2), blur: q(5 + r() * 9) });
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.pow(r(), 1.2) * (colStart - 60), y = Math.pow(r(), 1.3) * BANNER_H;
    dots.push({ x: q(x), y: q(y), s: q(1.6 + r() * 2.4), o: q(0.45 + r() * 0.45), blur: 0 });
  }
  return (
    <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", transform: rtl ? "scaleX(-1)" : undefined, opacity: 0.6 + 0.4 * intensity, ...fadeBefore(colStart, 220) }}>
      {dots.map((d, i) => (
        <span key={i} style={{
          position: "absolute", left: d.x, top: d.y, width: d.s, height: d.s, borderRadius: "50%", transform: "translate(-50%, -50%)",
          background: d.blur
            ? `radial-gradient(circle, ${k.accentLight} 0%, ${k.accent} 38%, transparent 70%)`
            : k.accentLight,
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

function DashboardCard({ theme, intensity, spec, hasPhoto, photoEnd, colStart }: DecorProps) {
  const id = useSvgId();
  // x ≥ 380: clear of the desktop profile photo (x ≤ 359); below the top-left role pill.
  const W = 236, H = 150, X = 380;
  // The card needs the empty start side: with the person standing there it only adds clutter.
  if (hasPhoto && !photoEnd) return null;
  // Never touches the text: it must end 32 px before the column (else the layout has no room for it).
  if (X + W > colStart - 32) return null;
  const stat = rawContent(spec).stats?.[0];
  // A results card shows a real result: without one of the user's stats it would be a fake chart.
  if (!stat) return null;
  const c = theme.colors;
  const light = theme.polarity === "light";
  const title = stat.label;
  // Smooth rising curve + 6 bars (shapes only; the only number shown is the user's own stat).
  const pts = [0.72, 0.62, 0.66, 0.48, 0.52, 0.34, 0.22];
  const path = pts.map((v, i) => `${i ? "L" : "M"} ${18 + (i * (W - 36)) / (pts.length - 1)} ${v * 70 + 96}`).join(" ");
  return (
    <div style={{
      position: "absolute", insetInlineStart: X, top: 104, width: W, height: H, borderRadius: 18, boxSizing: "border-box",
      background: light ? "rgba(255,255,255,0.82)" : "rgba(255,255,255,0.06)",
      border: `1px solid ${light ? "rgba(30,50,110,0.10)" : "rgba(255,255,255,0.12)"}`,
      boxShadow: light ? "0 24px 60px -24px rgba(30,60,140,0.35)" : "0 24px 60px -24px rgba(0,0,0,0.6)",
      opacity: 0.55 + 0.45 * intensity, padding: 18, fontFamily: "inherit",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: 3, background: c.accent }} />
        <span style={{ fontSize: 15, fontWeight: 600, color: c.textMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: W - 90 }}>{title}</span>
        <span style={{ flex: 1 }} />
        <span style={{ display: "grid", placeItems: "center", width: 26, height: 18, borderRadius: 999, background: `${c.accent}1f` }}>
          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 7 L5 3 L8 7" fill="none" stroke={c.accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
      {<div style={{ marginTop: 8, fontSize: 30, fontWeight: 650, letterSpacing: "-0.03em", color: c.text, opacity: 0.9 }}>{stat.value}</div>}
      <svg width={W - 36} height={H - 72} viewBox={`18 90 ${W - 36} ${H - 72}`} preserveAspectRatio="none" style={{ position: "absolute", left: 18, bottom: 14 }}>
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c.accent} stopOpacity="0.22" />
            <stop offset="1" stopColor={c.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${path} L ${W - 18} 190 L 18 190 Z`} fill={`url(#${id}f)`} />
        <path d={path} fill="none" stroke={c.accent} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((v, i) => i === pts.length - 1 && (
          <circle key={i} cx={18 + (i * (W - 36)) / (pts.length - 1)} cy={v * 70 + 96} r={4.5} fill={light ? "#fff" : c.baseTo} stroke={c.accent} strokeWidth={2.4} />
        ))}
      </svg>
    </div>
  );
}

/** Mirror wrapper for RTL (decor is drawn in the logical LTR frame). */
/** Round SVG coordinates: server and browser Math.cos/sin differ in the last digit (hydration). */
const q = (n: number) => Math.round(n * 100) / 100;

const mirror = (spec: BannerSpec): CSSProperties => (specDir(spec) === "rtl" ? { transform: "scaleX(-1)" } : {});

/* ── Planet (Deeptech Magenta): a dark planet whose glowing horizon rises behind the person ── */

function Planet({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const id = useSvgId();
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 3) ^ 0x91a7);
  const cx = 700 + (r() - 0.5) * 50, cy = 1190, R = 990;
  // City lights: sparse specks just under the horizon, thinning with depth.
  const lights: { x: number; y: number; s: number; o: number }[] = [];
  for (let i = 0; i < 160; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 1.05;
    const depth = Math.pow(r(), 1.8) * 120;
    const x = cx + Math.cos(a) * (R - 8 - depth), y = cy + Math.sin(a) * (R - 8 - depth);
    if (y > BANNER_H || x < -10) continue;
    lights.push({ x: q(x), y: q(y), s: q(0.8 + r() * 1.6), o: q((0.35 + r() * 0.65) * (1 - depth / 160)) });
  }
  const a = 0.6 + 0.4 * intensity;
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, ...mirror(spec), ...fadeBefore(colStart, 300) }}>
      <defs>
        <radialGradient id={`${id}body`} cx={cx} cy={cy} r={R} gradientUnits="userSpaceOnUse">
          <stop offset="0.86" stopColor="#000" stopOpacity="0.75" />
          <stop offset="0.95" stopColor={k.glow2} stopOpacity="0.35" />
          <stop offset="0.985" stopColor={k.glow} stopOpacity="0.55" />
          <stop offset="1" stopColor={k.glow} stopOpacity="0.9" />
        </radialGradient>
        <filter id={`${id}atm`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26" /></filter>
        <filter id={`${id}atm2`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="56" /></filter>
        <filter id={`${id}soft`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <g opacity={a}>
        {/* Atmosphere: a wide blurred halo above the horizon. */}
        <circle cx={cx} cy={cy} r={R + 40} fill="none" stroke={k.glow} strokeWidth={150} filter={`url(#${id}atm2)`} opacity={0.45} style={{ mixBlendMode: "screen" }} />
        <circle cx={cx} cy={cy} r={R + 14} fill="none" stroke={k.glow} strokeWidth={56} filter={`url(#${id}atm)`} opacity={0.7} style={{ mixBlendMode: "screen" }} />
        <circle cx={cx} cy={cy} r={R} fill={`url(#${id}body)`} />
        <circle cx={cx} cy={cy} r={R - 1} fill="none" stroke={k.accentLight} strokeWidth={6} filter={`url(#${id}soft)`} opacity={0.55} style={{ mixBlendMode: "screen" }} />
        <circle cx={cx} cy={cy} r={R - 1} fill="none" stroke={k.accentLight} strokeWidth={2.4} opacity={0.85} />
        <g style={{ mixBlendMode: "screen" }}>
          {lights.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s} fill={i % 5 ? k.accent : k.accentLight} opacity={d.o * 0.8} />)}
        </g>
      </g>
    </svg>
  );
}

/* ── Line grid (Crimson Grid): a faint perspective grid receding to a red horizon glow ── */

function LineGrid({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const id = useSvgId();
  const k = lightColors(theme, lighting);
  const vx = 620, vy = 120;
  const rays = Array.from({ length: 17 }, (_, i) => -1200 + i * 150);
  const rows = [138, 152, 172, 198, 232, 276, 334, 408];
  const a = 0.6 + 0.4 * intensity;
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, ...mirror(spec), ...fadeBefore(colStart, 300) }}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1={vy} x2="0" y2={BANNER_H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.3" stopColor="#ffffff" stopOpacity="0.09" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id={`${id}hl`} x1={-20} y1={vy} x2={colStart} y2={vy} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={k.accent} stopOpacity="0" />
          <stop offset={Math.max(0.05, Math.min(0.95, (vx + 20) / (colStart + 20)))} stopColor={k.accent} stopOpacity="0.5" />
          <stop offset="1" stopColor={k.accent} stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}hb`} x="-5%" y="-400%" width="110%" height="900%"><feGaussianBlur stdDeviation="4" /></filter>
        <radialGradient id={`${id}h`} cx={vx} cy={vy} r={520} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={k.accent} stopOpacity="0.35" />
          <stop offset="1" stopColor={k.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g opacity={a}>
        <ellipse cx={vx} cy={vy} rx={560} ry={70} fill={`url(#${id}h)`} style={{ mixBlendMode: "screen" }} />
        <g stroke={`url(#${id}f)`} strokeWidth={1}>
          {rays.map((x, i) => <line key={i} x1={vx} y1={vy} x2={vx + x * 2.4} y2={BANNER_H + 240} />)}
          {rows.map((y, i) => <line key={`r${i}`} x1={-20} y1={y} x2={BANNER_W} y2={y} />)}
        </g>
        {/* Horizon: brightest at the vanishing point, fading to nothing at both ends (never a hard cut). */}
        <line x1={-20} y1={vy} x2={colStart} y2={vy} stroke={`url(#${id}hl)`} strokeWidth={6} filter={`url(#${id}hb)`} />
        <line x1={-20} y1={vy} x2={colStart} y2={vy} stroke={`url(#${id}hl)`} strokeWidth={1.2} />
      </g>
    </svg>
  );
}

/* ── Curve (Emerald Capital): one sweeping arc of light from the start edge ── */

function Curve({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const id = useSvgId();
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 13) ^ 0x7e11);
  const j = (n: number) => (r() - 0.5) * n;
  const d = `M -60 ${96 + j(12)} C ${260 + j(30)} ${54 + j(12)}, ${600 + j(40)} ${150 + j(16)}, ${900 + j(40)} ${470}`;
  const d2 = `M -60 ${136 + j(12)} C ${300 + j(30)} ${100 + j(12)}, ${640 + j(40)} ${210 + j(16)}, ${860 + j(40)} ${480}`;
  const a = 0.55 + 0.45 * intensity;
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, mixBlendMode: "screen", ...mirror(spec), ...fadeBefore(colStart, 280) }}>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={k.glow} stopOpacity="0.2" />
          <stop offset="0.45" stopColor={k.accent} stopOpacity="1" />
          <stop offset="1" stopColor={k.glow} stopOpacity="0.3" />
        </linearGradient>
        <filter id={`${id}w`} x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
        <filter id={`${id}n`} x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <g opacity={a}>
        <path d={d} fill="none" stroke={`url(#${id}c)`} strokeWidth={60} filter={`url(#${id}w)`} opacity={0.4} />
        <path d={d} fill="none" stroke={`url(#${id}c)`} strokeWidth={10} filter={`url(#${id}n)`} opacity={0.75} />
        <path d={d} fill="none" stroke={k.accentLight} strokeWidth={1.4} opacity={0.6} />
        <path d={d2} fill="none" stroke={k.accent} strokeWidth={1} opacity={0.28} />
      </g>
    </svg>
  );
}

/* ── Beam rays (Violet Pulse): rays fanning from the top corner + a pulse ring ── */

function BeamRays({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const id = useSvgId();
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 17) ^ 0x2b2b);
  const ox = -80, oy = -140;
  const rays = Array.from({ length: 6 }, (_, i) => {
    const ang = (30 + i * 8.5 + (r() - 0.5) * 3) * (Math.PI / 180);
    const len = 900;
    const spread = (1.4 + r() * 1.8) * (Math.PI / 180);
    const p = (t: number) => `${q(ox + Math.cos(t) * len)} ${q(oy + Math.sin(t) * len)}`;
    return { d: `M ${ox} ${oy} L ${p(ang - spread)} L ${p(ang + spread)} Z`, o: q(0.18 + r() * 0.32) };
  });
  const a = 0.5 + 0.5 * intensity;
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, mixBlendMode: "screen", ...mirror(spec), ...fadeBefore(colStart, 300) }}>
      <defs>
        <radialGradient id={`${id}r`} cx={ox} cy={oy} r={760} gradientUnits="userSpaceOnUse">
          <stop offset="0.2" stopColor={k.accentLight} stopOpacity="0.9" />
          <stop offset="0.6" stopColor={k.accent} stopOpacity="0.45" />
          <stop offset="1" stopColor={k.glow} stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16" /></filter>
      </defs>
      <g opacity={a} filter={`url(#${id}b)`}>
        {rays.map((ray, i) => <path key={i} d={ray.d} fill={`url(#${id}r)`} opacity={ray.o} />)}
      </g>
      <g opacity={a * 0.5} fill="none" stroke={k.accentLight}>
        <circle cx={ox} cy={oy} r={360} strokeWidth={1} opacity={0.35} />
        <circle cx={ox} cy={oy} r={470} strokeWidth={1} opacity={0.22} />
      </g>
    </svg>
  );
}

/* ── Sheen (Arctic Teal): broad, soft diagonal sheets of icy light + a faint horizon ── */

function Sheen({ theme, lighting, intensity, colStart, spec }: DecorProps) {
  const id = useSvgId();
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 23) ^ 0x51ee);
  const a = 0.55 + 0.45 * intensity;
  const sheets = [
    { x: 380 + r() * 40, w: 150, o: 0.5 },
    { x: 560 + r() * 30, w: 70, o: 0.38 },
    { x: 200 + r() * 30, w: 46, o: 0.26 },
  ];
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, mixBlendMode: "screen", ...mirror(spec), ...fadeBefore(colStart, 260) }}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={k.accentLight} stopOpacity="0.9" />
          <stop offset="0.55" stopColor={k.accent} stopOpacity="0.35" />
          <stop offset="1" stopColor={k.glow} stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}b`} x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="22" /></filter>
      </defs>
      <g opacity={a} filter={`url(#${id}b)`}>
        {sheets.map((sh, i) => (
          <rect key={i} x={q(sh.x)} y={-120} width={sh.w} height={BANNER_H + 240} fill={`url(#${id}s)`} opacity={sh.o}
            transform={`rotate(28 ${q(sh.x)} ${BANNER_H / 2})`} />
        ))}
      </g>
      <line x1={-20} y1={286} x2={colStart} y2={286} stroke={k.accentLight} strokeWidth={1} opacity={0.18 * a} />
    </svg>
  );
}

/* ── Colour blocks (Teal & Copper): warm copper and teal blocks behind the person, filled, soft-edged ── */

function ColorBlocks({ theme, lighting, intensity, colStart, spec, hasPhoto, photoEnd }: DecorProps) {
  const k = lightColors(theme, lighting);
  const r = rng((lighting.seed ?? 19) ^ 0x6a6a);
  const behindPerson = hasPhoto && !photoEnd;
  const cx = behindPerson ? 470 : 400;
  const a = 0.55 + 0.45 * intensity;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: a, ...fadeBefore(colStart, 220, specDir(spec) === "rtl") }}>
      {/* Copper block: warm gradient slab, tilted, glowing at its top edge. */}
      <div style={{
        position: "absolute", insetInlineStart: cx - 40 + r() * 20, top: 40, width: 300, height: 420, borderRadius: 36,
        transform: "rotate(-14deg)", transformOrigin: "50% 100%",
        background: `linear-gradient(170deg, ${k.accentLight}cc 0%, ${k.accent}b3 32%, ${k.accent}33 70%, transparent 100%)`,
        boxShadow: `0 0 80px -10px ${k.accent}66`, filter: "blur(0.5px)",
      }} />
      {/* Teal block: a lighter slab of the base colour, overlapping. */}
      <div style={{
        position: "absolute", insetInlineStart: cx - 250, top: 150, width: 260, height: 360, borderRadius: 32,
        transform: "rotate(-14deg)", transformOrigin: "50% 100%",
        background: `linear-gradient(170deg, ${k.glow}99 0%, ${k.glow}40 55%, transparent 100%)`,
      }} />
    </div>
  );
}

/* ── Collage (Periwinkle Glass): the user's work screenshots as glass tiles; else frosted glass orbs ── */

function Collage({ theme, lighting, intensity, colStart, spec, hasPhoto, photoEnd }: DecorProps) {
  const k = lightColors(theme, lighting);
  const shots = spec.screenshots ?? [];
  const rtl = specDir(spec) === "rtl";
  const a = 0.6 + 0.4 * intensity;
  if (shots.length) {
    const slots = [{ x: 24, y: 26, w: 250, r: -6 }, { x: 250, y: 150, w: 230, r: 5 }, { x: 40, y: 230, w: 220, r: 3 }];
    return (
      <div style={{ position: "absolute", inset: 0, opacity: a, ...fadeBefore(colStart, 260, rtl) }}>
        {shots.slice(0, 3).map((src, i) => (
          <div key={i} style={{
            position: "absolute", insetInlineStart: slots[i].x, top: slots[i].y, width: slots[i].w, aspectRatio: "16 / 10",
            transform: `rotate(${slots[i].r}deg)`, borderRadius: 16, overflow: "hidden", padding: 6, boxSizing: "border-box",
            background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.35)", boxShadow: "0 24px 50px -24px rgba(0,0,0,0.5)",
          }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 11, display: "block" }} />
          </div>
        ))}
      </div>
    );
  }
  const behind = hasPhoto && !photoEnd;
  const orbs = behind
    ? [{ x: 300, y: 70, d: 230 }, { x: 140, y: 18, d: 118 }, { x: 600, y: 250, d: 110 }]
    // No photo in the banner: the profile-photo circles (desktop + mobile, y ≥ ~173 left of x 565)
    // must stay dark, so the orbs float above them and beside the mobile circle.
    : [{ x: 330, y: 14, d: 150 }, { x: 120, y: 70, d: 96 }, { x: 572, y: 196, d: 104 }];
  return (
    <div style={{ position: "absolute", inset: 0, opacity: a, ...fadeBefore(colStart, 240, rtl) }}>
      {orbs.map((o, i) => (
        <span key={i} style={{
          position: "absolute", insetInlineStart: o.x, top: o.y, width: o.d, height: o.d, borderRadius: "50%",
          background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.2) 22%, ${k.glow}40 55%, ${k.glow2}10 80%)`,
          border: "1px solid rgba(255,255,255,0.4)",
          boxShadow: `inset -14px -18px 40px -10px ${k.glow2}88, inset 8px 10px 24px -8px rgba(255,255,255,0.5), 0 30px 60px -30px rgba(0,0,0,0.45)`,
        }} />
      ))}
    </div>
  );
}

/* ── Editorial (Editorial Blush): hairline rules, an arc frame and annotation dots ── */

function Editorial({ theme, lighting, intensity, colStart, spec, hasPhoto, photoEnd, topLeft }: DecorProps) {
  const k = lightColors(theme, lighting);
  const ink = theme.polarity === "light" ? "rgba(60, 14, 28," : "rgba(255,255,255,";
  const photoStart = hasPhoto && !photoEnd;
  const cx = photoStart ? 600 : 400;
  // Without a person at the start the frame's top (and its marker) would cut through the top-left
  // logo row / role pill (y 46–80): drop the frame below it, a little smaller.
  const low = !photoStart && topLeft;
  const cy = low ? 292 : 236, r = low ? 168 : 190, r2 = low ? 202 : 232;
  const a = 0.55 + 0.45 * intensity;
  return (
    <svg width={BANNER_W} height={BANNER_H} viewBox={`0 0 ${BANNER_W} ${BANNER_H}`}
      style={{ position: "absolute", inset: 0, ...mirror(spec), ...fadeBefore(colStart, 200) }}>
      <g opacity={a} fill="none">
        <circle cx={cx} cy={cy} r={r} stroke={`${ink}0.22)`} strokeWidth={1.2} />
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx} ${cy - r}`} stroke={k.accent} strokeWidth={2} opacity={0.6} />
        <circle cx={cx} cy={cy} r={r2} stroke={`${ink}0.16)`} strokeWidth={1} strokeDasharray="2 6" />
        <line x1={0} y1={30} x2={colStart} y2={30} stroke={`${ink}0.12)`} strokeWidth={1} />
        <line x1={0} y1={BANNER_H - 22} x2={colStart} y2={BANNER_H - 22} stroke={`${ink}0.1)`} strokeWidth={1} />
        {/* Marker at the END of the accent arc (reads as its endpoint, never as a stray dot). */}
        <circle cx={cx} cy={cy - r} r={4.5} fill={k.accent} stroke="none" opacity={0.85} />
      </g>
    </svg>
  );
}
