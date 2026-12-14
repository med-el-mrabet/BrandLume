"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Theme } from "./themes/types";
import { BANNER_H, BANNER_W } from "./canvas";
import { HIDDEN_ZONES, SAFE_X_MAX, SAFE_X_MIN } from "./linkedin";
import type { BannerSpec, Photo, Proof } from "./spec";
import { baseBackground, GrainLayer, LightingLayers } from "./lighting/Background";
import { resolveLighting } from "./lighting/engine";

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
  const { colors: c, fonts: f, glass } = theme;
  const columnRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const scale = data.headlineScale ?? 1;
  const headlineMax = Math.round(HEADLINE_MAX * scale);
  const headlineMin = Math.max(28, Math.round(HEADLINE_MIN * scale));
  const [fontSize, setFontSize] = useState(headlineMax);
  const centered = data.layout === "text-center";
  const [fitted, setFitted] = useState(false);
  /** What stopped the headline from being bigger: "height" (column full), "width" (needs >2 lines) or "none". */
  const [headlineLimit, setHeadlineLimit] = useState<"none" | "width" | "height">("none");
  const rowRef = useRef<HTMLDivElement>(null);
  // Fewer chips when the row also carries proof + CTA, so it never crowds.
  const chipsMax = data.chips.slice(0, Math.min(data.maxChips ?? 4, data.proof?.type === "stats" && data.cta ? 3 : 4));
  const [chipCount, setChipCount] = useState(chipsMax.length);
  const photo = data.photo ? photoLayout(data.photo) : null;
  // Renderer waits for data-ready: fonts fitted AND photo decoded (no half-loaded screenshots).
  const [photoDone, setPhotoDone] = useState(!photo);
  // Brand logo: "ok" once decoded (only then is it measured), "error" if it can't load, so a
  // required-but-broken logo fails the art director's required-elements check.
  const [logoState, setLogoState] = useState<"loading" | "ok" | "error">(data.brand?.logo ? "loading" : "error");
  const ready = fitted && photoDone && (!data.brand?.logo || logoState !== "loading");
  const textLeft = data.layout === "text-left";
  const colLeft = textLeft ? QA_TEXT_LEFT.left : photo ? COL_LEFT_WITH_PHOTO : COL_LEFT;
  const colRight = textLeft ? BANNER_W - QA_TEXT_LEFT.left - QA_TEXT_LEFT.width : COL_RIGHT_PAD;
  // Seeded lighting (no seed → the preset's canonical look). Guarded against the text column.
  const lighting = useMemo(
    () => resolveLighting(theme.lighting, data.lightSeed, { columnLeft: colLeft }),
    [theme.lighting, data.lightSeed, colLeft],
  );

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
      let size = headlineMax;
      const fits = () => {
        h.style.fontSize = `${size}px`;
        const maxH = size * HEADLINE_LINE_HEIGHT * HEADLINE_MAX_LINES + 4;
        return h.scrollHeight <= maxH && col.scrollHeight <= BANNER_H - COL_PAD_Y * 2 + 1;
      };
      while (size > headlineMin && !fits()) size -= 1;
      // Diagnose the binding constraint one step up (read by the art director's fixes).
      let limit: "none" | "width" | "height" = "none";
      if (size < headlineMax) {
        h.style.fontSize = `${size + 1}px`;
        const tooTall = col.scrollHeight > BANNER_H - COL_PAD_Y * 2 + 1;
        limit = tooTall ? "height" : "width";
        h.style.fontSize = `${size}px`;
      }
      setHeadlineLimit(limit);
      setFontSize(size);
      setFitted(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [data, headlineMax, headlineMin]);

  const accentGradient = `linear-gradient(100deg, ${c.accentLight} 0%, ${c.accent} 85%)`;

  return (
    <div
      data-ready={ready ? "true" : "false"}
      data-headline-size={fontSize}
      data-headline-limit={headlineLimit}
      style={{
        position: "relative",
        width: BANNER_W,
        height: BANNER_H,
        overflow: "hidden",
        isolation: "isolate",
        fontFamily: f.sans,
        color: c.text,
        background: baseBackground(theme, lighting),
      }}
    >
      {/* ── Lighting (seeded, see lighting/engine.ts) ─────────── */}
      <LightingLayers theme={theme} lighting={lighting} scrim={data.scrim} />

      {/* Content layer: the renderer hides it to measure the bare lighting behind the text. */}
      <div data-layer="content" style={{ position: "absolute", inset: 0 }}>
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
      {!textLeft && <TopLeft data={data} theme={theme} logoState={logoState} onLogo={setLogoState} />}

      {/* ── Text column ──────────────────────────────────────── */}
      <div ref={columnRef} style={{
        position: "absolute", left: colLeft, right: colRight, top: COL_PAD_Y, bottom: COL_PAD_Y,
        display: "flex", flexDirection: "column", justifyContent: "center",
        // "text-center": the whole stack is centred in the column (reference: TVAREET / Creator banners).
        ...(centered ? { alignItems: "center", textAlign: "center" as const } : null),
      }}>
        {/* Avatar proof leads the column (reference pattern); otherwise the role eyebrow does. */}
        {data.proof?.type === "avatars"
          ? <AvatarProof proof={data.proof} theme={theme} centered={centered} />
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
                <span {...qa("accent", "text")} style={{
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

        <div ref={rowRef} style={{
          display: "flex", alignItems: "center", gap: 18, marginTop: 24,
          ...(centered ? { justifyContent: "center", alignSelf: "stretch" } : null),
        }}>
          {chipsMax.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "nowrap" }}>
              {chipsMax.map((chip, i) => (
                <Chip key={chip} label={chip} theme={theme} glass={glass} hidden={i >= chipCount} />
              ))}
            </div>
          )}
          {!centered && <div style={{ flex: 1 }} />}
          {data.proof?.type === "stats" && <StatsBar proof={data.proof} theme={theme} />}
          {data.cta && <Cta label={data.cta} theme={theme} />}
        </div>
      </div>

      </div>

      {/* Grain on top of everything — kills gradient banding. */}
      <GrainLayer lighting={lighting} />

      {debug && <SafeZoneOverlay />}
    </div>
  );
}

