/**
 * Art director for kit items: scores every rendered item 0–10 from measured boxes + real pixels.
 * The kit builder regenerates (next `attempt`) any item below ITEM_PASS_SCORE.
 */
import type { Page } from "playwright";
import { PNG } from "pngjs";
import { HIDDEN_ZONES, VIDEO_CLEAR_ZONE, intrusionDepth } from "@banner/templates";

export const ITEM_PASS_SCORE = 7;
/** Any of these at 0 caps the item below the pass mark, whatever the other criteria say. */
const HARD = new Set(["fit", "bounds", "safe-zone", "person-zone"]);
const HARD_CAP = 6;

export type ItemBox = {
  id: string; role: string; kind: "text" | "box"; text: string;
  x: number; y: number; w: number; h: number;
  fontSize?: number;
  /** Measured luminance contrast inside the box (p95 vs p5), text boxes only. */
  contrast?: number;
};
export type ItemMeasure = { width: number; height: number; overflow: boolean; accents: number; boxes: ItemBox[] };
export type ItemCriterion = { id: string; score: number; weight: number; summary: string };
export type ItemReview = { score: number; pass: boolean; criteria: ItemCriterion[] };

/** Smallest readable type (CSS px) per item family, at the size people actually see it. */
const MIN_FONT: Record<string, number> = { featured: 13, post: 19, video: 20, email: 12, banner: 12, profile: 0 };
const family = (item: string) => item.split("-")[0];

export async function measureItem(page: Page, png: Buffer): Promise<ItemMeasure> {
  const m = await page.locator('[data-ready="true"]').first().evaluate((root: HTMLElement) => {
    const o = root.getBoundingClientRect();
    const boxes: ItemBox[] = [];
    const n: Record<string, number> = {};
    root.querySelectorAll<HTMLElement>("[data-qa]").forEach((el) => {
      const role = el.dataset.qa!;
      const kind = el.dataset.qaKind === "text" ? "text" : "box";
      const id = `${role}#${(n[role] = (n[role] ?? 0) + 1)}`;
      let rects: DOMRect[];
      if (kind === "text") { const r = document.createRange(); r.selectNodeContents(el); rects = Array.from(r.getClientRects()); }
      else rects = [el.getBoundingClientRect()];
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
      const fontSize = kind === "text" ? parseFloat(getComputedStyle(el).fontSize) : undefined;
      for (const r of rects) {
        if (r.width < 0.5 || r.height < 0.5) continue;
        boxes.push({ id, role, kind, text, fontSize, x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
      }
    });
    return { width: o.width, height: o.height, overflow: root.dataset.overflow === "true", accents: root.querySelectorAll("[data-accent]").length, boxes };
  });
  const img = PNG.sync.read(png);
  const sx = img.width / m.width;
  // Contrast per ELEMENT over all its line boxes (a lone space's box holds no glyph pixels).
  const byId = new Map<string, ItemBox[]>();
  for (const b of m.boxes) if (b.kind === "text") byId.set(b.id, [...(byId.get(b.id) ?? []), b]);
  for (const boxes of byId.values()) {
    const ratio = boxContrast(img, boxes, sx);
    for (const b of boxes) b.contrast = ratio;
  }
  return m;
}

/** Luminance spread inside a text box: (p95 + .05) / (p5 + .05). Text on a busy light reads low. */
function boxContrast(img: PNG, boxes: ItemBox[], s: number): number {
  const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L: number[] = [];
  for (const b of boxes) {
  const x0 = Math.max(0, Math.floor(b.x * s)), x1 = Math.min(img.width, Math.ceil((b.x + b.w) * s));
  const y0 = Math.max(0, Math.floor(b.y * s)), y1 = Math.min(img.height, Math.ceil((b.y + b.h) * s));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * img.width + x) * 4;
    if (img.data[i + 3] < 128) continue;
    L.push(0.2126 * lin(img.data[i]) + 0.7152 * lin(img.data[i + 1]) + 0.0722 * lin(img.data[i + 2]));
  }
  }
  if (L.length < 10) return 21;
  L.sort((a, z) => a - z);
  const q = (p: number) => L[Math.min(L.length - 1, Math.floor(p * L.length))];
  return +((q(0.95) + 0.05) / (q(0.05) + 0.05)).toFixed(2);
}

