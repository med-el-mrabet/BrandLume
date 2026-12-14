"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { Theme } from "./themes/types";
import { BANNER_H, BANNER_W } from "./canvas";
import { HIDDEN_ZONES, SAFE_X_MAX, SAFE_X_MIN } from "./linkedin";
import type { BannerSpec, Photo, Proof } from "./spec";
import { grainDataUri } from "./effects";

type Props = { data: BannerSpec; theme: Theme; debug?: boolean };

const HEADLINE_MAX = 78;
const HEADLINE_MIN = 34;
const HEADLINE_LINE_HEIGHT = 1.02;
const HEADLINE_MAX_LINES = 2;

/** Text column geometry (right side, clear of the profile-photo zones). */
const COL_LEFT = 640;
/** With a photo the person stands between the avatar zone and the text. */
const COL_LEFT_WITH_PHOTO = 800;

/**
 * Photo placement rule (CLAUDE.md "Photo rules"): place the cutout by its eye line so every
 * person gets the same head size and position, whatever their original photo was.
 */
const PHOTO_HEAD_TOP = 40; // banner px
const PHOTO_EYES = 150; // banner px
const PHOTO_EYES_X = 606; // banner px

type PhotoLayout = { src: string; left: number; top: number; width: number; height: number };

function photoLayout(photo: Photo): PhotoLayout {
  const g = typeof photo === "string"
    ? { width: 1024, height: 1280, eyesY: 0.38, headTopY: 0.12, eyesX: 0.5 }
    : photo.canvas;
  const src = typeof photo === "string" ? photo : photo.files.relit;
  const height = (PHOTO_EYES - PHOTO_HEAD_TOP) / (g.eyesY - g.headTopY);
  const width = height * (g.width / g.height);
  return { src, height, width, top: PHOTO_EYES - g.eyesY * height, left: PHOTO_EYES_X - g.eyesX * width };
}
/** Right edge stays inside the mobile crop (+16 px breathing room). */
const COL_RIGHT_PAD = BANNER_W - SAFE_X_MAX + 16;
const COL_PAD_Y = 46;
/** Top-left zone starts inside the mobile crop too. */
const TOP_LEFT_X = SAFE_X_MIN + 16;
/** "text-left" (QA fixture only): column over the profile photo, MUST fail the safe-zone check. */
const QA_TEXT_LEFT = { left: 56, width: 820 };

/**
 * `data-qa` marks every element the renderer's safe-zone check measures:
 *   kind "text" → the glyph line boxes are measured; kind "box" → the element's own box (pills).
 */
const qa = (role: string, kind: "text" | "box") => ({ "data-qa": role, "data-qa-kind": kind });

