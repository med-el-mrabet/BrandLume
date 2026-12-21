"use client";

/**
 * The ONE banner template every style pack renders through. A style changes tokens (colours,
 * voice, glass, chip look, texture, lighting ranges, special decor) — never layout code.
 *
 * Layouts (spec.layout): "text-right-photo-left" (Classic), "photo-right" (Spotlight),
 * "text-center" (Text only), + the "text-left" QA fixture that must fail the safe-zone check.
 * Every placement uses logical properties, so RTL mirrors everything.
 */
import { cutoutCanvas, cutoutSrc, Person, personLoadKeys, photoLightOptions } from "./photo";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Theme } from "./themes/types";
import { BANNER_H, BANNER_W } from "./canvas";
import { hiddenZones, SAFE_X_MAX, SAFE_X_MIN } from "./linkedin";
import { specDir, type BannerSpec, type Photo } from "./spec";
import { baseBackground, GrainLayer, LightingLayers } from "./lighting/Background";
import { adjustLighting, resolveLighting, type Lighting } from "./lighting/engine";
import type { Dir, Lang } from "./i18n";
import { isolateDir, scriptTypography, typeset, type ScriptTypography } from "./typography";
import { bannerContent, isLogoImage, type AvatarsContent, type StatItem } from "./content";
import { SpecialDecorLayer } from "./decor";

type Props = { data: BannerSpec; theme: Theme; debug?: boolean };

// Headline size range + line height come from typography.ts (they differ per script / voice).
// Two lines is the design; a third is allowed only when two can't hold the words at the minimum
// size (very long headline next to a photo) — the Studio then suggests a shorter headline.
const HEADLINE_LINES = [2, 3] as const;
/** Absolute minimum headline size, below any voice's own floor (overflow is worse than small). */
const HEADLINE_FLOOR = 30;

/** Right edge stays inside the mobile crop (+16 px breathing room). */
const COL_RIGHT_PAD = BANNER_W - SAFE_X_MAX + 16;
const COL_PAD_Y = 46;
/** Top-left zone starts inside the mobile crop too. */
const TOP_LEFT_X = SAFE_X_MIN + 16;
/** "text-left" (QA fixture only): column over the profile photo, MUST fail the safe-zone check. */
const QA_TEXT_LEFT = { left: 56, width: 820 };

/**
 * Photo placement rule (CLAUDE.md "Photo rules"): place the cutout by its eye line so every
 * person gets the same head size and position, whatever their original photo was.
 */
const PHOTO_HEAD_TOP = 40; // banner px
const PHOTO_EYES = 150; // banner px

/**
 * Layout geometry (logical frame: start = left in LTR). Column = [colStart, BANNER_W - colEndPad].
 *  Classic:   the person stands between the profile-photo zone and the text (eyes x 606).
 *  Spotlight: text in the middle, the person on the end side (eyes x 1236: hair stays inside the mobile crop),
 *             column starts at 580 (> 565: clear of the photo zones below y 170).
 *  Text only: no cutout, the stack centred on the free two-thirds.
 */
export type Geometry = { colStart: number; colEndPad: number; eyesX: number | null; centered: boolean; photoEnd: boolean };
export function layoutGeometry(layout: BannerSpec["layout"], hasPhoto: boolean): Geometry {
  switch (layout) {
    case "text-left":
      return { colStart: QA_TEXT_LEFT.left, colEndPad: BANNER_W - QA_TEXT_LEFT.left - QA_TEXT_LEFT.width, eyesX: null, centered: false, photoEnd: false };
    case "text-center":
      return { colStart: 640, colEndPad: COL_RIGHT_PAD, eyesX: null, centered: true, photoEnd: false };
    case "photo-right":
      return hasPhoto
        ? { colStart: 580, colEndPad: BANNER_W - 1074, eyesX: 1236, centered: false, photoEnd: true }
        : { colStart: 640, colEndPad: COL_RIGHT_PAD, eyesX: null, centered: false, photoEnd: false };
    default:
      return hasPhoto
        ? { colStart: 800, colEndPad: COL_RIGHT_PAD, eyesX: 606, centered: false, photoEnd: false }
        : { colStart: 640, colEndPad: COL_RIGHT_PAD, eyesX: null, centered: false, photoEnd: false };
  }
}

/**
 * `start` = distance from the inline-start edge. The cutout is placed as it is: never mirrored,
 * relit or filtered (photo-fidelity rule, see photo.tsx), only scaled and positioned.
 */
type PhotoLayout = { src: string; start: number; top: number; width: number; height: number };

function photoLayout(photo: Photo, dir: Dir, eyesXAt: number, adj?: BannerSpec["photoAdjust"]): PhotoLayout {
  const g = cutoutCanvas(photo);
  // `start` is logical: in RTL the inline start is the physical right, so mirror the eye fraction.
  const eyesX = dir === "rtl" ? 1 - g.eyesX : g.eyesX;
  // Studio nudge: zoom around the eyes, then move (dx is physical: + = right).
  const zoom = adj?.zoom ?? 1;
  const eyesAtX = eyesXAt + (adj?.dx ?? 0) * (dir === "rtl" ? -1 : 1);
  const eyesAtY = PHOTO_EYES + (adj?.dy ?? 0);
  const height = ((PHOTO_EYES - PHOTO_HEAD_TOP) / (g.eyesY - g.headTopY)) * zoom;
  const width = height * (g.width / g.height);
  return { src: cutoutSrc(photo), height, width, top: eyesAtY - g.eyesY * height, start: eyesAtX - eyesX * width };
}

