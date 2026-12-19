/**
 * The person in every design — PHOTO FIDELITY (hard rule, CLAUDE.md "Photo fidelity").
 *
 * The person must look exactly like their original photo: same colours, skin, face, sharpness.
 * Templates only place the cutout (crop, scale, position). On the person's <img> there is never an
 * opacity < 1, a CSS filter, a blend mode, a mask fade or any overlay. Everything decorative
 * (Studio light, the seat shadow) is drawn by a SEPARATE element BEHIND the person.
 *
 * Layer order, every template:
 *   background → light effects/glow → grain/vignette → backdrop (glow + shadow) → PERSON → text/UI.
 *
 * The only exception is "Match lighting" (spec.photoLight.match, OFF by default, chosen by the user
 * after a before/after): a very subtle global exposure + white-balance gain on the person.
 */
import { useId } from "react";
import PHOTO_LIGHT from "./themes/photo-light.json";
import type { BannerSpec, Photo } from "./spec";

type PhotoLightEntry = { rim?: string; glow?: string; direction?: "right" | "top" | "front"; rimStrength?: number };
const entry = (style: string) => (PHOTO_LIGHT as Record<string, PhotoLightEntry>)[style];

/** The untouched cutout URL of a spec photo (old projects may still carry relit files: ignored). */
export function cutoutSrc(photo: Photo): string {
  return typeof photo === "string" ? photo : photo.files.cutout;
}

/** Cutout canvas geometry (fractions + pixel size) for placement. */
export function cutoutCanvas(photo: Photo) {
  return typeof photo === "string"
    ? { width: 1024, height: 1280, eyesY: 0.38, headTopY: 0.12, eyesX: 0.5 }
    : photo.canvas;
}

/** Studio light (spec.photoLight.rim, on by default) and Match lighting (off by default). */
export function photoLightOptions(spec: Pick<BannerSpec, "photoLight">) {
  return { studioLight: spec.photoLight?.rim !== false, match: spec.photoLight?.match === true };
}

/**
 * Match lighting gains (linear, per channel, sRGB): exposure ±3 % toward the style's light level
 * and a white-balance nudge (≤ 3 % per channel) toward the style's light colour. Deliberately tiny.
 */
export function matchLightingGains(style: string, polarity: "light" | "dark"): [number, number, number] {
  const e = entry(style);
  const hex = e?.rim ?? e?.glow ?? "#ffffff";
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(v, 1));
  const mean = (c[0] + c[1] + c[2]) / 3;
  const exposure = polarity === "dark" ? 0.97 : 1.03;
  return c.map((v) => {
    const wb = Math.min(1.03, Math.max(0.97, 1 + 0.04 * (v / mean - 1)));
    return Math.round(exposure * wb * 1000) / 1000;
  }) as [number, number, number];
}

/** SVG filter applying matchLightingGains. Reference it as `filter: url(#id)` on the person only when match is on. */
export function MatchLightFilter({ id, gains }: { id: string; gains: [number, number, number] }) {
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}>
      <filter id={id} colorInterpolationFilters="sRGB">
        <feComponentTransfer>
          <feFuncR type="linear" slope={gains[0]} />
          <feFuncG type="linear" slope={gains[1]} />
          <feFuncB type="linear" slope={gains[2]} />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}

/**
 * Backdrop filter: turns a COPY of the cutout (drawn behind the person) into a seat shadow and,
 * with Studio light, a soft glow in the style's rim colour on the lit side (the text side). The
 * person's own pixels never pass through it.
 */
function BackdropFilter({ id, shadow, glow, glowDx }: { id: string; shadow: number; glow: { color: string; strength: number } | null; glowDx: number }) {
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}>
      <filter id={id} x="-40%" y="-40%" width="180%" height="180%" colorInterpolationFilters="sRGB">
        <feFlood floodColor="#000" floodOpacity={shadow} result="sc" />
        <feComposite in="sc" in2="SourceAlpha" operator="in" result="sh" />
        <feGaussianBlur in="sh" stdDeviation="20" result="shb" />
        <feOffset in="shb" dy="18" result="shadow" />
        {glow && (
          <>
            {/* One broad, soft light in the background, pushed toward the text side: it reads as
                light behind the person, never as an outline hugging the hair. */}
            <feFlood floodColor={glow.color} floodOpacity={0.42 * glow.strength} result="gc" />
            <feComposite in="gc" in2="SourceAlpha" operator="in" result="g" />
            <feGaussianBlur in="g" stdDeviation="54" result="g1" />
            <feOffset in="g1" dx={glowDx * 3} dy="-12" result="far" />
          </>
        )}
        <feMerge>
          <feMergeNode in="shadow" />
          {glow && <feMergeNode in="far" />}
        </feMerge>
      </filter>
    </svg>
  );
}

export type PersonBox = { left?: number; insetInlineStart?: number; top: number; width: number; height: number };

/**
 * The person, as one unit: backdrop (behind) + the untouched cutout (on top).
 * `textSide` = physical direction of the text from the person (+1 right, −1 left): the lit side.
 * `onImg` receives both <img> elements' load events (keys: "backdrop:<src>" and "<src>").
 */
export function Person({ src, box, style, polarity, studioLight, match, textSide, shadow, onLoadKey }: {
  src: string;
  box: PersonBox;
  style: string;
  polarity: "light" | "dark";
  studioLight: boolean;
  match: boolean;
  textSide: 1 | -1;
  /** Seat-shadow opacity (0 = none). */
  shadow: number;
  onLoadKey: (key: string, el: HTMLImageElement | null) => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const e = entry(style);
  // Studio light shows on dark styles only (on light grounds a coloured glow reads as a smudge).
  const glow = studioLight && polarity === "dark" && e?.rim ? { color: e.rim, strength: Math.min(1, 0.55 + (e.rimStrength ?? 0.5) * 0.6) } : null;
  const hasBackdrop = shadow > 0 || !!glow;
  const pos = { position: "absolute" as const, ...box };
  return (
    <>
      {hasBackdrop && <BackdropFilter id={`bd${uid}`} shadow={shadow} glow={glow} glowDx={10 * textSide} />}
      {match && <MatchLightFilter id={`ml${uid}`} gains={matchLightingGains(style, polarity)} />}
      {hasBackdrop && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" aria-hidden data-photo-backdrop="" ref={(el) => onLoadKey(`backdrop:${src}`, el?.complete ? el : null)}
          onLoad={(ev) => onLoadKey(`backdrop:${src}`, ev.currentTarget)} onError={(ev) => onLoadKey(`backdrop:${src}`, ev.currentTarget)}
          style={{ ...pos, filter: `url(#bd${uid})` }} />
      )}
      {/* THE PERSON: full opacity, no filter, no blend, nothing on top (fidelity rule). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" data-photo="" ref={(el) => onLoadKey(src, el?.complete ? el : null)}
        onLoad={(ev) => onLoadKey(src, ev.currentTarget)} onError={(ev) => onLoadKey(src, ev.currentTarget)}
        style={match ? { ...pos, filter: `url(#ml${uid})` } : pos} />
    </>
  );
}

/** Keys Person reports through onLoadKey: wait for all of them before data-ready. */
export const personLoadKeys = (src: string, backdrop: boolean) => (backdrop ? [src, `backdrop:${src}`] : [src]);
