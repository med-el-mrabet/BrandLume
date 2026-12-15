"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Theme } from "./themes/types";
import { BANNER_H, BANNER_W } from "./canvas";
import { hiddenZones, SAFE_X_MAX, SAFE_X_MIN } from "./linkedin";
import { specDir, type BannerSpec, type Photo, type Proof } from "./spec";
import { baseBackground, GrainLayer, LightingLayers } from "./lighting/Background";
import { adjustLighting, resolveLighting, type Lighting } from "./lighting/engine";
import type { Dir, Lang } from "./i18n";
import { isolateDir, scriptTypography, typeset, type ScriptTypography } from "./typography";

type Props = { data: BannerSpec; theme: Theme; debug?: boolean };

// Headline size range + line height come from typography.ts (they differ per script).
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

/**
 * `start` = distance from the inline-start edge (left in LTR, right in RTL). In RTL the cutout is
 * mirrored (light comes from the other side) unless the vision service supplied `relit_rtl`.
 */
type PhotoLayout = {
  src: string; start: number; top: number; width: number; height: number; flip: boolean;
  /** Plain cutout under the relit one when relight < 1 (Studio "Relight intensity"). */
  base?: string; relight: number;
};

function photoLayout(photo: Photo, dir: Dir, adj?: BannerSpec["photoAdjust"], light?: BannerSpec["photoLight"]): PhotoLayout {
  const g = typeof photo === "string"
    ? { width: 1024, height: 1280, eyesY: 0.38, headTopY: 0.12, eyesX: 0.5 }
    : photo.canvas;
  const rtlSrc = dir === "rtl" && typeof photo !== "string" ? photo.files.relit_rtl : undefined;
  const noRim = light?.rim === false && typeof photo !== "string" ? photo.files.relit_norim : undefined;
  const src = rtlSrc ?? noRim ?? (typeof photo === "string" ? photo : photo.files.relit);
  const flip = dir === "rtl" && !rtlSrc;
  // Mirrored image → the eyes sit at (1 - eyesX) of its width, measured from the inline start.
  const eyesX = dir === "rtl" && !flip ? 1 - g.eyesX : g.eyesX;
  // Studio nudge: zoom around the eyes, then move (dx is physical: + = right).
  const zoom = adj?.zoom ?? 1;
  const eyesAtX = PHOTO_EYES_X + (adj?.dx ?? 0) * (dir === "rtl" ? -1 : 1);
  const eyesAtY = PHOTO_EYES + (adj?.dy ?? 0);
  const height = ((PHOTO_EYES - PHOTO_HEAD_TOP) / (g.eyesY - g.headTopY)) * zoom;
  const width = height * (g.width / g.height);
  const relight = light?.relight ?? 1;
  const base = relight < 1 && typeof photo !== "string" ? photo.files.cutout : undefined;
  return { src, height, width, flip, top: eyesAtY - g.eyesY * height, start: eyesAtX - eyesX * width, base, relight };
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
  const { colors: c, glass } = theme;
  const dir = specDir(data);
  const rtl = dir === "rtl";
  const ty = scriptTypography(theme, data.lang);
  const columnRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const scale = data.headlineScale ?? 1;
  const headlineMax = Math.round(ty.headline.maxSize * scale);
  const headlineMin = Math.max(28, Math.round(ty.headline.minSize * scale));
  const [fontSize, setFontSize] = useState(headlineMax);
  const centered = data.layout === "text-center";
  const [fitted, setFitted] = useState(false);
  /** What stopped the headline from being bigger: "height" (column full), "width" (needs >2 lines) or "none". */
  const [headlineLimit, setHeadlineLimit] = useState<"none" | "width" | "height">("none");
  const rowRef = useRef<HTMLDivElement>(null);
  // Fewer chips when the row also carries proof + CTA, so it never crowds.
  const chipsMax = data.chips.slice(0, Math.min(data.maxChips ?? 4, data.proof?.type === "stats" && data.cta ? 3 : 4));
  const [chipCount, setChipCount] = useState(chipsMax.length);
  const photo = data.photo ? photoLayout(data.photo, dir, data.photoAdjust, data.photoLight) : null;
  // Renderer waits for data-ready: fonts fitted AND photo decoded (no half-loaded screenshots).
  // Decoded image URLs (a Set, so re-running callback refs on every render is idempotent).
  const [loadedSrcs, setLoadedSrcs] = useState<ReadonlySet<string>>(() => new Set());
  const markLoaded = (src: string) => setLoadedSrcs((s) => (s.has(src) ? s : new Set(s).add(src)));
  const photoDone = !photo || (loadedSrcs.has(photo.src) && (!photo.base || loadedSrcs.has(photo.base)));
  const photoLoaded = (el: HTMLImageElement | null) => { if (el?.complete && el.getAttribute("src")) markLoaded(el.getAttribute("src")!); };
  const onPhoto = (e: { currentTarget: HTMLImageElement }) => markLoaded(e.currentTarget.getAttribute("src")!);
  // Brand logo: "ok" once decoded (only then is it measured), "error" if it can't load, so a
  // required-but-broken logo fails the art director's required-elements check.
  const [logoState, setLogoState] = useState<"loading" | "ok" | "error">(data.brand?.logo ? "loading" : "error");
  const ready = fitted && photoDone && (!data.brand?.logo || logoState !== "loading");
  const textLeft = data.layout === "text-left";
  const colLeft = textLeft ? QA_TEXT_LEFT.left : photo ? COL_LEFT_WITH_PHOTO : COL_LEFT;
  const colRight = textLeft ? BANNER_W - QA_TEXT_LEFT.left - QA_TEXT_LEFT.width : COL_RIGHT_PAD;
  // Seeded lighting (no seed → the preset's canonical look). Guarded against the text column.
  const lighting = useMemo(
    () => adjustLighting(resolveLighting(theme.lighting, data.lightSeed, { columnLeft: colLeft }), theme.lighting, data.light, { columnLeft: colLeft }).lighting,
    [theme.lighting, data.lightSeed, data.light, colLeft],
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
        const maxH = size * ty.headline.lineHeight * HEADLINE_MAX_LINES + 4;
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
    // ty is derived from data + theme only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, headlineMax, headlineMin]);

  const accentGradient = `linear-gradient(100deg, ${c.accentLight} 0%, ${c.accent} 85%)`;

  return (
    <div
      data-ready={ready ? "true" : "false"}
      data-headline-size={fontSize}
      data-headline-limit={headlineLimit}
      data-dir={dir}
      data-lang={data.lang}
      dir={dir}
      lang={data.lang}
      style={{
        position: "relative",
        width: BANNER_W,
        height: BANNER_H,
        overflow: "hidden",
        isolation: "isolate",
        fontFamily: ty.body.family,
        color: c.text,
        background: baseBackground(theme, rtl ? mirrorBase(lighting) : lighting),
      }}
    >
      {/* ── Lighting (seeded, see lighting/engine.ts). The engine reasons in the LTR frame
           (photo at the start, text at the end); RTL mirrors the rendered light as ONE layer so
           it still falls through the gap between the photo and the text. Grain isn't mirrored. ── */}
      <div aria-hidden style={{ position: "absolute", inset: 0, transform: rtl ? "scaleX(-1)" : undefined }}>
        <LightingLayers theme={theme} lighting={lighting} scrim={data.scrim} />
      </div>

      {/* Content layer: the renderer hides it to measure the bare lighting behind the text. */}
      <div data-layer="content" style={{ position: "absolute", inset: 0 }}>
      {/* Relight < 1: the plain cutout shows through under the relit one (no extra shadow). */}
      {photo?.base && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={photo.base} src={photo.base} alt="" ref={photoLoaded} onLoad={onPhoto} onError={onPhoto}
          style={{
            position: "absolute", insetInlineStart: photo.start, top: photo.top, width: photo.width, height: photo.height,
            transform: photo.flip ? "scaleX(-1)" : undefined, opacity: 1 - photo.relight,
          }} />
      )}
      {/* ── Photo (optional cutout) ──────────────────────────── */}
      {photo && (
        // Relit cutout already carries the style's light + rim; only seat it with a soft shadow.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={photo.src} src={photo.src} alt="" data-photo="" ref={photoLoaded}
          onLoad={onPhoto} onError={onPhoto}
          style={{
            position: "absolute", insetInlineStart: photo.start, top: photo.top, width: photo.width, height: photo.height,
            filter: `drop-shadow(0 18px 40px rgba(0,0,0,.45))`, transform: photo.flip ? "scaleX(-1)" : undefined,
            opacity: photo.base ? photo.relight : undefined,
          }} />
      )}

      {/* ── Top-left zone (free space above the profile photo) ── */}
      {!textLeft && <TopLeft data={data} theme={theme} ty={ty} logoState={logoState} onLogo={setLogoState} />}

      {/* ── Text column ──────────────────────────────────────── */}
      <div ref={columnRef} style={{
        position: "absolute", insetInlineStart: colLeft, insetInlineEnd: colRight, top: COL_PAD_Y, bottom: COL_PAD_Y,
        display: "flex", flexDirection: "column", justifyContent: "center",
        // "text-center": the whole stack is centred in the column (reference: TVAREET / Creator banners).
        ...(centered ? { alignItems: "center", textAlign: "center" as const } : null),
      }}>
        {/* Avatar proof leads the column (reference pattern); otherwise the role eyebrow does. */}
        {data.proof?.type === "avatars"
          ? <AvatarProof proof={data.proof} theme={theme} ty={ty} lang={data.lang} centered={centered} />
          : <Eyebrow text={typeset(data.eyebrow, data.lang)} theme={theme} ty={ty} />}

        <h1 ref={headlineRef} {...qa("headline", "text")} style={{
          margin: "16px 0 0", fontSize, lineHeight: ty.headline.lineHeight,
          fontFamily: ty.headline.family, fontWeight: ty.headline.weight,
          letterSpacing: `${ty.headline.tracking}em`,
          // Never break inside a word: a broken Arabic word loses its joins.
          textWrap: "balance", overflowWrap: "normal", wordBreak: "normal", color: c.text,
        }}>
          {data.headline.map((tok, i) => (
            <span key={i} data-part={i}>
              {i > 0 && " "}
              {tok.accent ? (
                <span data-accent="" {...qa("accent", "text")} style={accentStyle(ty, accentGradient)}>{typeset(tok.t, data.lang)}</span>
              ) : typeset(tok.t, data.lang)}
            </span>
          ))}
        </h1>

        {data.subline && (
          <p {...qa("subline", "text")} style={{
            margin: "14px 0 0", fontSize: ty.subline.size, lineHeight: ty.subline.lineHeight, fontWeight: 400,
            color: c.textMuted, letterSpacing: ty.script === "arabic" ? 0 : "-0.005em", maxWidth: 720,
          }}>{typeset(data.subline, data.lang)}</p>
        )}

        <div ref={rowRef} style={{
          display: "flex", alignItems: "center", gap: 18, marginTop: 24,
          ...(centered ? { justifyContent: "center", alignSelf: "stretch" } : null),
        }}>
          {chipsMax.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "nowrap" }}>
              {chipsMax.map((chip, i) => (
                <Chip key={i} label={typeset(chip, data.lang)} theme={theme} glass={glass} ty={ty} hidden={i >= chipCount} />
              ))}
            </div>
          )}
          {!centered && <div style={{ flex: 1 }} />}
          {data.proof?.type === "stats" && <StatsBar proof={data.proof} theme={theme} ty={ty} />}
          {data.cta && <Cta label={typeset(data.cta, data.lang)} theme={theme} ty={ty} rtl={rtl} />}
        </div>
      </div>

      </div>

      {/* Grain on top of everything — kills gradient banding. */}
      <GrainLayer lighting={lighting} />

      {debug && <SafeZoneOverlay dir={dir} />}
    </div>
  );
}

