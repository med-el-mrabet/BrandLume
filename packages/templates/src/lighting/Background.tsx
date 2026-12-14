/**
 * Draws a resolved `Lighting` with CSS gradients + blur + screen blending (and SVG noise for
 * grain). Everything here is plain compositing that headless Chromium renders identically
 * every time — no canvas/WebGL, no timing dependence.
 */
import { Fragment } from "react";
import type { Theme } from "../themes/types";
import { grainDataUri } from "../effects";
import { shiftColor, type Lighting } from "./engine";

/** Colours after the seed's hue shift. The UI accent (text/CTA) is never shifted. */
/** 0–1 → two-digit hex alpha ("40" = 0.25). */
const alphaHex = (a: number) => Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, "0");

export function lightColors(theme: Theme, l: Lighting) {
  const c = theme.colors;
  const h = l.base.hueShift;
  return {
    baseFrom: shiftColor(c.baseFrom, h, l.base.lightness),
    baseTo: shiftColor(c.baseTo, h, l.base.lightness),
    glow: shiftColor(c.glow, h),
    glow2: shiftColor(c.glow2, h),
    accent: shiftColor(c.accent, h),
    accentLight: shiftColor(c.accentLight, h),
  };
}

/** Root background (deep base gradient). */
export function baseBackground(theme: Theme, l: Lighting): string {
  const k = lightColors(theme, l);
  return `linear-gradient(${l.base.angle}deg, ${k.baseFrom} 0%, ${k.baseTo} 100%)`;
}

