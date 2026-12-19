/**
 * Image-fidelity metrics for the photo-fidelity test (same formulas as
 * services/vision/tests/fidelity_metrics.py): masked SSIM on luma and CIEDE2000.
 * Images are RGBA Uint8 buffers of the same size; `mask` marks the pixels to judge.
 */

export type Rgba = { width: number; height: number; data: Uint8Array | Buffer };

const luma = (img: Rgba) => {
  const out = new Float64Array(img.width * img.height);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
  return out;
};

/** Separable Gaussian blur, 11 taps, σ = 1.5, edges clamped. */
function gauss(src: Float64Array, w: number, h: number): Float64Array {
  const k: number[] = [];
  let sum = 0;
  for (let i = -5; i <= 5; i++) { const v = Math.exp(-(i * i) / (2 * 1.5 * 1.5)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float64Array(src.length);
  const out = new Float64Array(src.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let t = -5; t <= 5; t++) a += k[t + 5] * src[y * w + Math.min(w - 1, Math.max(0, x + t))];
    tmp[y * w + x] = a;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let t = -5; t <= 5; t++) a += k[t + 5] * tmp[Math.min(h - 1, Math.max(0, y + t)) * w + x];
    out[y * w + x] = a;
  }
  return out;
}

export function maskedSsim(a: Rgba, b: Rgba, mask: Uint8Array): number {
  const { width: w, height: h } = a;
  const x = luma(a), y = luma(b);
  const xx = new Float64Array(x.length), yy = new Float64Array(x.length), xy = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) { xx[i] = x[i] * x[i]; yy[i] = y[i] * y[i]; xy[i] = x[i] * y[i]; }
  const mx = gauss(x, w, h), my = gauss(y, w, h), sxx = gauss(xx, w, h), syy = gauss(yy, w, h), sxy = gauss(xy, w, h);
  const c1 = (0.01 * 255) ** 2, c2 = (0.03 * 255) ** 2;
  let total = 0, n = 0;
  for (let i = 0; i < x.length; i++) {
    if (!mask[i]) continue;
    const vx = sxx[i] - mx[i] * mx[i], vy = syy[i] - my[i] * my[i], cov = sxy[i] - mx[i] * my[i];
    total += ((2 * mx[i] * my[i] + c1) * (2 * cov + c2)) / ((mx[i] * mx[i] + my[i] * my[i] + c1) * (vx + vy + c2));
    n++;
  }
  return n ? total / n : 0;
}

function lab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
  const Y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
  const Z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

const rad = (d: number) => (d * Math.PI) / 180;

/** CIEDE2000 between two Lab colours. */
export function deltaE2000([L1, a1, b1]: number[], [L2, a2, b2]: number[]): number {
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h1p = ((Math.atan2(b1, a1p) * 180) / Math.PI + 360) % 360;
  const h2p = ((Math.atan2(b2, a2p) * 180) / Math.PI + 360) % 360;
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dh = h2p - h1p;
  if (C1p * C2p === 0) dh = 0; else if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dh / 2));
  const Lpm = (L1 + L2) / 2, Cpm = (C1p + C2p) / 2;
  const hs = h1p + h2p;
  const hpm = C1p * C2p === 0 ? hs : Math.abs(h1p - h2p) <= 180 ? hs / 2 : hs < 360 ? (hs + 360) / 2 : (hs - 360) / 2;
  const T = 1 - 0.17 * Math.cos(rad(hpm - 30)) + 0.24 * Math.cos(rad(2 * hpm)) + 0.32 * Math.cos(rad(3 * hpm + 6)) - 0.2 * Math.cos(rad(4 * hpm - 63));
  const dTheta = 30 * Math.exp(-(((hpm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lpm - 50) ** 2) / Math.sqrt(20 + (Lpm - 50) ** 2);
  const Sc = 1 + 0.045 * Cpm, Sh = 1 + 0.015 * Cpm * T;
  const Rt = -Math.sin(rad(2 * dTheta)) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}

/** Mean CIEDE2000 over the mask + the per-pixel map (for the difference sheet). */
export function meanDeltaE(a: Rgba, b: Rgba, mask: Uint8Array): { mean: number; map: Float32Array } {
  const map = new Float32Array(a.width * a.height);
  let total = 0, n = 0;
  for (let j = 0, i = 0; j < map.length; j++, i += 4) {
    if (!mask[j]) continue;
    const d = deltaE2000(lab(a.data[i], a.data[i + 1], a.data[i + 2]), lab(b.data[i], b.data[i + 1], b.data[i + 2]));
    map[j] = d;
    total += d;
    n++;
  }
  return { mean: n ? total / n : 0, map };
}

/** Pixels with alpha = 255 at least `px` pixels away from any less-opaque pixel (square erosion). */
export function opaqueInterior(img: Rgba, px: number): Uint8Array {
  const { width: w, height: h } = img;
  const solid = new Uint8Array(w * h);
  for (let j = 0; j < solid.length; j++) solid[j] = img.data[j * 4 + 3] === 255 ? 1 : 0;
  const rows = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let run = 0;
    for (let x = 0; x < w; x++) { run = solid[y * w + x] ? run + 1 : 0; rows[y * w + x] = run > 2 * px ? 1 : 0; }
  }
  // rows[x] = 1 when the 2px+1 window ending at x is solid → shift by px to centre it.
  const horiz = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w - px; x++) horiz[y * w + x] = rows[y * w + x + px];
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let run = 0;
    for (let y = 0; y < h; y++) {
      run = horiz[y * w + x] ? run + 1 : 0;
      if (run > 2 * px && y - px >= 0) out[(y - px) * w + x] = 1;
    }
  }
  return out;
}
