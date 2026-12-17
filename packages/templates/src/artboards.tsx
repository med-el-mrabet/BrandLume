"use client";

/**
 * The rest of the profile kit, drawn from the SAME brand state as the banner (style preset,
 * palette, fonts, seeded light): profile photo, Featured cards, posts. Each artboard is a fixed
 * pixel canvas (exported by Playwright like the banner) with auto-fitting text, the two-font
 * headline rule (one italic-serif accent word) and the style's lighting.
 *
 * Accent markup in free text: wrap ONE word in *stars* ("Map your *data* stack").
 */
import { inkRgba } from "./lighting/Background";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Theme } from "./themes/types";
import type { BannerSpec } from "./spec";
import { resolveTheme } from "./Banner";
import { lightColors } from "./lighting/Background";
import { adjustLighting, resolveLighting, type Lighting } from "./lighting/engine";
import { grainDataUri } from "./effects";
import { scriptTypography, typeset } from "./typography";

/* ── Canvas sizes (CSS px; exported at 1× = these exact sizes after downscaling) ── */
export const ARTBOARDS = {
  profile: { w: 800, h: 800 },
  featured: { w: 1200, h: 627 },
  post: { w: 1080, h: 1350 },
  signature: { w: 600, h: 160 },
  callBg: { w: 1920, h: 1080 },
} as const;

export type ProfileArt = {
  background: "gradient" | "solid" | "blur";
  zoom: number;
  x: number;
  y: number;
  ring: boolean;
};
export type FeaturedKind = "call" | "service" | "testimonial";
export type FeaturedContent = { kind: FeaturedKind; kicker: string; title: string; body: string; cta: string };
export type PostKind = "quote" | "tip";
export type PostContent = { kind: PostKind; kicker: string; text: string; footer: string };

/** Shared look: theme (preset + brand palette + fonts) and the banner's seeded light. */
export function useBrandLook(spec: BannerSpec): { theme: Theme; lighting: Lighting } {
  const theme = useMemo(() => resolveTheme(spec), [spec]);
  const lighting = useMemo(
    () => adjustLighting(resolveLighting(theme.lighting, spec.lightSeed, { columnLeft: 800 }), theme.lighting, spec.light, { columnLeft: 800 }).lighting,
    [theme, spec.lightSeed, spec.light],
  );
  return { theme, lighting };
}

/** "*word*" → the accent part. At most one accent (extra stars are shown as plain text). */
export function parseAccent(text: string): { t: string; accent: boolean }[] {
  const out: { t: string; accent: boolean }[] = [];
  let used = false;
  for (const part of text.split(/(\*[^*\n]+\*)/)) {
    if (!part) continue;
    if (/^\*[^*]+\*$/.test(part) && !used) {
      out.push({ t: part.slice(1, -1), accent: true });
      used = true;
    } else out.push({ t: part.replace(/\*/g, ""), accent: false });
  }
  return out;
}
export const stripAccent = (text: string) => text.replace(/\*/g, "");

/* ── Lighting for any canvas size ───────────────────────────────── */

/**
 * A resized version of the banner light: deep base gradient, floor + sky glows, one diagonal
 * beam (angle from the seeded hero streak), ambient field, vignette, dot grid and grain (always
 * on: grain is what prevents banding in exports). `beamX` keeps the beam away from text.
 */
