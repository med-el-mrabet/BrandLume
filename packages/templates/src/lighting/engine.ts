/**
 * Background lighting engine.
 *
 * Every preset declares `LightingRanges`: the allowed range of each lighting parameter.
 * `resolveLighting(ranges, seed)` picks concrete values deterministically (same seed → same
 * background, on any machine), then rejects picks that would put light behind the headline or
 * inside the profile-photo zones (geometric guard). The renderer re-checks the actual pixels
 * (art director "light-contrast" / "light-photo-zone" criteria).
 *
 * No seed → `ranges.defaults`: the hand-tuned canonical look of the preset.
 */
import { BANNER_H, BANNER_W } from "../canvas";
import { HIDDEN_ZONES } from "../linkedin";

export type Range = readonly [min: number, max: number];

export type GlowRange = {
  /** Theme colour key or hex. */
  color: "glow" | "glow2" | "accent" | "accentLight";
  /** Centre, % of canvas (may lie outside 0–100: light from off-frame). */
  x: Range; y: Range;
  /** Diameter, px. */
  size: Range;
  /** 0–1 opacity. */
  intensity: Range;
};

export type LightingRanges = {
  /** Where the beams come from: below the frame (default, Midnight Glow) or above it (Gold Prestige). */
  source?: "bottom" | "top";
  base: {
    /** Gradient angle, degrees (CSS). */
    angle: Range;
    /** Hue rotation applied to base + glow colours, degrees. Keeps the style's family. */
    hueShift: Range;
    /** Lightness multiplier for the base gradient. */
    lightness: Range;
  };
  glows: GlowRange[];
  /** Wide soft light band (the dominant light shape). x = % where it crosses mid-height. */
  band: { x: Range; angle: Range; width: Range; intensity: Range };
  /** Diagonal light streaks: the first is the hero beam, the rest are fainter echoes. */
  streaks: {
    count: Range; // integers
    /** % where the hero beam crosses mid-height. */
    x: Range;
    angle: Range;
    /** px (body width of the hero beam). */
    width: Range;
    /** Blur multiplier (1 = reference softness). */
    softness: Range;
    intensity: Range;
    /** % between echoes (to the right of the hero). */
    spacing: Range;
  };
  /** Ambient light field behind the text column (0–1). */
  field: Range;
  vignette: Range;
  /** Film grain opacity. Never 0: grain is what stops gradient banding. */
  grain: Range;
  /** Dot-grid texture opacity. */
  grid: Range;
  /** The canonical look (used when the spec has no lightSeed). Must lie inside the ranges. */
  defaults: Lighting;
};

export type Glow = { color: GlowRange["color"]; x: number; y: number; size: number; intensity: number };
export type Streak = { x: number; angle: number; width: number; softness: number; intensity: number; hero: boolean };

/** Concrete, fully-resolved lighting for one banner. */
export type Lighting = {
  seed: number | null;
  /** Beam source (default "bottom"). */
  source?: "bottom" | "top";
  base: { angle: number; hueShift: number; lightness: number };
  glows: Glow[];
  band: { x: number; angle: number; width: number; intensity: number };
  streaks: Streak[];
  field: number;
  vignette: number;
  grain: number;
  grid: number;
};

/* ── Deterministic RNG ─────────────────────────────────────────── */

/** mulberry32: tiny, fast, good-enough 32-bit PRNG. Same seed → same sequence everywhere. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh random seed ("Shuffle light"). */
export function newLightSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

/* ── Guards (geometry only; pixels are checked by the renderer) ── */

/** Where the text column starts for a given layout (mirrors the template constants). */
export type LightingContext = {
  columnLeft: number;
  /**
   * Shift (in % of the width) applied to every light x after picking — layouts whose gap between
   * person and text sits elsewhere (Spotlight: the frame is mirrored and the light moves 12 %
   * toward the person). Guards run AFTER the shift.
   */
  shiftX?: number;
  /** The profile-photo zones sit on the OTHER side of this frame (mirrored light frame). */
  mirrorZones?: boolean;
};

/** Headline band (banner px) the hero beam's hot core must stay left of. */
const TEXT_TOP = 90;
const TEXT_BOTTOM = 300;
/** Clearance between a streak's bright body and the text column. */
const STREAK_CLEARANCE = 24;