/* ── Pieces ──────────────────────────────────────────────────── */

/** Base gradient mirrored around the vertical axis (θ → 360° − θ). */
function mirrorBase(l: Lighting): Lighting {
  return { ...l, base: { ...l.base, angle: 360 - l.base.angle } };
}

/** Accent word style: Latin italic serif tucked into the line; Arabic calligraphic face in a padded, clip-safe box. */
function accentStyle(ty: ScriptTypography, gradient: string): CSSProperties {
  const a = ty.accent;
  return {
    fontFamily: a.family, fontStyle: a.style, fontWeight: a.weight,
    fontSize: `${a.scale}em`, letterSpacing: `${a.tracking}em`, lineHeight: a.lineHeight,
    backgroundImage: gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
    // Padding widens the painted (gradient) box so overhanging ink isn't cut off; the negative
    // margins give the borrowed space back (Latin keeps its historic -0.04em end tuck).
    paddingBlock: a.padBlock ? `${a.padBlock}em` : undefined,
    paddingInlineStart: `${a.padStart}em`, marginInlineStart: `-${a.padStart}em`,
    paddingInlineEnd: `${a.padEnd}em`,
    marginInlineEnd: ty.script === "latin" ? "-0.04em" : `-${a.padEnd}em`,
    WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone",
  };
}