export function BannerMidnightGlow({ data, theme, debug }: Props) {
  const { colors: c, fonts: f, effects: fx, glass } = theme;
  const fromTop = fx.lightFrom === "top";
  const columnRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const [fontSize, setFontSize] = useState(HEADLINE_MAX);
  const [fitted, setFitted] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  // Fewer chips when the row also carries proof + CTA, so it never crowds.
  const chipsMax = data.chips.slice(0, data.proof?.type === "stats" && data.cta ? 3 : 4);
  const [chipCount, setChipCount] = useState(chipsMax.length);
  const photo = data.photo ? photoLayout(data.photo) : null;
  // Renderer waits for data-ready: fonts fitted AND photo decoded (no half-loaded screenshots).
  const [photoDone, setPhotoDone] = useState(!photo);
  const ready = fitted && photoDone;
  const textLeft = data.layout === "text-left";
  const colLeft = textLeft ? QA_TEXT_LEFT.left : photo ? COL_LEFT_WITH_PHOTO : COL_LEFT;
  const colRight = textLeft ? BANNER_W - QA_TEXT_LEFT.left - QA_TEXT_LEFT.width : COL_RIGHT_PAD;

  // Shrink the headline until it fits in N lines AND the column fits the canvas.
  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      if (cancelled) return;
      const h = headlineRef.current;
      const col = columnRef.current;
      if (!h || !col) return;
      // 1) Drop trailing chips until the bottom row fits the column width (nothing may spill
      //    past the column into the mobile crop).
      const row = rowRef.current;
      const chipEls = row ? Array.from(row.querySelectorAll<HTMLElement>("[data-chip]")) : [];
      let n = chipEls.length;
      chipEls.forEach((el) => (el.style.display = "inline-flex"));
      while (row && n > 0 && row.scrollWidth > row.clientWidth + 1) chipEls[--n].style.display = "none";
      setChipCount(n);
      // 2) Shrink the headline.
      let size = HEADLINE_MAX;
      const fits = () => {
        h.style.fontSize = `${size}px`;
        const maxH = size * HEADLINE_LINE_HEIGHT * HEADLINE_MAX_LINES + 4;
        return h.scrollHeight <= maxH && col.scrollHeight <= BANNER_H - COL_PAD_Y * 2 + 1;
      };
      while (size > HEADLINE_MIN && !fits()) size -= 1;
      setFontSize(size);
      setFitted(true);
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

      {/* Wide soft light band: the dominant light shape in the blue references. */}
      <div style={{
        position: "absolute", left: `${fx.band.x}%`, top: "50%", width: fx.band.width, height: 1200,
        transform: `translate(-50%, -50%) rotate(${fx.band.angle}deg)`,
        background: `linear-gradient(90deg, transparent 0%, ${c.glow} 38%, ${c.streak} 50%, ${c.glow} 62%, transparent 100%)`,
        filter: "blur(48px)", opacity: fx.band.opacity, mixBlendMode: "screen",
      }} />
      {/* Diagonal beam: very wide bloom, soft body, thin hot core. Tapers toward the top. */}
      <Beam x={fx.beam.x} angle={fx.beam.angle} width={fx.beam.width * 4} blur={70}
        color={c.glow} opacity={fx.beam.opacity * 0.7} fromTop={fromTop} />
      <Beam x={fx.beam.x} angle={fx.beam.angle} width={fx.beam.width * 1.2} blur={34}
        color={c.accent} opacity={fx.beam.opacity * 0.8} fromTop={fromTop} />
      <Beam x={fx.beam.x + 0.3} angle={fx.beam.angle} width={14} blur={6}
        color={c.streak} opacity={fx.beam.opacity * 0.7} fromTop={fromTop} />
      <Beam x={fx.beam.x + 0.3} angle={fx.beam.angle} width={3} blur={1}
        color="#ffffff" opacity={fx.beam.opacity * 0.85} fromTop={fromTop} />
      {/* Faint secondary streak for depth. */}
      <Beam x={fx.beam.x + 7} angle={fx.beam.angle - 3} width={40} blur={16}
        color={c.accent} opacity={fx.beam.opacity * 0.35} fromTop={fromTop} />
      {/* Source hotspot where the beam meets the edge the light comes from. */}
      <div style={{
        position: "absolute", left: `${fx.beam.x + (fromTop ? -2 : 2)}%`, [fromTop ? "top" : "bottom"]: -150,
        width: 560, height: 260, transform: "translateX(-50%)",
        background: `radial-gradient(ellipse at center, ${c.streak}66 0%, ${c.glow}40 30%, transparent 68%)`,
        filter: "blur(24px)", mixBlendMode: "screen",
      }} />
      {/* Soft ambient light behind the text so the right side isn't flat. */}
      <div style={{
        position: "absolute", left: "52%", top: "-10%", width: 1000, height: 560,
        background: `radial-gradient(closest-side, ${c.glow} 0%, ${c.glow2} 55%, transparent 100%)`,
        filter: "blur(40px)", opacity: fx.field,
      }} />

      {fx.grid > 0 && <Grid opacity={fx.grid} />}

      {/* Readability scrim behind the text column. */}
      <div style={{
        position: "absolute", inset: 0,
        background: `linear-gradient(90deg, transparent 0%, transparent 36%, ${c.baseFrom}40 62%, ${c.baseFrom}66 100%)`,
      }} />

      {/* Vignette */}
      <div style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(130% 160% at 42% 45%, transparent 45%, rgba(0,0,0,${fx.vignette}) 100%)`,
      }} />

      {/* ── Photo (optional cutout) ──────────────────────────── */}
      {photo && (
        // Relit cutout already carries the style's light + rim; only seat it with a soft shadow.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.src} alt="" ref={(el) => { if (el?.complete) setPhotoDone(true); }}
          onLoad={() => setPhotoDone(true)} onError={() => setPhotoDone(true)}
          style={{
            position: "absolute", left: photo.left, top: photo.top, width: photo.width, height: photo.height,
            filter: `drop-shadow(0 18px 40px rgba(0,0,0,.45))`,
          }} />
      )}

      {/* ── Top-left zone (free space above the profile photo) ── */}
      {!textLeft && <TopLeft data={data} theme={theme} />}

      {/* ── Text column ──────────────────────────────────────── */}
      <div ref={columnRef} style={{
        position: "absolute", left: colLeft, right: colRight, top: COL_PAD_Y, bottom: COL_PAD_Y,
        display: "flex", flexDirection: "column", justifyContent: "center",
      }}>
        {/* Avatar proof leads the column (reference pattern); otherwise the role eyebrow does. */}
        {data.proof?.type === "avatars"
          ? <AvatarProof proof={data.proof} theme={theme} />
          : <Eyebrow text={data.eyebrow} theme={theme} />}

        <h1 ref={headlineRef} {...qa("headline", "text")} style={{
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
          <p {...qa("subline", "text")} style={{
            margin: "14px 0 0", fontSize: 18.5, lineHeight: 1.4, fontWeight: 400,
            color: c.textMuted, letterSpacing: "-0.005em", maxWidth: 720,
          }}>{data.subline}</p>
        )}

        <div ref={rowRef} style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 24 }}>
          {chipsMax.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "nowrap" }}>
              {chipsMax.map((chip, i) => (
                <Chip key={chip} label={chip} theme={theme} glass={glass} hidden={i >= chipCount} />
              ))}
            </div>
          )}
          <div style={{ flex: 1 }} />
          {data.proof?.type === "stats" && <StatsBar proof={data.proof} theme={theme} />}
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

function Beam({ x, angle, width, blur, color, opacity, fromTop }: {
  x: number; angle: number; width: number; blur: number; color: string; opacity: number; fromTop?: boolean;
}) {
  return (
    <div style={{
      position: "absolute", left: `${x}%`, top: "50%", width, height: 1400,
      transform: `translate(-50%, -50%) rotate(${angle}deg)`,
      background: `linear-gradient(90deg, transparent 0%, ${color}55 30%, ${color} 50%, ${color}55 70%, transparent 100%)`,
      // Strongest at the edge the light comes from (default: source below frame), fading away from it.
      maskImage: `linear-gradient(${fromTop ? 0 : 180}deg, transparent 22%, rgba(0,0,0,.35) 42%, black 62%, black 100%)`,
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

function Eyebrow({ text, theme }: { text: string; theme: Theme }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, fontSize: 13, fontWeight: 600,
      letterSpacing: "0.2em", textTransform: "uppercase", color: theme.colors.textSubtle,
    }}>
      <span style={{ width: 22, height: 1, background: theme.colors.accent, opacity: 0.9 }} />
      <span {...qa("eyebrow", "text")}>{text}</span>
    </div>
  );
}

function Chip({ label, theme, glass, hidden }: { label: string; theme: Theme; glass: Theme["glass"]; hidden?: boolean }) {
  const style: CSSProperties = {
    display: hidden ? "none" : "inline-flex", alignItems: "center", gap: 8, height: 34, padding: "0 14px",
    borderRadius: 999, background: glass.fill, border: `1px solid ${glass.border}`,
    backdropFilter: `blur(${glass.blur}px)`, WebkitBackdropFilter: `blur(${glass.blur}px)`,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
    fontSize: 14, fontWeight: 500, color: theme.colors.text, letterSpacing: "-0.005em",
    whiteSpace: "nowrap",
  };
  return (
    <span data-chip="" {...(hidden ? {} : qa("chip", "box"))} style={style}>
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

type AvatarsProof = Extract<Proof, { type: "avatars" }>;
type StatsProof = Extract<Proof, { type: "stats" }>;

/** Logos row, or the role as a glass pill when the role isn't already above the headline. */
function TopLeft({ data, theme }: { data: BannerSpec; theme: Theme }) {
  const c = theme.colors;
  const box: CSSProperties = { position: "absolute", left: TOP_LEFT_X, top: 46, display: "flex", alignItems: "center" };
  if (data.proof?.type === "logos") {
    return (
      <div style={{ ...box, gap: 26 }}>
        {data.proof.items.slice(0, 4).map((l) => (
          <span key={l} {...qa("logo", "text")} style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.035em", color: c.text, opacity: 0.62 }}>{l}</span>
        ))}
      </div>
    );
  }
  if (data.proof?.type === "avatars") {
    const g = theme.glass;
    return (
      <div style={box}>
        <span {...qa("role", "box")} style={{
          display: "inline-flex", alignItems: "center", gap: 9, height: 32, padding: "0 14px",
          borderRadius: 999, background: g.fill, border: `1px solid ${g.border}`,
          backdropFilter: `blur(${g.blur}px)`, WebkitBackdropFilter: `blur(${g.blur}px)`,
          fontSize: 12, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: c.textMuted,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: 999, background: c.accent, boxShadow: `0 0 8px ${c.accent}` }} />
          {data.eyebrow}
        </span>
      </div>
    );
  }
  return null;
}

function AvatarProof({ proof, theme }: { proof: AvatarsProof; theme: Theme }) {
  const c = theme.colors;
  const initials = proof.initials ?? ["AL", "MR", "JS", "KD"];
  return (
    <div {...qa("proof", "box")} style={{ display: "inline-flex", alignSelf: "flex-start", alignItems: "center", gap: 12 }}>
      <div style={{ display: "flex" }}>
        {initials.slice(0, 4).map((ini, i) => (
          <span key={ini + i} style={{
            width: 30, height: 30, borderRadius: 999, marginLeft: i ? -8 : 0,
            border: `2px solid ${c.baseTo}`, position: "relative", zIndex: 10 - i,
            background: `linear-gradient(140deg, ${AVATAR_FILLS[i % 5][0]}, ${AVATAR_FILLS[i % 5][1]})`,
            display: "grid", placeItems: "center", fontSize: 10, fontWeight: 600, paddingLeft: i ? 4 : 0,
            color: "rgba(255,255,255,.85)", letterSpacing: "0.02em",
          }}>{ini}</span>
        ))}
      </div>
      <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.textMuted }}>
        <span style={{ color: c.accentLight }}>+{proof.count}</span> {proof.label}
      </span>
    </div>
  );
}

/** Stats grouped in one glass container (reference: "+1,4M CA/ans · +5j · +1"). */
function StatsBar({ proof, theme }: { proof: StatsProof; theme: Theme }) {
  const c = theme.colors;
  const g = theme.glass;
  return (
    <div {...qa("stats", "box")} style={{
      display: "flex", alignItems: "center", gap: 22, height: 42, padding: "0 20px", marginRight: 14,
      borderRadius: 999, background: g.fill, border: `1px solid ${g.border}`,
      backdropFilter: `blur(${g.blur}px)`, WebkitBackdropFilter: `blur(${g.blur}px)`, whiteSpace: "nowrap",
    }}>
      {proof.items.slice(0, 3).map((s) => (
        <span key={s.label} style={{ display: "inline-flex", alignItems: "baseline", gap: 7 }}>
          <span style={{ fontSize: 18, fontWeight: 650, letterSpacing: "-0.03em", color: c.text }}>{s.value}</span>
          <span style={{ fontSize: 13, color: c.textSubtle }}>{s.label}</span>
        </span>
      ))}
    </div>
  );
}

function Cta({ label, theme }: { label: string; theme: Theme }) {
  const c = theme.colors;
  return (
    <span {...qa("cta", "box")} style={{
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

/** Debug: everything LinkedIn hides (profile photos, mobile side crops), from ./linkedin.ts. */
function SafeZoneOverlay() {
  return (
    <>
      {HIDDEN_ZONES.map((z) => {
        const color = z.device === "desktop" ? "255,60,60" : "255,170,60";
        const common: CSSProperties = {
          position: "absolute", border: `2px dashed rgba(${color},.95)`, background: `rgba(${color},.12)`,
          pointerEvents: "none",
        };
        return z.shape === "circle"
          ? <div key={z.id} title={z.label} style={{ ...common, left: z.cx - z.r, top: z.cy - z.r, width: z.r * 2, height: z.r * 2, borderRadius: 999 }} />
          : <div key={z.id} title={z.label} style={{ ...common, left: z.x, top: z.y, width: z.w, height: z.h }} />;
      })}
    </>
  );
}