export function ArtLight({ theme, lighting: l, w, h, beamX = 0.72, glowAt = [0.2, 1.05], dim = 0 }: {
  theme: Theme; lighting: Lighting; w: number; h: number; beamX?: number; glowAt?: [number, number]; dim?: number;
}) {
  const k = lightColors(theme, l);
  const hero = l.streaks.find((s) => s.hero) ?? l.streaks[0];
  const s = Math.max(w, h) / 1584;
  const angle = hero?.angle ?? -26;
  const intensity = hero?.intensity ?? 0.6;
  // Light styles: light is WHITE sheen in normal blend (screen on a pale base does nothing), the
  // vignette and dot grid are tinted ink, never black.
  const lightStyle = theme.polarity === "light";
  const blend: CSSProperties["mixBlendMode"] = lightStyle ? "normal" : "screen";
  const beam = (width: number, blur: number, color: string, opacity: number, dx = 0): CSSProperties => ({
    position: "absolute", left: `${beamX * 100 + dx}%`, top: "50%", width: width * s, height: Math.max(w, h) * 1.6,
    transform: `translate(-50%, -50%) rotate(${angle}deg)`,
    background: `linear-gradient(90deg, transparent 0%, ${color}55 30%, ${color} 50%, ${color}55 70%, transparent 100%)`,
    maskImage: "linear-gradient(180deg, transparent 18%, rgba(0,0,0,.4) 40%, black 64%)",
    filter: `blur(${blur * s}px)`, opacity: lightStyle ? opacity * 0.6 : opacity, mixBlendMode: blend,
  });
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, overflow: "hidden", background: `linear-gradient(${l.base.angle}deg, ${k.baseFrom} 0%, ${k.baseTo} 100%)` }}>
      <div style={{
        position: "absolute", left: `${glowAt[0] * 100}%`, top: `${glowAt[1] * 100}%`, width: w * 1.1, height: h * 0.9,
        transform: "translate(-50%, -50%)", borderRadius: "50%", filter: `blur(${40 * s}px)`, opacity: l.glows[0]?.intensity ?? 0.8,
        background: `radial-gradient(closest-side, ${k.glow} 0%, ${k.glow}66 45%, transparent 100%)`,
      }} />
      <div style={{
        position: "absolute", left: "96%", top: "-8%", width: w * 0.8, height: h * 0.7,
        transform: "translate(-50%, -50%)", borderRadius: "50%", filter: `blur(${40 * s}px)`, opacity: l.glows[1]?.intensity ?? 0.6,
        background: `radial-gradient(closest-side, ${k.glow2} 0%, transparent 100%)`,
      }} />
      <div style={{
        ...beam(l.band.width * 1.4, 56, k.glow, l.band.intensity * 0.8, -3),
        background: `linear-gradient(90deg, transparent 0%, ${k.glow} 38%, ${k.accentLight} 50%, ${k.glow} 62%, transparent 100%)`,
      }} />
      <div style={beam((hero?.width ?? 110) * 4, 70, k.glow, intensity * 0.7)} />
      <div style={beam((hero?.width ?? 110) * 1.2, 34, k.accent, intensity * 0.8)} />
      {!lightStyle && <div style={beam(14, 6, k.accentLight, intensity * 0.7, 0.3)} />}
      <div style={beam(lightStyle ? 40 : 3, lightStyle ? 12 : 1, "#ffffff", intensity * 0.8, 0.3)} />
      <div style={{
        position: "absolute", inset: 0, opacity: l.grid,
        backgroundImage: `radial-gradient(${lightStyle ? inkRgba(theme.colors.text, 0.5) : "rgba(255,255,255,.9)"} 1px, transparent 1.4px)`, backgroundSize: `${22 * Math.max(1, s)}px ${22 * Math.max(1, s)}px`,
        maskImage: "radial-gradient(ellipse at 40% 50%, black 0%, transparent 70%)",
      }} />
      {dim > 0 && <div style={{ position: "absolute", inset: 0, background: `${k.baseFrom}`, opacity: dim }} />}
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(130% 130% at 45% 45%, transparent 45%, ${lightStyle ? inkRgba(theme.colors.text, l.vignette) : `rgba(0,0,0,${l.vignette})`} 100%)` }} />
      <Grain lighting={l} />
    </div>
  );
}

function Grain({ lighting: l }: { lighting: Lighting }) {
  return (
    <div style={{
      position: "absolute", inset: 0, pointerEvents: "none", backgroundImage: `url("${grainDataUri(l.seed)}")`,
      backgroundSize: "180px 180px", opacity: Math.max(l.grain, 0.02), mixBlendMode: "overlay",
    }} />
  );
}

/* ── Auto-fit text ──────────────────────────────────────────────── */

/** Shrinks `ref`'s font size from max until it fits `maxHeight` (px). Returns [size, fitted]. */
function useFit(ref: React.RefObject<HTMLElement | null>, max: number, min: number, maxHeight: number, deps: unknown[]): [number, boolean] {
  const [size, setSize] = useState(max);
  const [fitted, setFitted] = useState(false);
  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      const el = ref.current;
      if (!el || cancelled) return;
      let s = max;
      el.style.fontSize = `${s}px`;
      while (s > min && el.scrollHeight > maxHeight + 1) el.style.fontSize = `${--s}px`;
      setSize(s);
      setFitted(true);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [max, min, maxHeight, ...deps]);
  return [size, fitted];
}

function AccentText({ text, theme, lang }: { text: string; theme: Theme; lang: BannerSpec["lang"] }) {
  const c = theme.colors;
  const ty = scriptTypography(theme, lang);
  return (
    <>
      {parseAccent(text).map((p, i) => p.accent ? (
        <span key={i} data-accent="" style={{
          fontFamily: ty.accent.family, fontStyle: ty.accent.style, fontWeight: ty.accent.weight, fontSize: `${ty.accent.scale}em`,
          letterSpacing: `${ty.accent.tracking}em`, paddingInlineEnd: "0.06em", marginInlineEnd: "-0.02em",
          backgroundImage: `linear-gradient(100deg, ${c.accentLight} 0%, ${c.accent} 85%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        }}>{typeset(p.t, lang)}</span>
      ) : <span key={i}>{typeset(p.t, lang)}</span>)}
    </>
  );
}