/**
 * Where the person lands on the 1584×396 canvas (PHYSICAL CSS px), or null without a photo.
 * Same maths as the template; the photo-fidelity test uses it to compare the exported person
 * with the original cutout pixel for pixel.
 */
export function personBox(spec: BannerSpec): { left: number; top: number; width: number; height: number; src: string } | null {
  const geo = layoutGeometry(spec.layout, !!spec.photo);
  if (!spec.photo || geo.eyesX === null) return null;
  const dir = specDir(spec);
  const p = photoLayout(spec.photo, dir, geo.eyesX, spec.photoAdjust);
  return { left: dir === "rtl" ? BANNER_W - p.start - p.width : p.start, top: p.top, width: p.width, height: p.height, src: p.src };
}

/**
 * `data-qa` marks every element the renderer's safe-zone check measures:
 *   kind "text" → the glyph line boxes are measured; kind "box" → the element's own box (pills).
 */
const qa = (role: string, kind: "text" | "box") => ({ "data-qa": role, "data-qa-kind": kind });

/** Bottom-row items the fitter may hide (in this order) when even one chip can't fit beside them. */
const ROW_DROP_ORDER = ["avatars", "stats"] as const;
type RowDroppable = (typeof ROW_DROP_ORDER)[number];

/** Elements the fitter may hide (in this order) when the column can't fit even at the minimum size. */
const DROP_ORDER = ["quote", "subline"] as const;
type Droppable = (typeof DROP_ORDER)[number];