/* ── Pieces ──────────────────────────────────────────────────── */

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

/** Company logo (brand lock), then the logos row or the role pill. */
function TopLeft({ data, theme, logoState, onLogo }: {
  data: BannerSpec; theme: Theme; logoState: "loading" | "ok" | "error"; onLogo: (s: "ok" | "error") => void;
}) {
  const logo = data.brand?.logo;
  const hasProof = data.proof?.type === "logos" || data.proof?.type === "avatars";
  const rest = hasProof ? <TopLeftProof data={data} theme={theme} /> : null;
  if (!logo) return rest && <div style={TOP_LEFT_BOX}>{rest}</div>;
  return (
    <div style={{ ...TOP_LEFT_BOX, gap: 20 }}>
      {logoState !== "error" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt={data.brand?.name ?? ""} {...(logoState === "ok" ? qa("brand-logo", "box") : {})}
          // complete is also true for an image that failed before hydration (onError never fires then).
          ref={(el) => { if (el?.complete) onLogo(el.naturalWidth > 0 ? "ok" : "error"); }}
          onLoad={() => onLogo("ok")} onError={() => onLogo("error")}
          style={{ height: 30, width: "auto", maxWidth: 220, objectFit: "contain", display: "block" }} />
      )}
      {rest && <span style={{ width: 1, height: 22, background: theme.glass.border }} />}
      {rest}
    </div>
  );
}

const TOP_LEFT_BOX: CSSProperties = { position: "absolute", left: TOP_LEFT_X, top: 46, display: "flex", alignItems: "center" };

/** Logos row, or the role as a glass pill when the role isn't already above the headline. */
function TopLeftProof({ data, theme }: { data: BannerSpec; theme: Theme }) {
  const c = theme.colors;
  const box: CSSProperties = { display: "flex", alignItems: "center" };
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

function AvatarProof({ proof, theme, centered }: { proof: AvatarsProof; theme: Theme; centered?: boolean }) {
  const c = theme.colors;
  const initials = proof.initials ?? ["AL", "MR", "JS", "KD"];
  return (
    <div {...qa("proof", "box")} style={{ display: "inline-flex", alignSelf: centered ? "center" : "flex-start", alignItems: "center", gap: 12 }}>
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