const pill = (theme: Theme, extra?: CSSProperties): CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 10, borderRadius: 999, background: theme.glass.fill,
  border: `1px solid ${theme.glass.border}`, backdropFilter: `blur(${theme.glass.blur}px)`, color: theme.colors.text, ...extra,
});

function Dot({ theme, size = 7 }: { theme: Theme; size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: 999, background: theme.colors.accent, boxShadow: `0 0 10px ${theme.colors.accent}`, flex: "none" }} />;
}

function Arrow({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden>
      <path d="M2 7h9.5M7.5 3l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Star({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill={color} />
    </svg>
  );
}

function photoSrc(spec: BannerSpec): { relit?: string; cutout?: string; aligned?: string; canvas?: { eyesY: number; headTopY: number; width: number; height: number } } {
  const p = spec.photo;
  if (!p) return {};
  if (typeof p === "string") return { relit: p, canvas: { eyesY: 0.38, headTopY: 0.12, width: 1024, height: 1280 } };
  const noRim = spec.photoLight?.rim === false ? p.files.relit_norim : undefined;
  return { relit: noRim ?? p.files.relit, cutout: p.files.cutout, aligned: p.files.aligned, canvas: p.canvas };
}

/** Renderer readiness: fonts fitted + every image decoded. */
/** Counts DISTINCT decoded image URLs (callback refs run on every render: must be idempotent). */
function useImagesReady(count: number) {
  const [srcs, setSrcs] = useState<ReadonlySet<string>>(() => new Set());
  const mark = (src: string | null) => { if (src) setSrcs((s) => (s.has(src) ? s : new Set(s).add(src))); };
  return {
    ready: srcs.size >= count,
    onLoad: (e: { currentTarget: HTMLImageElement }) => mark(e.currentTarget.getAttribute("src")),
    ref: (el: HTMLImageElement | null) => { if (el?.complete) mark(el.getAttribute("src")); },
  };
}

/* ── Profile photo (800×800, LinkedIn crops a circle) ───────────── */