const overlap = (a: ItemBox, b: ItemBox) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export function scoreItem(item: string, m: ItemMeasure): ItemReview {
  const fam = family(item);
  const text = m.boxes.filter((b) => b.kind === "text");
  const crit: ItemCriterion[] = [];
  const add = (id: string, score: number, weight: number, summary: string) =>
    crit.push({ id, score: Math.max(0, Math.min(10, score)), weight, summary });

  add("fit", m.overflow ? 0 : 10, 3, m.overflow ? "text did not fit at its minimum size" : "all text fits");

  const margin = Math.min(m.width, m.height) * 0.03;
  let off = 0, tight = 0;
  for (const b of m.boxes) {
    const out = Math.max(-b.x, -b.y, b.x + b.w - m.width, b.y + b.h - m.height);
    if (out > 1) off++;
    else if (Math.min(b.x, b.y, m.width - b.x - b.w, m.height - b.y - b.h) < margin) tight++;
  }
  add("bounds", off ? 0 : 10 - 2 * tight, 3, `${off} off-canvas, ${tight} inside the ${Math.round(margin)} px margin`);

  let hits = 0;
  for (let i = 0; i < text.length; i++) for (let j = i + 1; j < text.length; j++) {
    if (text[i].id !== text[j].id && overlap(text[i], text[j]) > 4) hits++;
  }
  add("overlap", 10 - 4 * hits, 2, `${hits} overlapping text pair(s)`);

  const min = MIN_FONT[fam] ?? 12;
  const small = new Set(text.filter((b) => (b.fontSize ?? 99) < min).map((b) => b.id));
  const low = new Set(text.filter((b) => (b.contrast ?? 21) < 3).map((b) => b.id));
  add("legibility", 10 - 3 * small.size - 3 * low.size, 2,
    `${small.size} below ${min}px, ${low.size} low-contrast${low.size ? ` (${[...low].join(", ")})` : ""}`);

  const sizes = text.map((b) => b.fontSize ?? 0).filter(Boolean);
  if (sizes.length > 1) {
    const r = Math.max(...sizes) / Math.min(...sizes);
    add("hierarchy", r >= 1.5 ? 10 : 6, 1, `largest/smallest type ${r.toFixed(1)}×`);
  }
  add("one-accent", m.accents <= 1 ? 10 : 4, 1, `${m.accents} accent word(s)`);

  if (item === "banner") {
    const bad = m.boxes.filter((b) => HIDDEN_ZONES.some((z) => intrusionDepth(b, z) > 1)).length;
    add("safe-zone", bad ? 0 : 10, 3, `${bad} element(s) under the profile photo / mobile crop`);
  }
  if (item === "video-background") {
    const z = VIDEO_CLEAR_ZONE;
    const bad = m.boxes.filter((b) => overlap(b, { ...b, x: z.x, y: z.y, w: z.w, h: z.h }) > 0).length;
    add("person-zone", bad ? 0 : 10, 3, `${bad} element(s) where the person sits`);
  }

  const w = crit.reduce((t, c) => t + c.weight, 0);
  let score = Math.round((crit.reduce((t, c) => t + c.score * c.weight, 0) / w) * 10) / 10;
  // Hard rules can't be averaged away: overflowing text, off-canvas, safe zone, person zone.
  if (crit.some((c) => HARD.has(c.id) && c.score === 0)) score = Math.min(score, HARD_CAP);
  return { score, pass: score >= ITEM_PASS_SCORE, criteria: crit };
}
