/**
 * Builds full kits for the two invented sample profiles → out/kits/<id>/ (+ ZIP, PDF),
 * then out/kits/side-by-side.png: every item of both kits next to each other for review.
 *   VISION_URL     photo pipeline (default http://localhost:8100)
 *   PHOTO_DIR      test photos (default services/vision/test_photos)
 */
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { chromium } from "playwright";
import sharp from "sharp";
import { OUT_DIR, REPO_ROOT, Renderer } from "@banner/renderer";
import { KIT_ITEMS, type KitItemId } from "@banner/templates";
import { buildKit, sampleProfiles, type KitResult } from "../src/index";

const here = join(import.meta.dirname, "..");
const photoDir = process.env.PHOTO_DIR ?? join(REPO_ROOT, "services/vision/test_photos");

// Fixture websites for the invented `.example` domains.
const server = createServer((req, res) => {
  const host = (req.headers.host ?? "").split(":")[0];
  const p = sampleProfiles.find((s) => new URL(s.spec.person.website!).hostname === host);
  if (!p || (req.url !== "/" && req.url !== "/index.html")) { res.statusCode = 404; return res.end(); }
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.end(readFileSync(join(here, p.site, "index.html")));
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const port = (server.address() as AddressInfo).port;
const hostMap = Object.fromEntries(sampleProfiles.map((s) => [new URL(s.spec.person.website!).hostname, `127.0.0.1:${port}`]));

const renderer = new Renderer();
const results: KitResult[] = [];
try {
  for (const s of sampleProfiles) {
    const photo = join(photoDir, s.photo);
    console.log(`\n== ${s.spec.person.name} (${s.spec.style}) ==`);
    results.push(await buildKit(s.spec, {
      outDir: join(OUT_DIR, "kits", s.id), renderer, allowPrivateHosts: true, hostMap,
      photoFile: existsSync(photo) ? photo : undefined,
    }));
  }
  // Regenerate check: overfull copy must fail attempt 0 and be rescued by a simpler attempt.
  console.log("\n== regenerate check (overfull copy) ==");
  const base = sampleProfiles[0].spec;
  const stress = await buildKit({
    ...base, photo: results[0].spec.photo,
    bookCall: { ...base.bookCall!, headline: [
      { t: "Let's untangle your entire modern" }, { t: "data", accent: true },
      { t: "stack, from ingestion and dbt models to the executive dashboards your board reads" },
    ], subline: "Bring one dashboard nobody trusts; we fix it together, live, in thirty minutes." },
  }, { outDir: join(OUT_DIR, "kits", "_regenerate-check"), renderer, only: ["featured-book-call"] });
  const it = stress.items[0];
  if (!(it.attempts.length > 1 && it.attempts[0].score < 7 && it.pass)) {
    console.log(`✗ regenerate check: attempts ${it.attempts.map((a) => a.score).join(" → ")}`);
    process.exitCode = 1;
  } else console.log(`✓ regenerated: ${it.attempts.map((a) => `attempt ${a.attempt} = ${a.score}`).join(" → ")}`);
} finally {
  await renderer.close();
  server.close();
}

// Side-by-side review sheet: one row per item, one column per kit.
const rows = (Object.keys(KIT_ITEMS) as KitItemId[]).filter((id) => results.some((r) => r.items.some((i) => i.item === id)));
const COL = 760;
const cell = async (r: KitResult, id: KitItemId) => {
  const it = r.items.find((i) => i.item === id);
  if (!it) return `<td></td>`;
  const { w, h } = KIT_ITEMS[id];
  const width = Math.min(COL, h > w ? 300 : w <= 800 ? 240 : COL);
  const buf = await sharp(readFileSync(join(r.dir, it.file))).resize({ width: width * 2 }).jpeg({ quality: 84 }).toBuffer();
  return `<td><img style="width:${width}px" src="data:image/jpeg;base64,${buf.toString("base64")}"><div>${id} · <b>${it.score.toFixed(1)}</b>${it.attempts.length > 1 ? ` (attempt ${it.attempts.at(-1)!.attempt})` : ""}</div></td>`;
};
let html = `<!doctype html><style>body{background:#e9e9ee;font:13px system-ui;margin:24px}td{vertical-align:top;padding:10px 14px}img{display:block;border-radius:6px}div{margin-top:6px;color:#444}th{text-align:left;padding:0 14px;font-size:16px}</style><table><tr>${results.map((r) => `<th>${r.spec.person.name} — ${r.spec.style}</th>`).join("")}</tr>`;
for (const id of rows) html += `<tr>${(await Promise.all(results.map((r) => cell(r, id)))).join("")}</tr>`;
html += "</table>";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: COL * 2 + 120, height: 800 } });
await page.setContent(html);
await page.screenshot({ path: join(OUT_DIR, "kits", "side-by-side.png"), fullPage: true });
await browser.close();
console.log(`\nside-by-side → ${join(OUT_DIR, "kits", "side-by-side.png")}`);
const bad = results.flatMap((r) => r.items.filter((i) => !i.pass).map((i) => `${r.spec.person.name}: ${i.item} (${i.score})`));
console.log(bad.length ? `✗ below ${7}: ${bad.join("; ")}` : "✓ every item of every kit passes the art director");
if (bad.length) process.exitCode = 1;