/** Ideal placement inside the square: eyes at 44 %, head top at 16 % (CLAUDE.md photo rules). */
export const PROFILE_EYES = 0.44;
export const PROFILE_HEAD_TOP = 0.16;
/** LinkedIn's "#OpenToWork"/"#Hiring" frame covers the bottom of the circle below this y (fraction). */
export const PROFILE_FRAME_Y = 0.74;

export function profileFaceBox(art: ProfileArt, canvas = { eyesY: 0.38, headTopY: 0.12 }) {
  const S = ARTBOARDS.profile.w;
  const h = ((PROFILE_EYES - PROFILE_HEAD_TOP) * S) / (canvas.eyesY - canvas.headTopY) * art.zoom;
  const eyesY = PROFILE_EYES * S + (art.y / 100) * S;
  const headTop = eyesY - (canvas.eyesY - canvas.headTopY) * h;
  // Chin ≈ eyes + 0.9 × (eyes − head top) for an aligned cutout.
  const chin = eyesY + 0.9 * (eyesY - headTop);
  return { height: h, eyesY, headTop, chin };
}

export function ProfilePhotoArt({ spec, art, name, debugFrame }: { spec: BannerSpec; art: ProfileArt; name?: string; debugFrame?: boolean }) {
  const { theme, lighting } = useBrandLook(spec);
  const { w: S } = ARTBOARDS.profile;
  const c = theme.colors;
  const k = lightColors(theme, lighting);
  const ph = photoSrc(spec);
  const imgs = (ph.relit ? 1 : 0) + (art.background === "blur" && ph.aligned ? 1 : 0);
  const img = useImagesReady(imgs);
  const canvas = ph.canvas ?? { eyesY: 0.38, headTopY: 0.12, width: 1024, height: 1280 };
  const face = profileFaceBox(art, canvas);
  const height = face.height;
  const width = height * (canvas.width / canvas.height);
  const top = face.eyesY - canvas.eyesY * height;
  const left = S / 2 + (art.x / 100) * S - 0.5 * width;
  const initials = (name ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "•";
  const [fontsReady, setFontsReady] = useState(false);
  useLayoutEffect(() => { document.fonts.ready.then(() => setFontsReady(true)); }, []);

  return (
    <div data-ready={img.ready && fontsReady ? "true" : "false"} data-artboard="profile" style={{ position: "relative", width: S, height: S, overflow: "hidden", isolation: "isolate", background: c.baseFrom }}>
      {art.background === "gradient" && (
        <>
          {/* Full-square base first: the style colour must reach the corners of LinkedIn's circle, not sit in a disc. */}
          <div aria-hidden style={{ position: "absolute", inset: 0, background: `radial-gradient(125% 125% at 50% 40%, ${k.baseTo} 0%, ${k.baseFrom} 100%)` }} />
          <ArtLight theme={theme} lighting={lighting} w={S} h={S} beamX={0.86} glowAt={[0.5, 1.02]} />
          <div aria-hidden style={{ position: "absolute", inset: 0, background: `radial-gradient(100% 90% at 50% 45%, ${k.glow}55 0%, ${k.glow}22 55%, transparent 85%)` }} />
        </>
      )}
      {art.background === "solid" && (
        <div aria-hidden style={{ position: "absolute", inset: 0, background: `radial-gradient(90% 90% at 50% 38%, ${k.baseTo} 0%, ${k.baseFrom} 100%)` }}>
          <Grain lighting={lighting} />
        </div>
      )}
      {art.background === "blur" && (
        <div aria-hidden style={{ position: "absolute", inset: 0, background: k.baseTo }}>
          {ph.aligned && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ph.aligned} alt="" ref={img.ref} onLoad={img.onLoad} onError={img.onLoad}
              style={{ position: "absolute", left, top, width, height, filter: "blur(36px) saturate(0.85) brightness(0.7)", transform: "scale(1.25)" }} />
          )}
          <div style={{ position: "absolute", inset: 0, background: `radial-gradient(80% 80% at 50% 40%, transparent 0%, ${k.baseFrom}aa 100%)` }} />
          <Grain lighting={lighting} />
        </div>
      )}
      {ph.relit ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ph.relit} alt="" data-photo="" ref={img.ref} onLoad={img.onLoad} onError={img.onLoad}
          style={{
            position: "absolute", left, top, width, height, filter: `drop-shadow(0 24px 48px rgba(0,0,0,${theme.polarity === "light" ? 0.18 : 0.45}))`,
            // The cutout canvas can end inside the square: fade its sides and bottom so no hard edge shows.
            maskImage: "linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%), linear-gradient(180deg, #000 80%, transparent 100%)",
            maskComposite: "intersect", WebkitMaskComposite: "source-in",
          }} />
      ) : (
        <div style={{
          position: "absolute", inset: 0, display: "grid", placeItems: "center", fontFamily: theme.fonts.serif, fontStyle: "italic",
          fontSize: 300, color: c.accentLight, letterSpacing: "-0.02em",
        }}>{initials}</div>
      )}
      {art.ring && (
        <div aria-hidden style={{
          position: "absolute", inset: 10, borderRadius: "50%", border: `12px solid ${c.accent}`,
          boxShadow: `0 0 40px ${c.accent}66, inset 0 0 24px ${c.accent}44`,
        }} />
      )}
      {debugFrame && (
        <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: PROFILE_FRAME_Y * S, bottom: 0, background: "rgba(255,170,60,.18)", borderTop: "3px dashed rgba(255,170,60,.9)" }} />
      )}
    </div>
  );
}