export function BannerTemplate({ data, theme, debug }: Props) {
  const { colors: c } = theme;
  const dir = specDir(data);
  const rtl = dir === "rtl";
  const light = theme.polarity === "light";
  const ty = scriptTypography(theme, data.lang);
  const content = bannerContent(data);
  const columnRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const scale = data.headlineScale ?? 1;
  const headlineMax = Math.round(ty.headline.maxSize * scale);
  const headlineMin = Math.max(28, Math.round(ty.headline.minSize * scale));
  const [fontSize, setFontSize] = useState(headlineMax);
  const [fitted, setFitted] = useState(false);
  /** What stopped the headline from being bigger: "height" (column full), "width" (needs >2 lines) or "none". */
  const [headlineLimit, setHeadlineLimit] = useState<"none" | "width" | "height">("none");
  const [dropped, setDropped] = useState<Droppable[]>([]);
  const [rowDropped, setRowDropped] = useState<RowDroppable[]>([]);
  /** Final fit verdict: "ok", or "overflow" when even the minimum size + drops can't fit (a bug). */
  const [fit, setFit] = useState<{ ok: boolean; lines: number }>({ ok: true, lines: 0 });
  const rowRef = useRef<HTMLDivElement>(null);
  const geo = layoutGeometry(data.layout, !!data.photo);
  /** Studio "Spacing": scales the column gaps (absent = 1 = canonical pixels). */
  const sp = data.spacing ?? 1;
  /** Classic + photo: the head fills the top-left zone (x ≥ ~500 at y < 90): no role pill there. */
  const personTopLeft = !!data.photo && geo.eyesX !== null && !geo.photoEnd;
  // Avatars lead the column only when the top-left role pill has room: with a photo, Classic puts
  // the head there and Spotlight starts the column at x 580 (a long role pill would run under it).
  const avatarsAt: "lead" | "row" = personTopLeft || (!!data.photo && geo.photoEnd) ? "row" : content.avatarsAt;
  // Fewer chips when the row also carries stats/avatars + CTA, so it never crowds.
  const rowBusy = (content.stats || (content.avatars && avatarsAt === "row")) && content.cta;
  const chipsMax = content.chips.slice(0, Math.min(data.maxChips ?? 4, rowBusy ? 2 : 3));
  const [chipCount, setChipCount] = useState(chipsMax.length);
  const photo = data.photo && geo.eyesX !== null ? photoLayout(data.photo, dir, geo.eyesX, data.photoAdjust) : null;
  // Renderer waits for data-ready: fonts fitted AND photo decoded (no half-loaded screenshots).
  const [loadedSrcs, setLoadedSrcs] = useState<ReadonlySet<string>>(() => new Set());
  const markLoaded = (key: string) => setLoadedSrcs((s) => (s.has(key) ? s : new Set(s).add(key)));
  const photoShadow = light ? 0.18 : 0.45;
  const photoDone = !photo || personLoadKeys(photo.src, photoShadow > 0).every((k) => loadedSrcs.has(k));
  const photoOpts = photoLightOptions(data);
  // Brand logo: "ok" once decoded (only then is it measured), "error" if it can't load, so a
  // required-but-broken logo fails the art director's required-elements check.
  const [logoState, setLogoState] = useState<"loading" | "ok" | "error">(data.brand?.logo ? "loading" : "error");
  const [decorReady, setDecorReady] = useState(true);
  /** The top-left client-logo row has been fitted (images decoded, trailing logos that don't fit hidden). */
  const [logosFitted, setLogosFitted] = useState(!content.logos);
  const ready = fitted && photoDone && decorReady && logosFitted && (!data.brand?.logo || logoState !== "loading");
  const textLeft = data.layout === "text-left";
  // Seeded lighting (no seed → the preset's canonical look). The engine reasons in a frame where
  // the person is at the start and the text at the end: mirrored for RTL, mirrored again for
  // Spotlight (person on the end side) — where the light also moves 12 % toward the person, so it
  // backlights them instead of crossing the headline.
  const frameMirror = rtl !== geo.photoEnd;
  const lightCtx = useMemo(() => ({
    columnLeft: geo.photoEnd ? geo.colEndPad : geo.colStart,
    shiftX: geo.photoEnd ? -12 : 0,
    mirrorZones: geo.photoEnd,
  }), [geo.photoEnd, geo.colEndPad, geo.colStart]);
  const lighting = useMemo(
    () => adjustLighting(resolveLighting(theme.lighting, data.lightSeed, lightCtx), theme.lighting, data.light, lightCtx).lighting,
    [theme.lighting, data.lightSeed, data.light, lightCtx],
  );

  // Fit: chips to the row width, then the headline to 2 lines + the column to the canvas height;
  // if even the minimum size doesn't fit, hide the quote, then the subline (reported in data-dropped).
  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      if (cancelled) return;
      const h = headlineRef.current;
      const col = columnRef.current;
      if (!h || !col) return;
      // Rects are post-transform: in a scaled preview (Studio canvas, thumbnails) they shrink with the
      // CSS scale. Divide by it so the fit is measured in banner px, exactly as the renderer (1:1) sees it.
      const scale = col.offsetWidth ? col.getBoundingClientRect().width / col.offsetWidth || 1 : 1;
      const rectH = (el: Element) => el.getBoundingClientRect().height / scale;
      // 1) Bottom row to the column width. Keep at least one chip if possible: drop trailing chips,
      //    then (if even ONE chip can't fit) the row's avatar proof, then its stats, then chips again.
      const row = rowRef.current;
      const chipEls = row ? Array.from(row.querySelectorAll<HTMLElement>("[data-chip]")) : [];
      const rowItems = row ? ROW_DROP_ORDER.map((k) => [k, row.querySelector<HTMLElement>(`[data-row-drop="${k}"]`)] as const).filter(([, el]) => el) : [];
      rowItems.forEach(([, el]) => (el!.style.display = "contents"));
      const overflows = () => !!row && row.scrollWidth > row.clientWidth + 1;
      const fitChips = (min: number) => {
        let k = chipEls.length;
        chipEls.forEach((el) => (el.style.display = "inline-flex"));
        while (k > min && overflows()) chipEls[--k].style.display = "none";
        return k;
      };
      let n = fitChips(chipEls.length ? 1 : 0);
      const rowGone: RowDroppable[] = [];
      for (const [k, el] of rowItems) {
        if (!overflows()) break;
        el!.style.display = "none";
        rowGone.push(k);
        n = fitChips(chipEls.length ? 1 : 0);
      }
      if (overflows()) n = fitChips(0);
      setChipCount(n);
      setRowDropped(rowGone);
      // 2) Shrink the headline; drop optional lines only if the minimum size still overflows.
      const droppables = DROP_ORDER.map((k) => [k, col.querySelector<HTMLElement>(`[data-drop="${k}"]`)] as const).filter(([, el]) => el);
      droppables.forEach(([, el]) => (el!.style.display = ""));
      // Layout boxes, not scrollHeight: an italic accent's descender ink (the "p" of "predictable")
      // overflows its line box and must not count as an extra line or a taller column.
      const colFits = () => {
        const boxes = Array.from(col.children, (el) => el.getBoundingClientRect()).filter((r) => r.height > 0);
        const used = boxes.length ? (Math.max(...boxes.map((r) => r.bottom)) - Math.min(...boxes.map((r) => r.top))) / scale : 0;
        return used <= BANNER_H - COL_PAD_Y * 2 + 1;
      };
      let maxLines: number = HEADLINE_LINES[0];
      const fitsAt = (size: number) => {
        h.style.fontSize = `${size}px`;
        // Line-count test: a mixed-font line (larger italic accent) is a few px taller than
        // size × line-height, while one more line adds a whole size — so allow 0.3 × size of slack.
        const maxH = size * ty.headline.lineHeight * maxLines + Math.max(2, size * 0.3);
        return rectH(h) <= maxH && colFits();
      };
      const gone: Droppable[] = [];
      let size = headlineMax;
      search: for (;;) {
        for (const lines of HEADLINE_LINES) {
          maxLines = lines;
          size = headlineMax;
          while (size > headlineMin && !fitsAt(size)) size -= 1;
          if (fitsAt(size)) break search;
        }
        if (gone.length === droppables.length) {
          // Last resort (very long copy in a narrow column): go under the voice's floor, never under 30 px.
          maxLines = HEADLINE_LINES[HEADLINE_LINES.length - 1];
          while (size > HEADLINE_FLOOR && !fitsAt(size)) size -= 1;
          break;
        }
        const [k, el] = droppables[gone.length];
        el!.style.display = "none";
        gone.push(k);
      }
      // Diagnose the binding constraint one step up (read by the art director's fixes).
      let limit: "none" | "width" | "height" = "none";
      if (size < headlineMax) {
        h.style.fontSize = `${size + 1}px`;
        limit = colFits() ? "width" : "height";
        h.style.fontSize = `${size}px`;
      }
      const ok = fitsAt(size);
      const lines = Math.round(rectH(h) / (size * ty.headline.lineHeight));
      setFit({ ok, lines });
      setDropped(gone);
      setHeadlineLimit(limit);
      setFontSize(size);
      setFitted(true);
    })();
    return () => {
      cancelled = true;
    };
    // ty/content are derived from data + theme only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, theme, headlineMax, headlineMin]);

  const accentGradient = `linear-gradient(100deg, ${c.accentLight} 0%, ${c.accent} 85%)`;
  const centered = geo.centered;

  return (
    <div
      data-ready={ready ? "true" : "false"}
      data-headline-size={fontSize}
      data-headline-limit={headlineLimit}
      data-dropped={[...dropped, ...rowDropped].join(",")}
      data-fit={fit.ok ? "ok" : "overflow"}
      data-headline-lines={fit.lines}
      data-chips-shown={chipCount}
      data-polarity={theme.polarity}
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
        background: baseBackground(theme, frameMirror ? mirrorBase(lighting) : lighting),
      }}
    >
      {/* ── Lighting (seeded, see lighting/engine.ts). The engine reasons in the LTR frame
           (photo at the start, text at the end); RTL mirrors the rendered light as ONE layer so
           it still falls through the gap between the photo and the text. Grain isn't mirrored. ── */}
      <div aria-hidden style={{ position: "absolute", inset: 0, transform: frameMirror ? "scaleX(-1)" : undefined }}>
        <LightingLayers theme={theme} lighting={lighting} scrim={data.scrim} />
      </div>

      {/* ── Style-specific decor: part of the BACKGROUND (measured by the light/contrast check). ── */}
      {theme.special && !textLeft && (
        <SpecialDecorLayer kind={theme.special.kind} intensity={theme.special.intensity} theme={theme} lighting={lighting}
          spec={data} colStart={geo.colStart} photoEnd={geo.photoEnd} hasPhoto={!!photo} onReady={setDecorReady}
          topLeft={!!(content.logos || data.brand?.logo || (avatarsAt === "lead" && content.avatars))} />
      )}

      {/* Grain kills gradient banding. It sits BEHIND the person and the text (fidelity rule:
          nothing is drawn on top of the person). */}
      <GrainLayer lighting={lighting} />

      {/* Content layer: the renderer hides it to measure the bare lighting behind the text. */}
      <div data-layer="content" style={{ position: "absolute", inset: 0 }}>
        {/* The person: backdrop (seat shadow + Studio light) behind, the untouched cutout on top. */}
        {photo && (
          <Person key={photo.src} src={photo.src} style={data.style} polarity={theme.polarity}
            box={{ insetInlineStart: photo.start, top: photo.top, width: photo.width, height: photo.height }}
            studioLight={photoOpts.studioLight} match={photoOpts.match} shadow={photoShadow}
            textSide={(dir === "rtl") !== geo.photoEnd ? -1 : 1}
            onLoadKey={(k, el) => { if (el) markLoaded(k); }} />
        )}

        {/* ── Top-left zone (free space above the profile photo) ── */}
        {!textLeft && <TopLeft data={data} theme={theme} ty={ty} logos={content.logos} rolePill={avatarsAt === "lead" && !!content.avatars} narrow={personTopLeft}
          maxWidth={personTopLeft ? TOP_LEFT_NARROW : geo.colStart - TOP_LEFT_X - TOP_LEFT_GAP} logoState={logoState} onLogo={setLogoState} onLogosFitted={setLogosFitted} />}

        {/* ── Text column ──────────────────────────────────────── */}
        <div ref={columnRef} data-column="" style={{
          position: "absolute", insetInlineStart: geo.colStart, insetInlineEnd: geo.colEndPad, top: COL_PAD_Y, bottom: COL_PAD_Y,
          display: "flex", flexDirection: "column", justifyContent: "center",
          ...(centered ? { alignItems: "center", textAlign: "center" as const } : null),
        }}>
          {/* Avatar proof leads the column (reference pattern); otherwise the role eyebrow does. */}
          {content.avatars && avatarsAt === "lead"
            ? <AvatarProof proof={content.avatars} theme={theme} ty={ty} lang={data.lang} centered={centered} />
            : theme.labelTag
              ? <LabelTag text={typeset(data.eyebrow, data.lang)} theme={theme} ty={ty} centered={centered} />
              : <Eyebrow text={typeset(data.eyebrow, data.lang)} theme={theme} ty={ty} centered={centered} />}

          {content.quote && <QuoteLine text={typeset(content.quote, data.lang)} theme={theme} ty={ty} />}

          <h1 ref={headlineRef} {...qa("headline", "text")} style={{
            margin: `${Math.round(16 * sp)}px 0 0`, fontSize, lineHeight: ty.headline.lineHeight,
            fontFamily: ty.headline.family, fontWeight: ty.headline.weight,
            letterSpacing: `${ty.headline.tracking}em`, textTransform: ty.headline.transform,
            // Never break inside a word: a broken Arabic word loses its joins.
            textWrap: "balance", overflowWrap: "normal", wordBreak: "normal", color: c.text,
          }}>
            {data.headline.map((tok, i) => (
              <span key={i} data-part={i}>
                {/* Parts are joined by a space, except before closing punctuation ("data" + ".") */}
                {i > 0 && !/^[.,;:!?…)\]»”’%]/.test(tok.t) && " "}
                {tok.accent ? (
                  <AccentMark theme={theme} size={fontSize}>
                    <span data-accent="" {...qa("accent", "text")} style={accentStyle(ty, accentGradient)}>{typeset(tok.t, data.lang)}</span>
                  </AccentMark>
                ) : kernPunct(typeset(tok.t, data.lang), theme.fonts.punctKern)}
              </span>
            ))}
          </h1>

          {data.subline && (
            <p data-drop="subline" {...qa("subline", "text")} style={{
              margin: `${Math.round(14 * sp)}px 0 0`, fontSize: ty.subline.size, lineHeight: ty.subline.lineHeight, fontWeight: 400,
              color: c.textMuted, letterSpacing: ty.script === "arabic" ? 0 : "-0.005em", maxWidth: 720,
            }}>{typeset(data.subline, data.lang)}</p>
          )}

          <div ref={rowRef} style={{
            display: "flex", alignItems: "center", gap: 14, marginTop: Math.round(26 * sp),
            ...(centered ? { justifyContent: "center", alignSelf: "stretch" } : null),
          }}>
            {chipsMax.length > 0 && (
              <div style={theme.chipsBar
                ? { display: "flex", alignItems: "center", height: 52, padding: "0 6px", borderRadius: 999, ...glassStyle(theme), flexWrap: "nowrap" }
                : { display: "flex", gap: 10, flexWrap: "nowrap" }}>
                {chipsMax.map((chip, i) => (
                  <Chip key={i} label={typeset(chip, data.lang)} theme={theme} ty={ty} hidden={i >= chipCount} bar={theme.chipsBar} first={i === 0} />
                ))}
              </div>
            )}
            {/* Chips → proof → CTA read left to right in one sequence (no spacer: a dropped chip never
                leaves a hole). Proof + CTA are one group with equal 12 px gaps. */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, flex: "none" }}>
              {content.avatars && avatarsAt === "row" && <span data-row-drop="avatars" style={{ display: "contents" }}><AvatarProof proof={content.avatars} theme={theme} ty={ty} lang={data.lang} compact /></span>}
              {content.stats && <span data-row-drop="stats" style={{ display: "contents" }}><StatsBar items={content.stats} theme={theme} ty={ty} /></span>}
              {content.cta && <Cta label={typeset(content.cta, data.lang)} theme={theme} ty={ty} rtl={rtl} />}
            </div>
          </div>
        </div>
      </div>


      {debug && <SafeZoneOverlay dir={dir} />}
    </div>
  );
}

