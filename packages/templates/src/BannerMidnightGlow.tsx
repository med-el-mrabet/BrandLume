"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { Theme } from "./themes/types";
import { AVATAR_SAFE_ZONE, BANNER_H, BANNER_W } from "./canvas";
import type { BannerSpec, Proof } from "./spec";
import { grainDataUri } from "./effects";

type Props = { data: BannerSpec; theme: Theme; debug?: boolean };

const HEADLINE_MAX = 78;
const HEADLINE_MIN = 34;
const HEADLINE_LINE_HEIGHT = 1.02;
const HEADLINE_MAX_LINES = 2;

/** Text column geometry (right side, clear of the avatar zone). */
const COL_LEFT = 640;
const COL_RIGHT_PAD = 88;
const COL_PAD_Y = 46;

export function BannerMidnightGlow({ data, theme, debug }: Props) {
  const { colors: c, fonts: f, effects: fx, glass } = theme;
  const columnRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const [fontSize, setFontSize] = useState(HEADLINE_MAX);
  const [ready, setReady] = useState(false);

  // Shrink the headline until it fits in N lines AND the column fits the canvas.
  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      if (cancelled) return;
      const h = headlineRef.current;
      const col = columnRef.current;
      if (!h || !col) return;
      let size = HEADLINE_MAX;
      const fits = () => {
        h.style.fontSize = `${size}px`;
        const maxH = size * HEADLINE_LINE_HEIGHT * HEADLINE_MAX_LINES + 4;
        return h.scrollHeight <= maxH && col.scrollHeight <= BANNER_H - COL_PAD_Y * 2 + 1;
      };
      while (size > HEADLINE_MIN && !fits()) size -= 1;
      setFontSize(size);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);

  const accentGradient = `linear-gradient(100deg, ${c.accentLight} 0%, ${c.accent} 85%)`;

  return (
    <div
      data-ready={ready ? "true" : "false"}
      style={{
        position: "relative",
        width: BANNER_W,
        height: BANNER_H,
        overflow: "hidden",
        isolation: "isolate",
        fontFamily: f.sans,
        color: c.text,
        background: `linear-gradient(115deg, ${c.baseFrom} 0%, ${c.baseTo} 100%)`,
      }}
    >
      {/* ── Lighting ─────────────────────────────────────────── */}
      <Glow color={c.glow} x={fx.glowPos.x} y={fx.glowPos.y} size={fx.glowPos.size} opacity={0.85} />
      <Glow color={c.glow2} x={fx.glow2Pos.x} y={fx.glow2Pos.y} size={fx.glow2Pos.size} opacity={0.6} />

      {/* Diagonal beam: very wide bloom, soft body, thin hot core. Tapers toward the top. */}
      <Beam x={fx.beam.x} angle={fx.beam.angle} width={fx.beam.width * 4} blur={70}
        color={c.glow} opacity={fx.beam.opacity * 0.7} />
      <Beam x={fx.beam.x} angle={fx.beam.angle} width={fx.beam.width * 1.2} blur={34}
        color={c.accent} opacity={fx.beam.opacity * 0.8} />
      <Beam x={fx.beam.x + 0.3} angle={fx.beam.angle} width={14} blur={6}
        color={c.accentLight} opacity={fx.beam.opacity * 0.7} />
      <Beam x={fx.beam.x + 0.3} angle={fx.beam.angle} width={3} blur={1}
        color="#ffffff" opacity={fx.beam.opacity * 0.85} />
      {/* Faint secondary streak for depth. */}
      <Beam x={fx.beam.x + 7} angle={fx.beam.angle - 3} width={40} blur={16}
        color={c.accent} opacity={fx.beam.opacity * 0.35} />
      {/* Source hotspot where the beam meets the bottom edge. */}
      <div style={{
        position: "absolute", left: `${fx.beam.x + 2}%`, bottom: -150, width: 560, height: 260,
        transform: "translateX(-50%)",
        background: `radial-gradient(ellipse at center, ${c.accentLight}66 0%, ${c.glow}40 30%, transparent 68%)`,
        filter: "blur(24px)", mixBlendMode: "screen",
      }} />
      {/* Soft ambient light behind the text so the right side isn't flat. */}
      <div style={{
        position: "absolute", left: "58%", top: "-20%", width: 900, height: 520,
        background: `radial-gradient(closest-side, ${c.glow}2e 0%, ${c.glow2}1f 50%, transparent 100%)`,
        filter: "blur(40px)",
      }} />

      {fx.grid > 0 && <Grid opacity={fx.grid} />}

      {/* Readability scrim behind the text column. */}
      <div style={{
        position: "absolute", inset: 0,
        background: `linear-gradient(90deg, transparent 0%, transparent 36%, ${c.baseFrom}8c 62%, ${c.baseFrom}b0 100%)`,
      }} />

      {/* Vignette */}
      <div style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(130% 160% at 42% 45%, transparent 45%, rgba(0,0,0,${fx.vignette}) 100%)`,
      }} />

      {/* ── Photo (optional cutout) ──────────────────────────── */}
      {data.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.photo} alt="" style={{
          position: "absolute", left: 392, bottom: 0, height: 372, objectFit: "contain",
          filter: `drop-shadow(-2px 0 1px ${c.accentLight}aa) drop-shadow(-10px 0 24px ${c.glow}99) saturate(0.9) contrast(1.04)`,
        }} />
      )}

      {/* ── Text column ──────────────────────────────────────── */}
      <div ref={columnRef} style={{
        position: "absolute", left: COL_LEFT, right: COL_RIGHT_PAD, top: COL_PAD_Y, bottom: COL_PAD_Y,
        display: "flex", flexDirection: "column", justifyContent: "center",
      }}>
        <Eyebrow text={data.eyebrow} theme={theme} />

        <h1 ref={headlineRef} style={{
          margin: "16px 0 0", fontSize, lineHeight: HEADLINE_LINE_HEIGHT,
          fontWeight: f.headlineWeight, letterSpacing: `${f.headlineTracking}em`,
          textWrap: "balance", color: c.text,
        }}>
          {data.headline.map((tok, i) => (
            <span key={i}>
              {i > 0 && " "}
              {tok.accent ? (
                <span style={{
                  fontFamily: f.serif, fontStyle: "italic", fontWeight: 400,
                  fontSize: "1.1em", letterSpacing: "-0.01em", lineHeight: 0.9,
                  background: accentGradient, WebkitBackgroundClip: "text", backgroundClip: "text",
                  color: "transparent", paddingRight: "0.08em", marginRight: "-0.04em",
                }}>{tok.t}</span>
              ) : tok.t}
            </span>
          ))}
        </h1>

        {data.subline && (
          <p style={{
            margin: "14px 0 0", fontSize: 18.5, lineHeight: 1.4, fontWeight: 400,
            color: c.textMuted, letterSpacing: "-0.005em", maxWidth: 720,
          }}>{data.subline}</p>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 24 }}>
          {data.chips.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "nowrap" }}>
              {/* Fewer chips when the row also carries proof + CTA, so it never crowds. */}
              {data.chips.slice(0, data.proof && data.cta ? 3 : 4).map((chip) => (
                <Chip key={chip} label={chip} theme={theme} glass={glass} />
              ))}
            </div>
          )}
          <div style={{ flex: 1 }} />
          {data.proof && <ProofBlock proof={data.proof} theme={theme} />}
          {data.cta && <Cta label={data.cta} theme={theme} />}
        </div>
      </div>

      {/* Grain on top of everything — kills gradient banding. */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        backgroundImage: `url("${grainDataUri}")`, backgroundSize: "180px 180px",
        opacity: fx.grain, mixBlendMode: "overlay",
      }} />

      {debug && <SafeZoneOverlay />}
    </div>
  );
}

/* ── Pieces ──────────────────────────────────────────────────── */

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

function Grid({ opacity }: { opacity: number }) {
  return (
    <div style={{
      position: "absolute", inset: 0, opacity,
      backgroundImage:
        "linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)",
      backgroundSize: "44px 44px",
      maskImage: "radial-gradient(ellipse at 70% 50%, black 0%, transparent 75%)",
    }} />
  );
}

function Eyebrow({ text, theme }: { text: string; theme: Theme }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, fontSize: 13, fontWeight: 600,
      letterSpacing: "0.2em", textTransform: "uppercase", color: theme.colors.textSubtle,
    }}>
      <span style={{ width: 22, height: 1, background: theme.colors.accent, opacity: 0.9 }} />
      {text}
    </div>
  );
}

function Chip({ label, theme, glass }: { label: string; theme: Theme; glass: Theme["glass"] }) {
  const style: CSSProperties = {
    display: "inline-flex", alignItems: "center", gap: 8, height: 34, padding: "0 14px",
    borderRadius: 999, background: glass.fill, border: `1px solid ${glass.border}`,
    backdropFilter: `blur(${glass.blur}px)`, WebkitBackdropFilter: `blur(${glass.blur}px)`,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
    fontSize: 14, fontWeight: 500, color: theme.colors.text, letterSpacing: "-0.005em",
    whiteSpace: "nowrap",
  };
  return (
    <span style={style}>
      <span style={{
        width: 5, height: 5, borderRadius: 999, background: theme.colors.accent,
        boxShadow: `0 0 8px ${theme.colors.accent}`,
      }} />
      {label}
    </span>
  );
}

const AVATAR_FILLS = [
  ["#3a4a6b", "#1b2540"], ["#5b4a3a", "#2a2018"], ["#3b5b56", "#18302c"],
  ["#5a3d55", "#2a1a28"], ["#4a556b", "#232a3a"],
];

function ProofBlock({ proof, theme }: { proof: Proof; theme: Theme }) {
  const c = theme.colors;
  if (proof.type === "avatars") {
    const initials = proof.initials ?? ["AL", "MR", "JS", "KD"];
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginRight: 22 }}>
        <div style={{ display: "flex" }}>
          {initials.slice(0, 4).map((ini, i) => (
            <span key={ini + i} style={{
              width: 34, height: 34, borderRadius: 999, marginLeft: i ? -8 : 0,
              border: `2px solid ${c.baseFrom}`, position: "relative", zIndex: 10 - i,
              background: `linear-gradient(140deg, ${AVATAR_FILLS[i % 5][0]}, ${AVATAR_FILLS[i % 5][1]})`,
              display: "grid", placeItems: "center", fontSize: 10.5, fontWeight: 600, paddingLeft: i ? 4 : 0,
              color: "rgba(255,255,255,.85)", letterSpacing: "0.02em",
            }}>{ini}</span>
          ))}
        </div>
        <div style={{ lineHeight: 1.15 }}>
          <div style={{ fontSize: 15, fontWeight: 650, letterSpacing: "-0.01em" }}>+{proof.count}</div>
          <div style={{ fontSize: 12, color: c.textSubtle }}>{proof.label}</div>
        </div>
      </div>
    );
  }
  if (proof.type === "stats") {
    return (
      <div style={{ display: "flex", gap: 26, marginRight: 24 }}>
        {proof.items.slice(0, 3).map((s) => (
          <div key={s.label} style={{ lineHeight: 1.1 }}>
            <div style={{ fontSize: 22, fontWeight: 650, letterSpacing: "-0.03em" }}>{s.value}</div>
            <div style={{ fontSize: 12, color: c.textSubtle, marginTop: 2, whiteSpace: "nowrap" }}>{s.label}</div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22, marginRight: 24 }}>
      <span style={{
        fontSize: 11, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase",
        color: c.textSubtle,
      }}>Trusted by</span>
      <span style={{ width: 1, height: 18, background: "rgba(255,255,255,.18)" }} />
      {proof.items.slice(0, 4).map((l) => (
        <span key={l} style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.03em", opacity: 0.6 }}>{l}</span>
      ))}
    </div>
  );
}

function Cta({ label, theme }: { label: string; theme: Theme }) {
  const c = theme.colors;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 10, height: 42, padding: "0 8px 0 20px",
      borderRadius: 999, background: `linear-gradient(180deg, ${c.accentLight} -40%, ${c.accent} 60%)`,
      color: c.onAccent, fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em", whiteSpace: "nowrap",
      boxShadow: `0 0 0 1px ${c.accentLight}55 inset, 0 8px 28px -6px ${c.accent}aa`,
    }}>
      {label}
      <span style={{
        width: 28, height: 28, borderRadius: 999, background: c.onAccent, color: c.accentLight,
        display: "grid", placeItems: "center", fontSize: 14,
      }}>→</span>
    </span>
  );
}

function SafeZoneOverlay() {
  const z = AVATAR_SAFE_ZONE;
  return (
    <>
      <div style={{
        position: "absolute", left: z.x, top: z.y, width: z.w, height: z.h,
        border: "2px dashed rgba(255,60,60,.9)", background: "rgba(255,60,60,.08)",
      }} />
      <div style={{
        position: "absolute", left: 56, top: 188, width: 300, height: 300, borderRadius: 999,
        border: "2px dashed rgba(255,200,60,.9)",
      }} />
    </>
  );
}