/* ── Featured cards (1200×627) ──────────────────────────────────── */

export function FeaturedCardArt({ spec, card, person }: { spec: BannerSpec; card: FeaturedContent; person: { name: string; role: string } }) {
  const { theme, lighting } = useBrandLook(spec);
  const { w: W, h: H } = ARTBOARDS.featured;
  const c = theme.colors;
  const ty = scriptTypography(theme, spec.lang);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const PAD = 72;
  const titleMaxH = card.kind === "testimonial" ? 260 : 220;
  const [size, fitted] = useFit(titleRef, card.kind === "testimonial" ? 50 : 66, 30, titleMaxH, [card.title, card.kind, theme.fonts.sans, theme.fonts.serif]);

  return (
    <div data-ready={fitted ? "true" : "false"} data-artboard="featured" dir={spec.lang === "ar" ? "rtl" : "ltr"} lang={spec.lang}
      style={{ position: "relative", width: W, height: H, overflow: "hidden", isolation: "isolate", fontFamily: ty.body.family, color: c.text }}>
      <ArtLight theme={theme} lighting={lighting} w={W} h={H} beamX={0.8} glowAt={[0.88, 1.1]} />
      <div style={{ position: "absolute", inset: PAD, display: "flex", flexDirection: "column", width: card.kind === "call" ? 640 : 820 }}>
        <div data-edit="kicker" style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 18, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase", color: c.textSubtle }}>
          <span style={{ width: 28, height: 1.5, background: c.accent }} />{card.kicker}
        </div>
        {card.kind === "testimonial" && (
          <div style={{ display: "flex", gap: 6, marginTop: 28 }}>
            {Array.from({ length: 5 }, (_, i) => <Star key={i} color={c.accent} size={26} />)}
          </div>
        )}
        <h2 ref={titleRef} data-edit="title" style={{
          margin: card.kind === "testimonial" ? "20px 0 0" : "26px 0 0", fontSize: size, lineHeight: 1.06, fontFamily: ty.headline.family,
          fontWeight: card.kind === "testimonial" ? 520 : ty.headline.weight, letterSpacing: `${ty.headline.tracking * (card.kind === "testimonial" ? 0.5 : 1)}em`,
          maxHeight: titleMaxH, overflow: "hidden", textWrap: "balance",
        }}>
          {card.kind === "testimonial" && <span style={{ fontFamily: theme.fonts.serif, color: c.accent }}>“</span>}
          <AccentText text={card.title} theme={theme} lang={spec.lang} />
          {card.kind === "testimonial" && <span style={{ fontFamily: theme.fonts.serif, color: c.accent }}>”</span>}
        </h2>
        {card.body && (
          <p data-edit="body" style={{ margin: "22px 0 0", fontSize: 24, lineHeight: 1.4, color: c.textMuted, maxWidth: 640, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {card.body}
          </p>
        )}
        <div style={{ flex: 1 }} />
        {card.kind === "testimonial" ? (
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ width: 52, height: 52, borderRadius: 999, background: `linear-gradient(140deg, ${c.accentLight}, ${c.accent})`, display: "grid", placeItems: "center", color: c.onAccent, fontWeight: 700, fontSize: 20 }}>
              {stripAccent(card.cta).split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}
            </span>
            <span data-edit="cta" style={{ fontSize: 22, fontWeight: 600 }}>{stripAccent(card.cta)}</span>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span data-edit="cta" style={{
              display: "inline-flex", alignItems: "center", gap: 14, height: 64, padding: "0 12px 0 30px", borderRadius: 999,
              background: `linear-gradient(180deg, ${c.accentLight} -40%, ${c.accent} 60%)`, color: c.onAccent, fontSize: 24, fontWeight: 600,
              boxShadow: `0 12px 40px -8px ${c.accent}aa`,
            }}>
              {card.cta}
              <span style={{ width: 42, height: 42, borderRadius: 999, background: c.onAccent, color: c.accentLight, display: "grid", placeItems: "center" }}><Arrow size={18} /></span>
            </span>
            <span style={{ fontSize: 20, color: c.textSubtle }}>{person.name}</span>
          </div>
        )}
      </div>
      {card.kind === "call" && <CalendarMotif theme={theme} />}
      {card.kind === "service" && <ServiceMotif theme={theme} spec={spec} />}
    </div>
  );
}