/** Back-compat name (the first style's template). */
export const BannerMidnightGlow = BannerTemplate;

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
    // margins give the borrowed space back, leaving `gapEnd` (Latin italic keeps its historic +0.04em).
    paddingBlock: a.padBlock ? `${a.padBlock}em` : undefined,
    paddingInlineStart: `${a.padStart}em`, marginInlineStart: `-${a.padStart}em`,
    paddingInlineEnd: `${a.padEnd}em`,
    marginInlineEnd: `${Math.round(((a.gapEnd ?? 0) - a.padEnd) * 1000) / 1000}em`,
    WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone",
  };
}

/** Glass surface (pills, stats bar), polarity-aware highlight. */
function glassStyle(theme: Theme): CSSProperties {
  const g = theme.glass;
  return {
    background: g.fill, border: `1px solid ${g.border}`,
    backdropFilter: `blur(${g.blur}px)`, WebkitBackdropFilter: `blur(${g.blur}px)`,
    boxShadow: theme.polarity === "light"
      ? "inset 0 1px 0 rgba(255,255,255,0.9), 0 6px 18px -10px rgba(20,40,90,0.25)"
      : "inset 0 1px 0 rgba(255,255,255,0.08)",
  };
}

/** Pulls a trailing "." / "," closer for faces whose punctuation reads as detached (theme.fonts.punctKern). */
function kernPunct(text: string, kern?: number): ReactNode {
  if (!kern) return text;
  const m = /^([\s\S]*[^\s.,])([.,])$/.exec(text);
  return m ? <>{m[1]}<span style={{ marginInlineStart: `${kern}em` }}>{m[2]}</span></> : text;
}