/** x (banner px) of a streak's centre line at height y. CSS rotate(a<0) tilts the top left. */
export function streakXAt(s: Pick<Streak, "x" | "angle">, y: number): number {
  return (s.x / 100) * BANNER_W - (y - BANNER_H / 2) * Math.tan((s.angle * Math.PI) / 180);
}

// Logical (LTR) frame on purpose: templates mirror the rendered light as one layer for RTL, so
// "photo at the start, text at the end" holds for both directions. Physical, direction-aware
// zones are measured by packages/renderer/src/light.ts.
const photoZones = HIDDEN_ZONES.filter((z) => z.shape === "circle");
const mirroredPhotoZones = photoZones.map((z) => (z.shape === "circle" ? { ...z, cx: BANNER_W - z.cx } : z));

/** Reasons a lighting pick is rejected (empty = OK). */
export function lightingViolations(l: Lighting, ctx: LightingContext): string[] {
  const out: string[] = [];
  const zones = ctx.mirrorZones ? mirroredPhotoZones : photoZones;
  l.streaks.forEach((s, i) => {
    // Hero: core + inner body half-width, 24 px clearance. Echoes are faint but still brighter than
    // the base: their core must not reach the column either (seed 4 put one behind an accent word
    // that starts a line at the column edge).
    const half = s.hero ? s.width * 0.3 * s.softness : s.width * 0.25;
    const right = Math.max(streakXAt(s, TEXT_TOP), streakXAt(s, TEXT_BOTTOM)) + half;
    const clearance = s.hero ? STREAK_CLEARANCE : 0;
    if (right > ctx.columnLeft - clearance) out.push(`${s.hero ? "hero" : `echo ${i}`} streak crosses the text column (right edge ${Math.round(right)})`);
    // The beam's brightest point is where it meets the bottom edge: keep it out of the photo circles.
    // (Top-lit styles have their hotspot at the top edge, far above the photo zones.)
    const bx = streakXAt(s, BANNER_H);
    if (l.source !== "top") for (const z of zones) {
      if (z.shape === "circle" && Math.hypot(bx - z.cx, BANNER_H - z.cy) < z.r) {
        out.push(`streak ${i} hits the bottom edge inside ${z.id}`);
      }
    }
  });
  l.glows.forEach((g, i) => {
    const cx = (g.x / 100) * BANNER_W;
    const cy = (g.y / 100) * BANNER_H;
    // Off-frame glows are diffuse floor/sky light; only an on-canvas centre is a hot spot.
    if (cy > BANNER_H || cy < 0) return;
    for (const z of zones) {
      if (z.shape === "circle" && Math.hypot(cx - z.cx, cy - z.cy) < z.r) out.push(`glow ${i} centred inside ${z.id}`);
    }
  });
  return out;
}

/* ── Resolution ────────────────────────────────────────────────── */

const MAX_TRIES = 64;

/** Moves every light along x by `dx` % of the width (layout light frames, see LightingContext.shiftX). */
export function shiftLighting(l: Lighting, dx: number | undefined): Lighting {
  if (!dx) return l;
  return {
    ...l,
    glows: l.glows.map((g) => ({ ...g, x: g.x + dx })),
    band: { ...l.band, x: l.band.x + dx },
    streaks: l.streaks.map((s) => ({ ...s, x: s.x + dx })),
  };
}

/**
 * The wide band is soft but bright: its core must end before the text column (core ≈ 30 % of its
 * width each side of its centre). Clamped deterministically (not rejected), so the canonical look
 * and every seed keep the same band, only pulled left when the column starts early (no photo).
 */
export function clampBand(l: Lighting, ctx: LightingContext): Lighting {
  const maxX = ((ctx.columnLeft - l.band.width * 0.3) / BANNER_W) * 100;
  return l.band.x <= maxX ? l : { ...l, band: { ...l.band, x: maxX } };
}

export function resolveLighting(ranges: LightingRanges, seed: number | undefined | null, ctx: LightingContext): Lighting {
  if (seed == null) return clampBand(shiftLighting(ranges.defaults, ctx.shiftX), ctx);
  const r = rng(seed);
  for (let i = 0; i < MAX_TRIES; i++) {
    const l = clampBand(shiftLighting(pick(ranges, r, seed), ctx.shiftX), ctx);
    if (lightingViolations(l, ctx).length === 0) return l;
  }
  // Ranges are tuned so this practically never happens; the canonical look is always valid.
  return { ...clampBand(shiftLighting(ranges.defaults, ctx.shiftX), ctx), seed };
}

