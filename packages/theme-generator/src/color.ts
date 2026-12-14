/**
 * Colour math: sRGB ⇄ OKLab ⇄ OKLCH, sRGB gamut mapping (chroma only), WCAG 2 contrast.
 * Pure and dependency-free so it runs in the browser, Node and the renderer alike.
 */

export type Rgb = { r: number; g: number; b: number }; // 0–1 gamma-encoded sRGB
export type Oklab = { l: number; a: number; b: number };
export type Oklch = { l: number; c: number; h: number }; // l 0–1, c ≥ 0, h degrees 0–360

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

export function rgbToOklab({ r, g, b }: Rgb): Oklab {
  const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** OKLab → *unclamped* gamma sRGB (components outside 0–1 = out of gamut). */
function oklabToRgbRaw({ l: L, a, b }: Oklab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const g = (v: number) => (v < 0 ? -toGamma(-v) : toGamma(v));
  return { r: g(lr), g: g(lg), b: g(lb) };
}

export const oklabToOklch = ({ l, a, b }: Oklab): Oklch => {
  const c = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l, c, h };
};
export const oklchToOklab = ({ l, c, h }: Oklch): Oklab => {
  const r = (h * Math.PI) / 180;
  return { l, a: c * Math.cos(r), b: c * Math.sin(r) };
};

export const rgbToOklch = (c: Rgb) => oklabToOklch(rgbToOklab(c));

const EPS = 1e-4;
export function inGamut(c: Oklch): boolean {
  const { r, g, b } = oklabToRgbRaw(oklchToOklab(c));
  return [r, g, b].every((v) => v >= -EPS && v <= 1 + EPS);
}

/** Largest in-gamut chroma at this lightness and hue. */
export function maxChroma(l: number, h: number): number {
  let lo = 0, hi = 0.4;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut({ l, c: mid, h })) lo = mid; else hi = mid;
  }
  return lo;
}

/** Fit into sRGB by reducing chroma only. Lightness and hue are untouched. */
export function clampChroma(c: Oklch): Oklch {
  const l = Math.min(1, Math.max(0, c.l));
  return { l, h: c.h, c: Math.min(c.c, maxChroma(l, c.h)) };
}

export function oklchToRgb(c: Oklch): Rgb {
  const { r, g, b } = oklabToRgbRaw(oklchToOklab(clampChroma(c)));
  const cl = (v: number) => Math.min(1, Math.max(0, v));
  return { r: cl(r), g: cl(g), b: cl(b) };
}

export function parseHex(hex: string): Rgb {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((x) => x + x).join("");
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) throw new Error(`bad hex colour: ${hex}`);
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const x = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0");
  return `#${x(r)}${x(g)}${x(b)}`;
}

export const hexToOklch = (hex: string) => rgbToOklch(parseHex(hex));
export const oklchToHex = (c: Oklch) => rgbToHex(oklchToRgb(c));

/** Parse #hex / rgb() / rgba() (alpha ignored) / hsl() / hsla(). Returns null for anything else. */
export function parseCssColor(input: string): Rgb | null {
  const s = input.trim().toLowerCase();
  if (s.startsWith("#")) {
    try { return parseHex(s); } catch { return null; }
  }
  const nums = (body: string) => body.split(/[\s,/]+/).filter(Boolean);
  let m = s.match(/^rgba?\(([^)]*)\)$/);
  if (m) {
    const p = nums(m[1]);
    if (p.length < 3) return null;
    const ch = (v: string) => (v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v) / 255);
    const rgb = { r: ch(p[0]), g: ch(p[1]), b: ch(p[2]) };
    return [rgb.r, rgb.g, rgb.b].every(Number.isFinite) ? rgb : null;
  }
  m = s.match(/^hsla?\(([^)]*)\)$/);
  if (m) {
    const p = nums(m[1]);
    if (p.length < 3) return null;
    const h = (((parseFloat(p[0]) % 360) + 360) % 360) / 360;
    const sat = parseFloat(p[1]) / 100, lig = parseFloat(p[2]) / 100;
    if (![h, sat, lig].every(Number.isFinite)) return null;
    const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
    const pp = 2 * lig - q;
    const hue = (t: number) => {
      t = (t + 1) % 1;
      if (t < 1 / 6) return pp + (q - pp) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return pp + (q - pp) * (2 / 3 - t) * 6;
      return pp;
    };
    return { r: hue(h + 1 / 3), g: hue(h), b: hue(h - 1 / 3) };
  }
  return null;
}

/* ── WCAG 2.x contrast ──────────────────────────────────────── */

export function luminance({ r, g, b }: Rgb): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Alpha-composite `fg` over `bg` (both gamma sRGB; matches what browsers do). */
export function over(fg: Rgb, alpha: number, bg: Rgb): Rgb {
  return {
    r: fg.r * alpha + bg.r * (1 - alpha),
    g: fg.g * alpha + bg.g * (1 - alpha),
    b: fg.b * alpha + bg.b * (1 - alpha),
  };
}

export function mixOklab(a: Oklch, b: Oklch, t: number): Oklch {
  const A = oklchToOklab(a), B = oklchToOklab(b);
  return oklabToOklch({ l: A.l + (B.l - A.l) * t, a: A.a + (B.a - A.a) * t, b: A.b + (B.b - A.b) * t });
}

/** Signed shortest hue difference b − a, in (−180, 180]. */
export function hueDelta(a: number, b: number): number {
  let d = (((b - a) % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

export const wrapHue = (h: number) => ((h % 360) + 360) % 360;

/** Euclidean OKLab distance (ΔEok): ~0.02 is a just-noticeable difference. */
export function deltaE(a: Oklch, b: Oklch): number {
  const A = oklchToOklab(a), B = oklchToOklab(b);
  return Math.hypot(A.l - B.l, A.a - B.a, A.b - B.b);
}
