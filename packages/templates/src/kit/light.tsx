import type { CSSProperties } from "react";
import type { Theme } from "../themes/types";
import { grainDataUri } from "../effects";

/**
 * The style's light for kit items: the banner's lighting stack, generalised to any canvas
 * (TODO: switch to the shared seeded lighting engine once it lands on main). Positions are % of the canvas; pixel sizes (blur, widths) multiply by `scale`.
 * With the defaults (scale 1, scrim "right") this is exactly the banner's lighting.
 */
export type LightingProps = {
  theme: Theme;
  /** Multiplies every pixel size (1 = banner, 396 px tall). */
  scale?: number;
  /** Per-composition overrides of the style's light positions. */
  fx?: { [K in "band" | "beam" | "glowPos" | "glow2Pos"]?: Partial<Theme["effects"][K]> };
  /** Where the ambient field sits (% of canvas). Banner: behind the right-hand text. */
  field?: { x: number; y: number };
  /** Darken behind text: "right" (banner), "left", "bottom", "none". */
  scrim?: "right" | "left" | "bottom" | "none";
  /** Vignette centre (% of canvas). */
  vignetteAt?: { x: number; y: number };
};

export function Lighting({ theme, scale = 1, fx: o, field = { x: 52, y: -10 }, scrim = "right", vignetteAt = { x: 42, y: 45 } }: LightingProps) {
  const c = theme.colors;
  const e = theme.effects;
  const fx = {
    ...e,
    band: { ...e.band, ...o?.band }, beam: { ...e.beam, ...o?.beam },
    glowPos: { ...e.glowPos, ...o?.glowPos }, glow2Pos: { ...e.glow2Pos, ...o?.glow2Pos },
  };
  const fromTop = fx.lightFrom === "top";
  const s = scale;
  return (
    <>
      <Glow color={c.glow} x={fx.glowPos.x} y={fx.glowPos.y} size={fx.glowPos.size * s} opacity={0.85} s={s} />
      <Glow color={c.glow2} x={fx.glow2Pos.x} y={fx.glow2Pos.y} size={fx.glow2Pos.size * s} opacity={0.6} s={s} />

      {/* Wide soft light band: the dominant light shape. */}
      <div style={{
        position: "absolute", left: `${fx.band.x}%`, top: "50%", width: fx.band.width * s, height: 1200 * s,
        transform: `translate(-50%, -50%) rotate(${fx.band.angle}deg)`,
        background: `linear-gradient(90deg, transparent 0%, ${c.glow} 38%, ${c.streak} 50%, ${c.glow} 62%, transparent 100%)`,
        filter: `blur(${48 * s}px)`, opacity: fx.band.opacity, mixBlendMode: "screen",
      }} />
      {/* Diagonal beam: very wide bloom, soft body, thin hot core. */}
      <Beam x={fx.beam.x} angle={fx.beam.angle} width={fx.beam.width * 4 * s} blur={70 * s}
        color={c.glow} opacity={fx.beam.opacity * 0.7} fromTop={fromTop} s={s} />
      <Beam x={fx.beam.x} angle={fx.beam.angle} width={fx.beam.width * 1.2 * s} blur={34 * s}
        color={c.accent} opacity={fx.beam.opacity * 0.8} fromTop={fromTop} s={s} />
      <Beam x={fx.beam.x + 0.3} angle={fx.beam.angle} width={14 * s} blur={6 * s}
        color={c.streak} opacity={fx.beam.opacity * 0.7} fromTop={fromTop} s={s} />
      <Beam x={fx.beam.x + 0.3} angle={fx.beam.angle} width={3 * s} blur={1 * s}
        color="#ffffff" opacity={fx.beam.opacity * 0.85} fromTop={fromTop} s={s} />
      {/* Faint secondary streak for depth. */}
      <Beam x={fx.beam.x + 7} angle={fx.beam.angle - 3} width={40 * s} blur={16 * s}
        color={c.accent} opacity={fx.beam.opacity * 0.35} fromTop={fromTop} s={s} />
      {/* Source hotspot where the beam meets the edge the light comes from. */}
      <div style={{
        position: "absolute", left: `${fx.beam.x + (fromTop ? -2 : 2)}%`, [fromTop ? "top" : "bottom"]: -150 * s,
        width: 560 * s, height: 260 * s, transform: "translateX(-50%)",
        background: `radial-gradient(ellipse at center, ${c.streak}66 0%, ${c.glow}40 30%, transparent 68%)`,
        filter: `blur(${24 * s}px)`, mixBlendMode: "screen",
      }} />
      {/* Soft ambient light behind the text so it isn't flat. */}
      <div style={{
        position: "absolute", left: `${field.x}%`, top: `${field.y}%`, width: 1000 * s, height: 560 * s,
        background: `radial-gradient(closest-side, ${c.glow} 0%, ${c.glow2} 55%, transparent 100%)`,
        filter: `blur(${40 * s}px)`, opacity: fx.field,
        ...(field.x === 52 && field.y === -10 ? {} : { transform: "translate(-50%, 0)" }),
      }} />

      {fx.grid > 0 && <Grid opacity={fx.grid} s={s} />}

      {scrim !== "none" && (
        <div style={{
          position: "absolute", inset: 0,
          background: scrim === "bottom"
            ? `linear-gradient(180deg, transparent 0%, transparent 40%, ${c.baseFrom}40 70%, ${c.baseFrom}80 100%)`
            : `linear-gradient(${scrim === "right" ? 90 : 270}deg, transparent 0%, transparent 36%, ${c.baseFrom}40 62%, ${c.baseFrom}66 100%)`,
        }} />
      )}

      {/* Vignette */}
      <div style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(130% 160% at ${vignetteAt.x}% ${vignetteAt.y}%, transparent 45%, rgba(0,0,0,${fx.vignette}) 100%)`,
      }} />
    </>
  );
}

/** Film grain on top of everything — kills gradient banding. */
export function Grain({ theme }: { theme: Theme }) {
  return (
    <div style={{
      position: "absolute", inset: 0, pointerEvents: "none",
      backgroundImage: `url("${grainDataUri}")`, backgroundSize: "180px 180px",
      opacity: theme.effects.grain, mixBlendMode: "overlay",
    }} />
  );
}

/** The style's deep base gradient. */
export const baseBackground = (theme: Theme): CSSProperties["background"] =>
  `linear-gradient(115deg, ${theme.colors.baseFrom} 0%, ${theme.colors.baseTo} 100%)`;

function Glow({ color, x, y, size, opacity, s }: { color: string; x: number; y: number; size: number; opacity: number; s: number }) {
  return (
    <div style={{
      position: "absolute", left: `${x}%`, top: `${y}%`, width: size, height: size * 0.62,
      transform: "translate(-50%, -50%)", borderRadius: "50%",
      background: `radial-gradient(closest-side, ${color} 0%, ${color}66 45%, transparent 100%)`,
      opacity, filter: `blur(${30 * s}px)`,
    }} />
  );
}

function Beam({ x, angle, width, blur, color, opacity, fromTop, s }: {
  x: number; angle: number; width: number; blur: number; color: string; opacity: number; fromTop?: boolean; s: number;
}) {
  return (
    <div style={{
      position: "absolute", left: `${x}%`, top: "50%", width, height: 1400 * s,
      transform: `translate(-50%, -50%) rotate(${angle}deg)`,
      background: `linear-gradient(90deg, transparent 0%, ${color}55 30%, ${color} 50%, ${color}55 70%, transparent 100%)`,
      // Strongest at the edge the light comes from (default: source below frame), fading away from it.
      maskImage: `linear-gradient(${fromTop ? 0 : 180}deg, transparent 22%, rgba(0,0,0,.35) 42%, black 62%, black 100%)`,
      filter: `blur(${blur}px)`, opacity, mixBlendMode: "screen",
    }} />
  );
}

/** Faint dot grid, masked to fade out toward the edges. */
function Grid({ opacity, s }: { opacity: number; s: number }) {
  const step = Math.round(22 * Math.max(1, s * 0.75));
  return (
    <div style={{
      position: "absolute", inset: 0, opacity,
      backgroundImage: "radial-gradient(rgba(255,255,255,.9) 1px, transparent 1.4px)",
      backgroundSize: `${step}px ${step}px`,
      maskImage: "radial-gradient(ellipse at 65% 45%, black 0%, transparent 70%)",
    }} />
  );
}