function Eyebrow({ text, theme, ty, centered }: { text: string; theme: Theme; ty: ScriptTypography; centered?: boolean }) {
  // Long roles tighten instead of wrapping onto a second line.
  const long = text.length > 34;
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 12, fontSize: long ? ty.label.size - 2 : ty.label.size, fontWeight: 600,
      letterSpacing: `${long ? Math.min(ty.label.tracking, 0.06) : ty.label.tracking}em`, textTransform: ty.label.transform, color: theme.colors.textSubtle,
      ...(centered ? { justifyContent: "center" } : null),
    }}>
      <span style={{ width: 26, height: 2, borderRadius: 2, background: theme.colors.accent, opacity: 0.9 }} />
      <span {...qa("eyebrow", "text")}>{text}</span>
    </div>
  );
}

/** Eyebrow / role as a solid accent tag (signature of label-tag styles, e.g. Gold Prestige). */
function LabelTag({ text, theme, ty, centered, role }: { text: string; theme: Theme; ty: ScriptTypography; centered?: boolean; role?: boolean }) {
  const c = theme.colors;
  return (
    <span {...qa(role ? "role" : "eyebrow", role ? "box" : "text")} style={{
      display: "inline-flex", alignItems: "center", alignSelf: centered ? "center" : "flex-start", height: 40, padding: "0 16px",
      borderRadius: 8, background: `linear-gradient(180deg, ${c.accentLight} -60%, ${c.accent} 70%)`, color: c.onAccent,
      fontSize: ty.label.size - 1, fontWeight: 700, letterSpacing: ty.label.tracking ? "0.12em" : 0, textTransform: ty.label.transform,
      whiteSpace: "nowrap", boxShadow: theme.polarity === "dark" ? `0 8px 24px -10px ${c.accent}` : undefined,
    }}>{text}</span>
  );
}