function Eyebrow({ text, theme, ty }: { text: string; theme: Theme; ty: ScriptTypography }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, fontSize: ty.label.size, fontWeight: 600,
      letterSpacing: `${ty.label.tracking}em`, textTransform: ty.label.transform, color: theme.colors.textSubtle,
    }}>
      <span style={{ width: 22, height: 1, background: theme.colors.accent, opacity: 0.9 }} />
      <span {...qa("eyebrow", "text")}>{text}</span>
    </div>
  );
}

function Chip({ label, theme, glass, ty, hidden }: {
  label: string; theme: Theme; glass: Theme["glass"]; ty: ScriptTypography; hidden?: boolean;
}) {
  const style: CSSProperties = {
    display: hidden ? "none" : "inline-flex", alignItems: "center", gap: 8, height: 34, padding: "0 14px",
    borderRadius: 999, background: glass.fill, border: `1px solid ${glass.border}`,
    backdropFilter: `blur(${glass.blur}px)`, WebkitBackdropFilter: `blur(${glass.blur}px)`,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
    fontSize: ty.script === "arabic" ? 15 : 14, fontWeight: 500, color: theme.colors.text,
    letterSpacing: ty.script === "arabic" ? 0 : "-0.005em", whiteSpace: "nowrap",
  };
  return (
    <span data-chip="" {...(hidden ? {} : qa("chip", "box"))} style={style}>
      <span style={{
        width: 5, height: 5, borderRadius: 999, background: theme.colors.accent,
        boxShadow: `0 0 8px ${theme.colors.accent}`,
      }} />
      <bdi dir={isolateDir(label)}>{label}</bdi>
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
function TopLeft({ data, theme, ty, logoState, onLogo }: {
  data: BannerSpec; theme: Theme; ty: ScriptTypography; logoState: "loading" | "ok" | "error"; onLogo: (s: "ok" | "error") => void;
}) {
  const logo = data.brand?.logo;
  const hasProof = data.proof?.type === "logos" || data.proof?.type === "avatars";
  const rest = hasProof ? <TopLeftProof data={data} theme={theme} ty={ty} /> : null;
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

const TOP_LEFT_BOX: CSSProperties = { position: "absolute", insetInlineStart: TOP_LEFT_X, top: 46, display: "flex", alignItems: "center" };

/** Logos row, or the role as a glass pill when the role isn't already above the headline. */
function TopLeftProof({ data, theme, ty }: { data: BannerSpec; theme: Theme; ty: ScriptTypography }) {
  const c = theme.colors;
  const box: CSSProperties = { display: "flex", alignItems: "center" };
  if (data.proof?.type === "logos") {
    return (
      <div style={{ ...box, gap: 26 }}>
        {data.proof.items.slice(0, 4).map((l, i) => /^https?:\/\//.test(l) ? (
          // Uploaded logo: shown as a white silhouette at ~60 % (hard rule 5), measured as a box.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={l} alt="" {...qa("logo", "box")} style={{
            height: 26, width: "auto", maxWidth: 140, objectFit: "contain", filter: "brightness(0) invert(1)", opacity: 0.62, display: "block",
          }} />
        ) : (
          <bdi key={i} dir={isolateDir(l)} {...qa("logo", "text")} style={{
            fontSize: 17, fontWeight: 700, letterSpacing: isolateDir(l) === "rtl" ? 0 : "-0.035em", color: c.text, opacity: 0.62,
          }}>{l}</bdi>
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
          fontSize: ty.label.size - 1, fontWeight: 600, letterSpacing: ty.label.tracking ? "0.14em" : 0,
          textTransform: ty.label.transform, color: c.textMuted,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: 999, background: c.accent, boxShadow: `0 0 8px ${c.accent}` }} />
          {typeset(data.eyebrow, data.lang)}
        </span>
      </div>
    );
  }
  return null;
}

function AvatarProof({ proof, theme, ty, lang, centered }: { proof: AvatarsProof; theme: Theme; ty: ScriptTypography; lang: Lang; centered?: boolean }) {
  const c = theme.colors;
  const initials = proof.initials ?? ["AL", "MR", "JS", "KD"];
  return (
    <div {...qa("proof", "box")} style={{ display: "inline-flex", alignSelf: centered ? "center" : "flex-start", alignItems: "center", gap: 12 }}>
      <div style={{ display: "flex" }}>
        {initials.slice(0, 4).map((ini, i) => (
          <span key={ini + i} style={{
            width: 30, height: 30, borderRadius: 999, marginInlineStart: i ? -8 : 0,
            border: `2px solid ${c.baseTo}`, position: "relative", zIndex: 10 - i,
            background: `linear-gradient(140deg, ${AVATAR_FILLS[i % 5][0]}, ${AVATAR_FILLS[i % 5][1]})`,
            display: "grid", placeItems: "center", fontSize: 10, fontWeight: 600, paddingInlineStart: i ? 4 : 0,
            color: "rgba(255,255,255,.85)", letterSpacing: isolateDir(ini) === "rtl" ? 0 : "0.02em",
          }}>{ini}</span>
        ))}
      </div>
      <span style={{
        fontSize: ty.label.size, fontWeight: 600, letterSpacing: ty.label.tracking ? "0.12em" : 0,
        textTransform: ty.label.transform, color: c.textMuted,
      }}>
        {/* "+50" must stay "+50" inside RTL text (otherwise the bidi algorithm shows "50+"). */}
        <bdi dir="ltr" style={{ color: c.accentLight }}>+{proof.count}</bdi> {typeset(proof.label, lang)}
      </span>
    </div>
  );
}

/** Stats grouped in one glass container (reference: "+1,4M CA/ans · +5j · +1"). */
function StatsBar({ proof, theme, ty }: { proof: StatsProof; theme: Theme; ty: ScriptTypography }) {
  const c = theme.colors;
  const g = theme.glass;
  return (
    <div {...qa("stats", "box")} style={{
      display: "flex", alignItems: "center", gap: 22, height: 42, padding: "0 20px", marginInlineEnd: 14,
      borderRadius: 999, background: g.fill, border: `1px solid ${g.border}`,
      backdropFilter: `blur(${g.blur}px)`, WebkitBackdropFilter: `blur(${g.blur}px)`, whiteSpace: "nowrap",
    }}>
      {proof.items.slice(0, 3).map((s, i) => (
        <span key={i} style={{ display: "inline-flex", alignItems: "baseline", gap: 7 }}>
          <bdi dir={isolateDir(s.value)} style={{
            fontSize: 18, fontWeight: 650, letterSpacing: isolateDir(s.value) === "rtl" ? 0 : "-0.03em", color: c.text,
          }}>{s.value}</bdi>
          <bdi dir={isolateDir(s.label)} style={{ fontSize: ty.script === "arabic" ? 14 : 13, color: c.textSubtle }}>{s.label}</bdi>
        </span>
      ))}
    </div>
  );
}

function Cta({ label, theme, ty, rtl }: { label: string; theme: Theme; ty: ScriptTypography; rtl: boolean }) {
  const c = theme.colors;
  return (
    <span {...qa("cta", "box")} style={{
      display: "inline-flex", alignItems: "center", gap: 10, height: 42, padding: "0 8px 0 20px",
      borderRadius: 999, background: `linear-gradient(180deg, ${c.accentLight} -40%, ${c.accent} 60%)`,
      color: c.onAccent, fontSize: ty.script === "arabic" ? 16 : 15, fontWeight: 600,
      letterSpacing: ty.script === "arabic" ? 0 : "-0.01em", whiteSpace: "nowrap",
      boxShadow: `0 0 0 1px ${c.accentLight}55 inset, 0 8px 28px -6px ${c.accent}aa`,
    }}>
      {label}
      <span style={{
        width: 28, height: 28, borderRadius: 999, background: c.onAccent, color: c.accentLight,
        display: "grid", placeItems: "center", fontSize: 14,
      }}><Arrow flip={rtl} /></span>
    </span>
  );
}

/** Drawn, not typed: no design font has an arrow glyph (it fell back to a system font). */
function Arrow({ flip }: { flip: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden style={{ transform: flip ? "scaleX(-1)" : undefined }}>
      <path d="M2 7h9.5M7.5 3l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Debug: everything LinkedIn hides (profile photos, mobile side crops), from ./linkedin.ts. */
function SafeZoneOverlay({ dir }: { dir: Dir }) {
  return (
    <>
      {hiddenZones(dir).map((z) => {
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