/** "Book a call" visual: a glass calendar with the accent on one slot. */
function CalendarMotif({ theme }: { theme: Theme }) {
  const c = theme.colors;
  const days = ["M", "T", "W", "T", "F"];
  return (
    <div aria-hidden style={{ ...pill(theme), position: "absolute", right: 72, top: 120, width: 360, height: 388, borderRadius: 28, flexDirection: "column", alignItems: "stretch", padding: 28, gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: c.textMuted }}>
        <span style={{ fontWeight: 600, color: c.text }}>30 min</span>
        <span style={{ display: "flex", gap: 8 }}><Dot theme={theme} size={8} /></span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10, textAlign: "center", fontSize: 15, color: c.textSubtle }}>
        {days.map((d, i) => <span key={i}>{d}</span>)}
        {Array.from({ length: 15 }, (_, i) => (
          <span key={i} style={{
            height: 44, borderRadius: 12, display: "grid", placeItems: "center", fontSize: 16,
            background: i === 7 ? c.accent : theme.polarity === "light" ? inkRgba(c.text, 0.05) : "rgba(255,255,255,0.05)", color: i === 7 ? c.onAccent : c.textMuted, fontWeight: i === 7 ? 700 : 500,
            boxShadow: i === 7 ? `0 0 24px ${c.accent}88` : undefined,
          }}>{i + 8}</span>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {["10:00", "14:30"].map((t, i) => (
          <span key={t} style={{ height: 44, borderRadius: 12, border: `1px solid ${i === 0 ? c.accent : theme.glass.border}`, display: "flex", alignItems: "center", padding: "0 16px", fontSize: 16, color: i === 0 ? c.text : c.textMuted }}>{t}</span>
        ))}
      </div>
    </div>
  );
}

function ServiceMotif({ theme, spec }: { theme: Theme; spec: BannerSpec }) {
  const items = spec.chips.slice(0, 3);
  if (!items.length) return null;
  return (
    <div aria-hidden style={{ position: "absolute", right: 72, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
      {items.map((t, i) => (
        <span key={i} style={{ ...pill(theme), height: 64, padding: "0 28px", fontSize: 24, fontWeight: 500 }}>
          <Dot theme={theme} />{t}
        </span>
      ))}
    </div>
  );
}

/* ── Posts (1080×1350, 4:5) ─────────────────────────────────────── */

export function PostArt({ spec, post, person }: { spec: BannerSpec; post: PostContent; person: { name: string; role: string } }) {
  const { theme, lighting } = useBrandLook(spec);
  const { w: W, h: H } = ARTBOARDS.post;
  const c = theme.colors;
  const ty = scriptTypography(theme, spec.lang);
  const textRef = useRef<HTMLParagraphElement>(null);
  const PAD = 96;
  const maxH = 640;
  const [size, fitted] = useFit(textRef, post.kind === "quote" ? 92 : 84, 44, maxH, [post.text, post.kind, theme.fonts.sans, theme.fonts.serif]);
  const ph = photoSrc(spec);
  const avatar = typeof spec.photo === "object" ? (spec.photo.files.profile_400 ?? undefined) : undefined;
  const img = useImagesReady(avatar ? 1 : 0);
  void ph;

  return (
    <div data-ready={fitted && img.ready ? "true" : "false"} data-artboard="post" lang={spec.lang}
      style={{ position: "relative", width: W, height: H, overflow: "hidden", isolation: "isolate", fontFamily: ty.body.family, color: c.text }}>
      <ArtLight theme={theme} lighting={lighting} w={W} h={H} beamX={0.7} glowAt={[0.85, 0.02]} />
      <div style={{ position: "absolute", left: PAD, right: PAD, top: PAD, bottom: PAD, display: "flex", flexDirection: "column" }}>
        <div data-edit="kicker" style={{ ...pill(theme, { height: 56, padding: "0 24px", alignSelf: "flex-start" }), fontSize: 20, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: c.textMuted }}>
          <Dot theme={theme} />{post.kicker}
        </div>
        <div style={{ flex: 1 }} />
        {post.kind === "quote" && <div aria-hidden style={{ fontFamily: theme.fonts.serif, fontStyle: "italic", fontSize: 220, lineHeight: 0.6, color: c.accent, opacity: 0.9, height: 110 }}>“</div>}
        <p ref={textRef} data-edit="text" style={{
          margin: "24px 0 0", fontSize: size, lineHeight: 1.08, fontFamily: ty.headline.family, fontWeight: ty.headline.weight,
          letterSpacing: `${ty.headline.tracking}em`, maxHeight: maxH, overflow: "hidden", textWrap: "balance",
        }}>
          <AccentText text={post.text} theme={theme} lang={spec.lang} />
        </p>
        <div style={{ height: 72 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 20, paddingTop: 36, borderTop: `1px solid ${theme.glass.border}` }}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" ref={img.ref} onLoad={img.onLoad} onError={img.onLoad} style={{ width: 84, height: 84, borderRadius: 999, objectFit: "cover", border: `2px solid ${c.accent}` }} />
          ) : (
            <span style={{ width: 84, height: 84, borderRadius: 999, display: "grid", placeItems: "center", background: `linear-gradient(140deg, ${c.accentLight}, ${c.accent})`, color: c.onAccent, fontSize: 30, fontWeight: 700 }}>
              {person.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}
            </span>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 30, fontWeight: 650, letterSpacing: "-0.02em" }}>{person.name}</span>
            <span data-edit="footer" style={{ fontSize: 22, color: c.textSubtle }}>{post.footer}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Scales any fixed-size artboard (used by the Studio canvas and thumbnails). */
export function Scaled({ w, h, scale, children, style }: { w: number; h: number; scale: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ width: w * scale, height: h * scale, position: "relative", ...style }}>
      <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "0 0", position: "absolute", left: 0, top: 0 }}>{children}</div>
    </div>
  );
}
