/**
 * Measures the bare lighting: hides the banner's content layer (`[data-layer="content"]`),
 * screenshots the background alone, and summarises the luminance behind each text element and
 * inside each profile-photo zone. The art director turns these numbers into the
 * "light-contrast" and "light-photo-zone" criteria.
 */
import type { Page } from "playwright";
import { PNG } from "pngjs";
import { BANNER_H, BANNER_W, hiddenZones, type Dir } from "@banner/templates";
import type { QaBox } from "./layout";

/** Bump when the measurement changes (cached layout sidecars are re-measured). 2 = direction-aware zones. */
export const LIGHT_STATS_VERSION = 4;

/** Text roles whose background is measured. */
export const LIGHT_TEXT_ROLES = ["headline", "accent", "subline", "eyebrow"] as const;

export type RegionLight = {
  /** QA element id (e.g. "headline#1"). */
  id: string;
  role: string;
  /** WCAG relative luminance (0–1) percentiles of the background behind the element. */
  /** Darkest 5 % — the worst case for DARK text on a light style. */
  p05: number;
  p50: number;
  /** Brightest 5 % — the worst case for LIGHT text on a dark style. */
  p95: number;
};

export type ZoneLight = { id: string; mean: number; p90: number; max: number };

export type LightStats = {
  v: number;
  /** Brightest light on the canvas (p99.5 luminance): the light's own peak. */
  peak: number;
  /** Mean luminance of the whole canvas. */
  mean: number;
  /** Median and p95 luminance of the whole canvas. */
  p50: number;
  p95: number;
  regions: RegionLight[];
  zones: ZoneLight[];
};

const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const LUT = Array.from({ length: 256 }, (_, i) => lin(i));
const BINS = 2048;

/** Percentile from a luminance histogram. */
function pct(hist: Uint32Array, n: number, q: number): number {
  const target = q * n;
  let acc = 0;
  for (let i = 0; i < BINS; i++) {
    acc += hist[i];
    if (acc >= target) return (i + 0.5) / BINS;
  }
  return 1;
}

export async function measureLight(page: Page, boxes: QaBox[], dir: Dir = "ltr"): Promise<LightStats> {
  const el = page.locator('[data-ready="true"]');
  const style = await page.addStyleTag({ content: '[data-layer="content"]{visibility:hidden !important}' });
  let buf: Buffer;
  try {
    buf = await el.screenshot();
  } finally {
    await style.evaluate((s) => (s as Element).remove());
  }
  const png = PNG.sync.read(buf);
  const sx = png.width / BANNER_W;
  const sy = png.height / BANNER_H;
  const lum = (x: number, y: number) => {
    const px = Math.min(png.width - 1, Math.max(0, Math.round(x * sx)));
    const py = Math.min(png.height - 1, Math.max(0, Math.round(y * sy)));
    const i = (py * png.width + px) * 4;
    return 0.2126 * LUT[png.data[i]] + 0.7152 * LUT[png.data[i + 1]] + 0.0722 * LUT[png.data[i + 2]];
  };
  const bin = (l: number) => Math.min(BINS - 1, Math.floor(l * BINS));

  // Whole canvas (every banner px).
  const all = new Uint32Array(BINS);
  let sum = 0, n = 0;
  for (let y = 0; y < BANNER_H; y++) for (let x = 0; x < BANNER_W; x++) {
    const l = lum(x + 0.5, y + 0.5);
    all[bin(l)]++; sum += l; n++;
  }

  // Behind each text element (union of its line boxes), half-px sampling.
  const byId = new Map<string, QaBox[]>();
  for (const b of boxes) {
    if (!(LIGHT_TEXT_ROLES as readonly string[]).includes(b.role)) continue;
    byId.set(b.id, [...(byId.get(b.id) ?? []), b]);
  }
  const regions: RegionLight[] = [];
  for (const [id, bs] of byId) {
    const h = new Uint32Array(BINS);
    let m = 0;
    for (const b of bs) {
      for (let y = Math.max(0, b.y); y < Math.min(BANNER_H, b.y + b.h); y += 0.5) {
        for (let x = Math.max(0, b.x); x < Math.min(BANNER_W, b.x + b.w); x += 0.5) { h[bin(lum(x, y))]++; m++; }
      }
    }
    if (m) regions.push({ id, role: bs[0].role, p05: pct(h, m, 0.05), p50: pct(h, m, 0.5), p95: pct(h, m, 0.95) });
  }

  // Inside each profile-photo circle (on-canvas part).
  const zones: ZoneLight[] = [];
  // Physical pixels: RTL banners have their profile photo bottom-RIGHT.
  for (const z of hiddenZones(dir)) {
    if (z.shape !== "circle") continue;
    const h = new Uint32Array(BINS);
    let m = 0, s = 0, max = 0;
    for (let y = Math.max(0, Math.floor(z.cy - z.r)); y < Math.min(BANNER_H, z.cy + z.r); y++) {
      for (let x = Math.max(0, Math.floor(z.cx - z.r)); x < Math.min(BANNER_W, z.cx + z.r); x++) {
        if (Math.hypot(x + 0.5 - z.cx, y + 0.5 - z.cy) > z.r) continue;
        const l = lum(x + 0.5, y + 0.5);
        h[bin(l)]++; s += l; m++; max = Math.max(max, l);
      }
    }
    zones.push({ id: z.id, mean: m ? s / m : 0, p90: m ? pct(h, m, 0.9) : 0, max });
  }

  return { v: LIGHT_STATS_VERSION, peak: pct(all, n, 0.995), mean: sum / n, p50: pct(all, n, 0.5), p95: pct(all, n, 0.95), regions, zones };
}