/** Signature mark around the accent word: glass highlight pill or a drawn underline swoosh. */
function AccentMark({ theme, size, children }: { theme: Theme; size: number; children: ReactNode }) {
  if (theme.accentMark === "pill") {
    const g = theme.glass;
    return (
      <span style={{
        background: g.fill, border: `1px solid ${g.border}`, borderRadius: "0.24em", padding: "0 0.14em 0.04em",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35), 0 10px 30px -14px rgba(0,0,0,0.5)",
        WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone",
      }}>{children}</span>
    );
  }
  if (theme.accentMark === "underline") {
    const w = Math.max(3, Math.round(size * 0.055));
    return (
      // Inline (not inline-block): an inline-block's box makes its line taller than size × line-height,
      // which the 2-line fit test reads as overflow (the headline then shrank to one 34 px line).
      <span style={{ position: "relative", display: "inline", whiteSpace: "nowrap" }}>
        {children}
        <svg aria-hidden viewBox="0 0 100 12" preserveAspectRatio="none" style={{
          position: "absolute", insetInlineStart: "2%", width: "96%", bottom: "-0.06em", height: "0.2em", overflow: "visible",
        }}>
          <path d="M1 9 C 22 3, 58 1, 99 5" fill="none" stroke={theme.colors.accent} strokeWidth={w} strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={0.9} />
        </svg>
      </span>
    );
  }
  return <>{children}</>;
}

/** One line in the user's voice, opened by a large accent quote mark. */
function QuoteLine({ text, theme, ty }: { text: string; theme: Theme; ty: ScriptTypography }) {
  const latin = ty.script === "latin";
  return (
    <div data-drop="quote" style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 12, color: theme.colors.textMuted }}>
      <span aria-hidden style={{ fontFamily: theme.fonts.serif, fontSize: 30, lineHeight: 0, color: theme.colors.accent, transform: "translateY(10px)" }}>“</span>
      <span {...qa("quote", "text")} style={{
        fontFamily: latin ? theme.fonts.serif : ty.body.family, fontStyle: latin ? "italic" : "normal",
        fontSize: latin ? 21 : 17, lineHeight: 1.25, letterSpacing: latin ? "-0.005em" : 0,
      }}>{text}</span>
    </div>
  );
}

function Chip({ label, theme, ty, hidden, bar, first }: { label: string; theme: Theme; ty: ScriptTypography; hidden?: boolean; bar?: boolean; first?: boolean }) {
  const c = theme.colors;
  // In a chips bar: items separated by hairlines inside ONE glass pill.
  const look: CSSProperties = bar
    ? { background: "transparent", border: "none", borderRadius: 0, borderInlineStart: first ? "none" : `1px solid ${theme.glass.border}`, height: 26 }
    : theme.chip === "outline"
    ? { background: "transparent", border: `1px solid ${theme.glass.border}` }
    : theme.chip === "soft"
      ? { background: `${c.accent}1f`, border: `1px solid ${c.accent}33` }
      : glassStyle(theme);
  const style: CSSProperties = {
    display: hidden ? "none" : "inline-flex", alignItems: "center", gap: 10, height: 46, padding: bar ? "0 16px" : "0 19px",
    borderRadius: 999, ...look,
    fontSize: 22, fontWeight: 500, color: c.text,
    letterSpacing: ty.script === "arabic" ? 0 : "-0.005em", whiteSpace: "nowrap",
  };
  return (
    <span data-chip="" {...(hidden ? {} : qa("chip", "box"))} style={style}>
      <span style={{
        width: 7, height: 7, borderRadius: 999, background: c.accent,
        boxShadow: theme.polarity === "dark" ? `0 0 10px ${c.accent}` : undefined,
      }} />
      <bdi dir={isolateDir(label)}>{label}</bdi>
    </span>
  );
}

/** Bright, accent-free discs: readable on every base (dark initials), ringed in the base colour. */
const AVATAR_FILLS = [
  ["#f1f3f8", "#c9d0de"], ["#f5ece2", "#d9c6b2"], ["#e6f0ee", "#bcd3ce"],
  ["#efe6f1", "#d2bfd6"], ["#e9edf5", "#c3cbdb"],
];

