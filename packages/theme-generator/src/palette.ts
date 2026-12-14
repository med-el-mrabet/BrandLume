import {
  deltaE, hexToOklch, hueDelta, oklabToOklch, oklchToHex, oklchToOklab, rgbToOklab, type Oklch,
} from "./color";

/** One brand colour with how much it matters (pixel share, vote count…). */
export type Swatch = { hex: string; weight: number; source?: string };

export type HueFamily = "red" | "orange" | "yellow" | "green" | "cyan" | "blue" | "violet" | "magenta";

export type BrandAnalysis = {
  /** "neutral" = no usable brand hue (black/white/grey logo) → neutral fallback. */
  kind: "chromatic" | "neutral";
  primary: (Oklch & { hex: string; share: number }) | null;
  secondary: (Oklch & { hex: string; share: number }) | null;
  family: HueFamily | null;
  /** Very high chroma (neon) → chroma is tamed. */
  neon: boolean;
  /** Merged swatches, heaviest first (for UI / debugging). */
  swatches: { hex: string; share: number; l: number; c: number; h: number }[];
};

/** Below this OKLCH chroma a colour reads as grey (black/white/grey logos). */
export const NEUTRAL_CHROMA = 0.045;

export function hueFamily(h: number): HueFamily {
  if (h < 35 || h >= 352) return "red";
  if (h < 70) return "orange";
  if (h < 115) return "yellow";
  if (h < 170) return "green";
  if (h < 220) return "cyan";
  if (h < 280) return "blue";
  if (h < 325) return "violet";
  return "magenta";
}

const isNeon = (c: Oklch) => c.c > 0.24 || (c.l > 0.8 && c.c > 0.17);

/**
 * Merge near-identical swatches, then choose the brand's primary colour:
 * the chromatic swatch with the best mix of presence and colourfulness
 * (a small saturated logo mark beats a large pale background tint).
 */
export function analyzePalette(input: (Swatch | string)[]): BrandAnalysis {
  const raw = input
    .map((s) => (typeof s === "string" ? { hex: s, weight: 1 } : s))
    .filter((s) => s.weight > 0)
    .map((s) => ({ ...hexToOklch(s.hex), weight: s.weight }));

  // Greedy merge, heaviest first, in OKLab.
  raw.sort((a, b) => b.weight - a.weight);
  const merged: (Oklch & { weight: number })[] = [];
  for (const s of raw) {
    const m = merged.find((x) => deltaE(x, s) < 0.06);
    if (!m) { merged.push({ ...s }); continue; }
    const A = oklchToOklab(m), B = oklchToOklab(s), w = m.weight + s.weight;
    const mix = oklabToOklch({
      l: (A.l * m.weight + B.l * s.weight) / w,
      a: (A.a * m.weight + B.a * s.weight) / w,
      b: (A.b * m.weight + B.b * s.weight) / w,
    });
    Object.assign(m, mix, { weight: w });
  }
  const total = merged.reduce((t, s) => t + s.weight, 0) || 1;
  const swatches = merged
    .map((s) => ({ hex: oklchToHex(s), share: s.weight / total, l: s.l, c: s.c, h: s.h }))
    .sort((a, b) => b.share - a.share);

  // Chromatic = visibly coloured and not (almost) black or white.
  const chromatic = swatches.filter((s) => s.c >= NEUTRAL_CHROMA && s.l > 0.18 && s.l < 0.97 && s.share >= 0.015);
  const empty = { primary: null, secondary: null, family: null, neon: false, swatches };
  if (chromatic.length === 0) return { kind: "neutral", ...empty };

  const score = (s: (typeof chromatic)[number]) => s.share ** 0.6 * Math.min(s.c, 0.22) / 0.22;
  const ranked = [...chromatic].sort((a, b) => score(b) - score(a));
  const primary = ranked[0];
  const family = hueFamily(primary.h);

  // Secondary: next distinct hue. Never pair red with green (unreadable for ~8% of men, and garish).
  const secondary = ranked.slice(1).find((s) => {
    if (Math.abs(hueDelta(primary.h, s.h)) < 30) return false;
    const pair = new Set([family, hueFamily(s.h)]);
    return !(pair.has("red") && pair.has("green"));
  }) ?? null;

  return { kind: "chromatic", primary, secondary, family, neon: isNeon(primary), swatches };
}

/**
 * Pixels (RGBA bytes) → weighted swatches. Deterministic (same image ⇒ same palette ⇒ same
 * render cache key): 4-bit histogram, then k-means in OKLab seeded by farthest-point.
 * Transparent pixels are ignored.
 */
export function quantizePixels(rgba: Uint8Array | Uint8ClampedArray, k = 6): Swatch[] {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 200) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key);
    if (bin) { bin.n++; bin.r += r; bin.g += g; bin.b += b; } else bins.set(key, { n: 1, r, g, b });
  }
  const pts = [...bins.entries()]
    .sort((a, b) => b[1].n - a[1].n || a[0] - b[0])
    .map(([, v]) => ({ w: v.n, lab: rgbToOklab({ r: v.r / v.n / 255, g: v.g / v.n / 255, b: v.b / v.n / 255 }) }));
  if (pts.length === 0) return [];

  const dist = (p: { l: number; a: number; b: number }, q: { l: number; a: number; b: number }) =>
    (p.l - q.l) ** 2 + (p.a - q.a) ** 2 + (p.b - q.b) ** 2;
  const centers = [{ ...pts[0].lab }];
  while (centers.length < Math.min(k, pts.length)) {
    let best = -1, bestD = -1;
    pts.forEach((p, i) => {
      const d = Math.min(...centers.map((c) => dist(p.lab, c))) * Math.sqrt(p.w);
      if (d > bestD) { bestD = d; best = i; }
    });
    if (bestD <= 1e-6) break;
    centers.push({ ...pts[best].lab });
  }

  let assign = new Array<number>(pts.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    assign = pts.map((p) => {
      let bi = 0, bd = Infinity;
      centers.forEach((c, ci) => { const d = dist(p.lab, c); if (d < bd) { bd = d; bi = ci; } });
      return bi;
    });
    centers.forEach((c, ci) => {
      let w = 0, l = 0, a = 0, b = 0;
      pts.forEach((p, i) => { if (assign[i] === ci) { w += p.w; l += p.lab.l * p.w; a += p.lab.a * p.w; b += p.lab.b * p.w; } });
      if (w > 0) Object.assign(c, { l: l / w, a: a / w, b: b / w });
    });
  }
  const weights = centers.map((_, ci) => pts.reduce((t, p, i) => t + (assign[i] === ci ? p.w : 0), 0));
  const total = weights.reduce((a, b) => a + b, 0);
  return centers
    .map((c, ci) => ({ hex: oklchToHex(oklabToOklch(c)), weight: weights[ci] / total, source: "image" }))
    .filter((s) => s.weight > 0)
    .sort((a, b) => b.weight - a.weight);
}