/** All light layers that sit BELOW the content. */
/** `scrim` (0–1, optional): extra darkening behind the text column, set by contrast fixes. */
export function LightingLayers({ theme, lighting: l, scrim = 0 }: { theme: Theme; lighting: Lighting; scrim?: number }) {
  const k = lightColors(theme, l);
  const hero = l.streaks.find((s) => s.hero);
  return (
    <>
      {l.glows.map((g, i) => (
        <Glow key={i} color={k[g.color]} x={g.x} y={g.y} size={g.size} opacity={g.intensity} />
      ))}

      {/* Wide soft light band: the dominant light shape in the references. */}
      <div style={{
        position: "absolute", left: `${l.band.x}%`, top: "50%", width: l.band.width, height: 1200,
        transform: `translate(-50%, -50%) rotate(${l.band.angle}deg)`,
        background: `linear-gradient(90deg, transparent 0%, ${k.glow} 38%, ${k.accentLight} 50%, ${k.glow} 62%, transparent 100%)`,
        filter: "blur(48px)", opacity: l.band.intensity, mixBlendMode: "screen",
      }} />

      {l.streaks.map((s, i) => s.hero ? (
        // Hero beam: very wide bloom, soft body, thin hot core, hairline. Tapers toward the top.
        <Fragment key={i}>
          <Beam x={s.x} angle={s.angle} width={s.width * 4} blur={70 * s.softness} color={k.glow} opacity={s.intensity * 0.7} />
          <Beam x={s.x} angle={s.angle} width={s.width * 1.2} blur={34 * s.softness} color={k.accent} opacity={s.intensity * 0.8} />
          <Beam x={s.x + 0.3} angle={s.angle} width={14} blur={6 * s.softness} color={k.accentLight} opacity={s.intensity * 0.7} />
          <Beam x={s.x + 0.3} angle={s.angle} width={3} blur={1} color="#ffffff" opacity={s.intensity * 0.85} />
        </Fragment>
      ) : (
        // Echo: faint secondary streak for depth.
        <Beam key={i} x={s.x} angle={s.angle} width={s.width} blur={s.width * 0.4 * s.softness} color={k.accent} opacity={s.intensity} />
      ))}

      {/* Source hotspot where the hero beam meets the bottom edge. */}
      {hero && (
        <div style={{
          position: "absolute", left: `${hero.x + 2}%`, bottom: -150, width: 560, height: 260,
          transform: "translateX(-50%)",
          background: `radial-gradient(ellipse at center, ${k.accentLight}66 0%, ${k.glow}40 30%, transparent 68%)`,
          filter: "blur(24px)", mixBlendMode: "screen",
        }} />
      )}

      {/* Soft ambient light behind the text so the right side isn't flat. */}
      <div style={{
        position: "absolute", left: "52%", top: "-10%", width: 1000, height: 560,
        background: `radial-gradient(closest-side, ${k.glow} 0%, ${k.glow2} 55%, transparent 100%)`,
        filter: "blur(40px)", opacity: l.field,
      }} />

      {l.grid > 0 && <Grid opacity={l.grid} />}

      {/* Readability scrim behind the text column. */}
      <div style={{
        position: "absolute", inset: 0,
        background: `linear-gradient(90deg, transparent 0%, transparent 36%, ${k.baseFrom}${alphaHex(0.25 + 0.5 * scrim)} 62%, ${k.baseFrom}${alphaHex(0.4 + 0.5 * scrim)} 100%)`,
      }} />

      {/* Contrast scrim (art-director fix, 0 by default): darkens the WHOLE text column evenly,
          from where it starts (≈40 % of the width), so text over a bright beam gets contrast too. */}
      {scrim > 0 && (
        <div style={{
          position: "absolute", inset: 0,
          background: `linear-gradient(90deg, transparent 0%, transparent 30%, ${k.baseFrom}${alphaHex(0.7 * scrim)} 42%, ${k.baseFrom}${alphaHex(0.7 * scrim)} 100%)`,
        }} />
      )}

      {/* Vignette */}
      <div style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(130% 160% at 42% 45%, transparent 45%, rgba(0,0,0,${l.vignette}) 100%)`,
      }} />
    </>
  );
}

/** Film grain ABOVE everything — always on, it is what kills gradient banding. */
export function GrainLayer({ lighting: l }: { lighting: Lighting }) {
  return (
    <div style={{
      position: "absolute", inset: 0, pointerEvents: "none",
      backgroundImage: `url("${grainDataUri(l.seed)}")`, backgroundSize: "180px 180px",
      opacity: Math.max(l.grain, 0.02), mixBlendMode: "overlay",
    }} />
  );
}

function Glow({ color, x, y, size, opacity }: { color: string; x: number; y: number; size: number; opacity: number }) {
  return (
    <div style={{
      position: "absolute", left: `${x}%`, top: `${y}%`, width: size, height: size * 0.62,
      transform: "translate(-50%, -50%)", borderRadius: "50%",
      background: `radial-gradient(closest-side, ${color} 0%, ${color}66 45%, transparent 100%)`,
      opacity, filter: "blur(30px)",
    }} />
  );
}

function Beam({ x, angle, width, blur, color, opacity }: {
  x: number; angle: number; width: number; blur: number; color: string; opacity: number;
}) {
  return (
    <div style={{
      position: "absolute", left: `${x}%`, top: "50%", width, height: 1400,
      transform: `translate(-50%, -50%) rotate(${angle}deg)`,
      background: `linear-gradient(90deg, transparent 0%, ${color}55 30%, ${color} 50%, ${color}55 70%, transparent 100%)`,
      // Fades in from the top, strongest at the bottom edge (light source below frame).
      maskImage: "linear-gradient(180deg, transparent 22%, rgba(0,0,0,.35) 42%, black 62%, black 100%)",
      filter: `blur(${blur}px)`, opacity, mixBlendMode: "screen",
    }} />
  );
}

/** Faint dot grid, masked to fade out toward the edges. */
function Grid({ opacity }: { opacity: number }) {
  return (
    <div style={{
      position: "absolute", inset: 0, opacity,
      backgroundImage: "radial-gradient(rgba(255,255,255,.9) 1px, transparent 1.4px)",
      backgroundSize: "22px 22px",
      maskImage: "radial-gradient(ellipse at 65% 45%, black 0%, transparent 70%)",
    }} />
  );
}