/** Company logo (brand lock), then the client-logos row or the role pill. */
function TopLeft({ data, theme, ty, logos, rolePill, narrow, maxWidth, logoState, onLogo, onLogosFitted }: {
  data: BannerSpec; theme: Theme; ty: ScriptTypography; logos?: string[]; rolePill: boolean;
  /** The person's head shares the zone (Classic + photo): at most 2 logos, ≤ 270 px. */
  narrow?: boolean;
  /** Room before the text column (or the head): the row never runs into the eyebrow/headline. */
  maxWidth: number;
  logoState: "loading" | "ok" | "error"; onLogo: (s: "ok" | "error") => void;
  onLogosFitted: (fitted: boolean) => void;
}) {
  const logo = data.brand?.logo;
  const items = logos ? (narrow ? logos.slice(0, data.brand?.logo ? 1 : 2) : logos).slice(0, 4) : undefined;
  const boxRef = useRef<HTMLDivElement>(null);
  // Client-logo images report when they've decoded (or failed): only then are widths final.
  // Keyed by URL (not index), so a cached image that settles during the first render is never forgotten.
  const [settled, setSettled] = useState<ReadonlySet<string>>(() => new Set());
  const onImg = (src: string) => setSettled((s) => (s.has(src) ? s : new Set(s).add(src)));
  const imgsDone = (items ?? []).filter(isLogoImage).every((src) => settled.has(src));
  const itemsKey = items?.join("\u0001") ?? "";
  const [shown, setShown] = useState(items?.length ?? 0);
  // Fit: drop trailing logos (never the first) until the row fits `maxWidth`, like the chips row.
  useLayoutEffect(() => {
    if (!items) { onLogosFitted(true); return; }
    if (!imgsDone) { onLogosFitted(false); return; }
    let cancelled = false;
    onLogosFitted(false);
    (async () => {
      await document.fonts.ready;
      const box = boxRef.current;
      if (cancelled || !box) return;
      const els = Array.from(box.querySelectorAll<HTMLElement>("[data-logo-item]"));
      els.forEach((el) => (el.style.display = ""));
      // Unscaled layout widths (offsetWidth ignores CSS transforms: correct in scaled previews too).
      const over = () => box.scrollWidth > maxWidth + 1;
      let k = els.length;
      while (k > 1 && over()) els[--k].style.display = "none";
      setShown(k);
      onLogosFitted(true);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, imgsDone, maxWidth, narrow, !!logo, logoState]);
  const rest = items ? <LogoRow items={items} shown={shown} theme={theme} narrow={narrow} onImg={onImg} maxItem={maxWidth} />
    : rolePill ? <RolePill data={data} theme={theme} ty={ty} /> : null;
  // data-logos-shown: the Studio tells the user when trailing logos were hidden (they didn't fit).
  const shownAttr = items ? { "data-logos-shown": shown, "data-logos-total": items.length } : {};
  if (!logo) return rest && <div ref={boxRef} {...shownAttr} style={{ ...TOP_LEFT_BOX, maxWidth: items ? maxWidth : undefined }}>{rest}</div>;
  return (
    <div ref={boxRef} {...shownAttr} style={{ ...TOP_LEFT_BOX, gap: 20 }}>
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

/** Classic + photo: the head starts at x ≈ 500 at the logo row's height. */
const TOP_LEFT_NARROW = 270;
/** Air between the top-left row and the text column. */
const TOP_LEFT_GAP = 28;
const TOP_LEFT_BOX: CSSProperties = { position: "absolute", insetInlineStart: TOP_LEFT_X, top: 46, display: "flex", alignItems: "center" };

/** Client logos as one-colour silhouettes at ~65 % (white on dark styles, ink on light ones). */
function LogoRow({ items, shown, theme, narrow, onImg, maxItem }: {
  items: string[]; shown: number; theme: Theme; narrow?: boolean; onImg: (src: string) => void;
  /** A single name longer than the room is cut with an ellipsis (it never runs into the text). */
  maxItem: number;
}) {
  const light = theme.polarity === "light";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
      {items.map((l, i) => isLogoImage(l) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={l} alt="" data-logo-item {...qa("logo", "box")}
          // complete is also true for an image that settled before hydration (onLoad never fires then).
          ref={(el) => { if (el?.complete) onImg(l); }} onLoad={() => onImg(l)} onError={() => onImg(l)}
          style={{ display: i >= shown ? "none" : "block",
          height: 32, width: "auto", maxWidth: narrow ? 110 : 140, objectFit: "contain", flexShrink: 0,
          filter: light ? "brightness(0)" : "brightness(0) invert(1)", opacity: light ? 0.62 : 0.7,
        }} />
      ) : (
        <bdi key={i} dir={isolateDir(l)} data-logo-item {...qa("logo", "text")} style={{
          display: i >= shown ? "none" : "block", flexShrink: 0, maxWidth: maxItem, overflow: "hidden", textOverflow: "ellipsis",
          fontSize: narrow ? 22 : 24, fontWeight: 700, letterSpacing: isolateDir(l) === "rtl" ? 0 : "-0.035em", color: theme.colors.text, opacity: light ? 0.66 : 0.72, whiteSpace: "nowrap",
        }}>{l}</bdi>
      ))}
    </div>
  );
}

/** The role as a glass pill (when the avatar proof took the eyebrow's place above the headline). */
function RolePill({ data, theme, ty }: { data: BannerSpec; theme: Theme; ty: ScriptTypography }) {
  const c = theme.colors;
  if (theme.labelTag) return <LabelTag text={typeset(data.eyebrow, data.lang)} theme={theme} ty={ty} role />;
  return (
    <span {...qa("role", "box")} style={{
      display: "inline-flex", alignItems: "center", gap: 10, height: 42, padding: "0 18px",
      borderRadius: 999, ...glassStyle(theme),
      fontSize: ty.label.size - 1, fontWeight: 600, letterSpacing: ty.label.tracking ? "0.12em" : 0,
      textTransform: ty.label.transform, color: c.textMuted,
    }}>
      <span style={{ width: 7, height: 7, borderRadius: 999, background: c.accent, boxShadow: theme.polarity === "dark" ? `0 0 8px ${c.accent}` : undefined }} />
      {typeset(data.eyebrow, data.lang)}
    </span>
  );
}

function AvatarProof({ proof, theme, ty, lang, centered, compact }: {
  proof: AvatarsContent; theme: Theme; ty: ScriptTypography; lang: Lang; centered?: boolean; compact?: boolean;
}) {
  const c = theme.colors;
  const initials = proof.initials?.length ? proof.initials : ["AL", "MR", "JS", "KD"];
  const n = compact ? 3 : 4;
  return (
    <div {...qa("proof", "box")} style={{
      display: "inline-flex", alignSelf: compact ? undefined : centered ? "center" : "flex-start", alignItems: "center", gap: compact ? 9 : 12,
      flex: "none", whiteSpace: "nowrap",
    }}>
      <div style={{ display: "flex" }}>
        {initials.slice(0, n).map((ini, i) => (
          <span key={ini + i} style={{
            width: compact ? 34 : 38, height: compact ? 34 : 38, borderRadius: 999, marginInlineStart: i ? -10 : 0,
            border: `2px solid ${theme.polarity === "light" ? "#ffffff" : c.baseTo}`, position: "relative", zIndex: 10 - i,
            background: `linear-gradient(140deg, ${AVATAR_FILLS[i % 5][0]}, ${AVATAR_FILLS[i % 5][1]})`,
            display: "grid", placeItems: "center", fontSize: compact ? 12 : 13, fontWeight: 700,
            color: "#1d2433", letterSpacing: isolateDir(ini) === "rtl" ? 0 : "0.02em",
          }}>{ini}</span>
        ))}
      </div>
      <span style={{
        fontSize: compact ? ty.label.size - 1 : ty.label.size, fontWeight: 600, letterSpacing: ty.label.tracking ? (compact ? "0.06em" : "0.12em") : 0,
        textTransform: ty.label.transform, color: c.textMuted, lineHeight: 1.15, whiteSpace: compact ? "normal" : "nowrap", maxWidth: compact ? 150 : undefined,
      }}>
        {/* "+50" must stay "+50" inside RTL text (otherwise the bidi algorithm shows "50+"). */}
        <bdi dir="ltr" style={{ color: c.accentLight, fontWeight: 700 }}>+{proof.count}</bdi> {typeset(proof.label, lang)}
      </span>
    </div>
  );
}

/** Stats grouped in one glass container (reference: "+1,4M CA/ans · +5j · +1"). */
function StatsBar({ items, theme, ty }: { items: StatItem[]; theme: Theme; ty: ScriptTypography }) {
  const c = theme.colors;
  return (
    <div {...qa("stats", "box")} style={{
      display: "flex", alignItems: "center", gap: 22, height: 52, padding: "0 22px",
      borderRadius: 999, ...glassStyle(theme), whiteSpace: "nowrap", flex: "none",
    }}>
      {items.slice(0, 3).map((s, i) => (
        <span key={i} style={{ display: "inline-flex", alignItems: "baseline", gap: 7 }}>
          <bdi dir={isolateDir(s.value)} style={{
            fontSize: 26, fontWeight: 650, letterSpacing: isolateDir(s.value) === "rtl" ? 0 : "-0.03em", color: c.text,
          }}>{s.value}</bdi>
          <bdi dir={isolateDir(s.label)} style={{ fontSize: 19, color: c.textMuted }}>{s.label}</bdi>
        </span>
      ))}
    </div>
  );
}

function Cta({ label, theme, ty, rtl }: { label: string; theme: Theme; ty: ScriptTypography; rtl: boolean }) {
  const c = theme.colors;
  const light = theme.polarity === "light";
  return (
    <span {...qa("cta", "box")} style={{
      display: "inline-flex", alignItems: "center", gap: 12, height: 52, paddingInlineStart: 24, paddingInlineEnd: 8, flex: "none",
      borderRadius: 999, background: light ? c.accent : `linear-gradient(180deg, ${c.accentLight} -40%, ${c.accent} 60%)`,
      color: c.onAccent, fontSize: 22, fontWeight: 600,
      letterSpacing: ty.script === "arabic" ? 0 : "-0.01em", whiteSpace: "nowrap",
      boxShadow: light
        ? `0 8px 22px -8px ${c.accent}99`
        : `0 0 0 1px ${c.accentLight}55 inset, 0 8px 28px -6px ${c.accent}aa`,
    }}>
      {label}
      <span style={{
        width: 36, height: 36, borderRadius: 999, background: c.onAccent, color: light ? c.accent : c.accentLight,
        display: "grid", placeItems: "center", fontSize: 14,
      }}><Arrow flip={rtl} /></span>
    </span>
  );
}

/** Drawn, not typed: no design font has an arrow glyph (it fell back to a system font). */
function Arrow({ flip }: { flip: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 14 14" aria-hidden style={{ transform: flip ? "scaleX(-1)" : undefined }}>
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
