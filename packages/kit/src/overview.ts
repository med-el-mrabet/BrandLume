import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { ITEM_PASS_SCORE } from "@banner/renderer";
import { KIT_ITEMS, type KitItemId, type KitSpec, type Theme } from "@banner/templates";
import type { KitItemResult } from "./build";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

async function thumb(file: string, width: number): Promise<string> {
  const buf = await sharp(readFileSync(file)).resize({ width: Math.round(width * 2) }).jpeg({ quality: 82 }).toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

/** One A4-landscape page: every item at a glance, its art-director score, palette and fonts. */
export async function overviewHtml(spec: KitSpec, theme: Theme, items: KitItemResult[], dir: string): Promise<string> {
  const c = theme.colors;
  const by = new Map(items.map((i) => [i.item, i]));
  const tile = async (id: KitItemId, width: number, extra = "") => {
    const it = by.get(id);
    if (!it) return "";
    const { w, h } = KIT_ITEMS[id];
    const height = Math.round((width * h) / w);
    const badge = `<b class="${it.pass ? "ok" : "bad"}">${it.score.toFixed(1)}</b>`;
    const src = id === "email-signature" ? await thumbPng(join(dir, it.file), width) : await thumb(join(dir, it.file), width);
    return `<figure style="width:${width}px"><img src="${src}" style="width:${width}px;height:${height}px;${extra}">` +
      `<figcaption><span>${esc(KIT_ITEMS[id].label)} · ${w}×${h}</span>${badge}</figcaption></figure>`;
  };
  const swatches = (["bgDeep", "bgMid", "glow", "streak", "accent", "accentLight"] as const).map((k) => {
    const v = k === "bgDeep" ? c.baseFrom : k === "bgMid" ? c.baseTo : (c as Record<string, string>)[k];
    return `<i style="background:${v}" title="${k}"></i>`;
  }).join("");
  const passed = items.filter((i) => i.pass).length;
  const regen = items.filter((i) => i.attempts.length > 1).length;

  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Instrument+Serif:ital@1&display=block" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 0 }
* { box-sizing: border-box; margin: 0 }
html, body { width: 1123px; height: 794px; overflow: hidden }
body { font-family: Geist, system-ui, sans-serif; color: ${c.text}; padding: 26px 28px;
  background: radial-gradient(900px 500px at 85% -10%, ${c.glow}55, transparent 70%), linear-gradient(115deg, ${c.baseFrom}, ${c.baseTo});
  -webkit-print-color-adjust: exact; print-color-adjust: exact }
header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 16px }
h1 { font-size: 26px; font-weight: 650; letter-spacing: -0.03em }
h1 em { font-family: "Instrument Serif", Georgia, serif; font-weight: 400; font-size: 1.12em; color: ${c.accentLight} }
.sub { font-size: 12px; color: ${c.textMuted}; margin-top: 4px; letter-spacing: .01em }
.meta { display: flex; gap: 18px; align-items: center; font-size: 11px; color: ${c.textSubtle} }
.sw { display: flex; gap: 4px } .sw i { width: 16px; height: 16px; border-radius: 4px; display: block; box-shadow: 0 0 0 1px rgba(255,255,255,.15) }
.row { display: flex; gap: 16px; margin-bottom: 12px; align-items: flex-start }
figure img { display: block; border-radius: 6px; box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 10px 30px -12px rgba(0,0,0,.6) }
figcaption { display: flex; justify-content: space-between; align-items: center; font-size: 10px; color: ${c.textSubtle}; margin-top: 5px; gap: 6px }
figcaption b { font-size: 10px; padding: 1px 6px; border-radius: 99px; font-weight: 600 }
b.ok { background: ${c.accent}; color: ${c.onAccent} } b.bad { background: #b3261e; color: #fff }
.note { font-size: 10.5px; line-height: 1.5; color: ${c.textMuted}; width: 250px }
.note strong { color: ${c.text}; font-weight: 600 }
</style></head><body>
<header>
  <div><h1>${esc(spec.person.name)} — <em>profile kit</em></h1>
  <div class="sub">${esc(spec.person.role)}${spec.person.company ? ` · ${esc(spec.person.company)}` : ""} · style ${esc(theme.name)}${spec.palette ? " (brand colours)" : ""} · seed ${spec.seed}</div></div>
  <div class="meta"><div class="sw">${swatches}</div><span>Geist + <span style="font-family:'Instrument Serif';font-style:italic;font-size:14px;color:${c.accentLight}">Instrument Serif</span></span></div>
</header>
<div class="row">${await tile("banner", 600)}${await tile("profile-800", 155, "border-radius:50%")}${await tile("video-background", 276)}</div>
<div class="row">${await tile("featured-book-call", 254)}${await tile("featured-website", 254)}${await tile("featured-testimonial", 254)}${await tile("featured-guide", 254)}</div>
<div class="row">${await tile("post-quote", 196)}${await tile("post-announcement", 196)}
  <div style="display:flex;flex-direction:column;gap:14px">${await tile("email-signature", 380)}
  <p class="note"><strong>${passed}/${items.length} items pass</strong> the art director (≥ ${ITEM_PASS_SCORE}/10: fit, margins, overlap, legibility &amp; measured contrast, hierarchy, one accent${regen ? `; ${regen} regenerated` : ""}).<br>
  All files are 2× PNG. The email signature is also email-safe HTML (email-signature.html + email-signature-photo.png). Testimonials are only ever the user's own text.</p></div>
</div>
</body></html>`;
}

async function thumbPng(file: string, width: number) {
  const buf = await sharp(readFileSync(file)).resize({ width: Math.round(width * 2) }).png().toBuffer();
  return `data:image/png;base64,${buf.toString("base64")}`;
}

export async function renderOverview(html: string, pdfPath: string, pngPath: string) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1123, height: 794 }, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: pngPath });
    await page.pdf({ path: pdfPath, width: "1123px", height: "794px", printBackground: true, pageRanges: "1" });
  } finally {
    await browser.close();
  }
}