function pick(R: LightingRanges, r: () => number, seed: number): Lighting {
  const u = (range: Range) => range[0] + (range[1] - range[0]) * r();
  const int = (range: Range) => Math.floor(range[0] + (range[1] - range[0] + 1) * r());

  const base = { angle: u(R.base.angle), hueShift: u(R.base.hueShift), lightness: u(R.base.lightness) };
  const glows = R.glows.map((g) => ({ color: g.color, x: u(g.x), y: u(g.y), size: u(g.size), intensity: u(g.intensity) }));
  const band = { x: u(R.band.x), angle: u(R.band.angle), width: u(R.band.width), intensity: u(R.band.intensity) };

  const count = int(R.streaks.count);
  const hero: Streak = {
    x: u(R.streaks.x), angle: u(R.streaks.angle), width: u(R.streaks.width),
    softness: u(R.streaks.softness), intensity: u(R.streaks.intensity), hero: true,
  };
  const streaks: Streak[] = [hero];
  let x = hero.x;
  for (let k = 1; k < count; k++) {
    x += u(R.streaks.spacing);
    streaks.push({
      x, angle: hero.angle - 3 * k, width: 28 + 24 * r(), softness: hero.softness,
      intensity: (hero.intensity * 0.35) / k, hero: false,
    });
  }
  return {
    seed, source: R.source, base, glows, band, streaks,
    field: u(R.field), vignette: u(R.vignette), grain: u(R.grain), grid: u(R.grid),
  };
}

/* ── Colour helpers ────────────────────────────────────────────── */

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round(Math.min(1, Math.max(0, v + m)) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** Rotate hue / scale lightness of a #rrggbb colour. Identity for (0, 1) → exact input. */
export function shiftColor(hex: string, hueShift: number, lightness = 1): string {
  if (hueShift === 0 && lightness === 1) return hex;
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h + hueShift, s, Math.min(1, l * lightness));
}

/* ── Studio light knobs ───────────────────────────────────────── */

/** User light knobs as positions (0–1) inside the preset's ranges (BannerSpec.light). */
export type LightKnobs = { glow?: number; angle?: number };

const lerpRange = (r: Range, t: number) => r[0] + (r[1] - r[0]) * Math.min(1, Math.max(0, t));
/** Where a value sits inside a range (0–1), for showing the current knob position. */
export const rangePos = (r: Range, v: number) => (r[1] === r[0] ? 0.5 : Math.min(1, Math.max(0, (v - r[0]) / (r[1] - r[0]))));

/**
 * Applies the Studio's light knobs on top of a resolved lighting. Values can only land inside the
 * preset's ranges; if the requested streak angle would push the hero beam into the text column or
 * a photo zone, it walks back toward the resolved angle until it's valid (`adjusted` = true, the
 * Studio shows "adjusted to keep the text readable").
 */
export function adjustLighting(l: Lighting, R: LightingRanges, k: LightKnobs | undefined, ctx: LightingContext): { lighting: Lighting; adjusted: boolean } {
  if (!k || (k.glow === undefined && k.angle === undefined)) return { lighting: l, adjusted: false };
  let out: Lighting = l;
  if (k.glow !== undefined) {
    out = {
      ...out,
      glows: out.glows.map((g, i) => ({ ...g, intensity: lerpRange(R.glows[i]?.intensity ?? [g.intensity, g.intensity], k.glow!) })),
      band: { ...out.band, intensity: lerpRange(R.band.intensity, k.glow) },
    };
  }
  let adjusted = false;
  if (k.angle !== undefined) {
    const hero0 = out.streaks.find((s) => s.hero)?.angle ?? R.defaults.streaks[0].angle;
    const want = lerpRange(R.streaks.angle, k.angle);
    const withAngle = (a: number): Lighting => ({
      ...out,
      streaks: out.streaks.map((s, i) => ({ ...s, angle: s.hero ? a : a - 3 * i })),
    });
    let t = 1;
    let cand = withAngle(want);
    while (lightingViolations(cand, ctx).length && t > 0) {
      t = Math.max(0, t - 0.1);
      cand = withAngle(hero0 + (want - hero0) * t);
      adjusted = true;
    }
    out = cand;
  }
  return { lighting: out, adjusted };
}
