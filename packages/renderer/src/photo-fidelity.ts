/**
 * Photo-fidelity test (CLAUDE.md "Photo fidelity", hard rule): the person in every exported banner
 * must be the original cutout, untouched.
 *
 *   services/vision: .venv/bin/python -I tests/photo_fidelity_cutouts.py   (step 1: the 4 cutouts)
 *   pnpm --filter @banner/renderer test:photo-fidelity [-- --only midnight-glow,clean-light]
 *
 * For every style pack × layout (Classic, Spotlight) × test portrait (light skin, dark skin, curly
 * hair, glasses) it renders the banner, then renders the cutout ALONE at the same place and scale in
 * the same browser, and compares the two inside the subject (alpha = 255, 3 px from the edge):
 * SSIM ≥ 0.98 and mean ΔE2000 < 2, else exit 1. Sheets (original / export / difference ×10) go to
 * out/photo-fidelity/<portrait>--<style>--<layout>.png, results to out/photo-fidelity/results.json.
 * Uses BASE_URL (default http://localhost:3000) like every renderer command.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { BANNER_H, BANNER_W, BannerSpec, personBox, RENDER_SCALE, STYLE_PACKS, testSpecs, type BannerSpecInput } from "@banner/templates";
import { maskedSsim, meanDeltaE, opaqueInterior, type Rgba } from "./fidelity";
import { OUT_DIR, REPO_ROOT } from "./paths";
import { Renderer } from "./renderer";

const SSIM_MIN = 0.98;
const DE_MAX = 2;
const LAYOUTS = ["text-right-photo-left", "photo-right"] as const;

const argv = process.argv.slice(2);
const opt = (name: string) => { const i = argv.indexOf(`--${name}`); return i > -1 ? argv[i + 1] : undefined; };
const only = opt("only")?.split(",").filter(Boolean);

const outDir = join(OUT_DIR, "photo-fidelity");
const cutDir = join(outDir, "cutouts");
if (!existsSync(cutDir) || !readdirSync(cutDir).some((f) => f.endsWith(".png"))) {
  console.error(`No test cutouts in ${cutDir}. Run services/vision tests/photo_fidelity_cutouts.py first.`);
  process.exit(1);
}
const assetDir = join(REPO_ROOT, "apps/web/public/test-assets/local/fidelity");
mkdirSync(assetDir, { recursive: true });

const renderer = new Renderer();
const base = renderer.baseUrl.replace(/\/$/, "");
const portraits = readdirSync(cutDir).filter((f) => f.endsWith(".png")).map((f) => {
  const name = f.replace(/\.png$/, "");
  const bytes = readFileSync(join(cutDir, f));
  copyFileSync(join(cutDir, f), join(assetDir, f));
  const v = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
  const { canvas } = JSON.parse(readFileSync(join(cutDir, `${name}.json`), "utf8"));
  return { name, url: `${base}/test-assets/local/fidelity/${f}?v=${v}`, canvas };
});

const decode = (buf: Buffer): Rgba => { const p = PNG.sync.read(buf); return { width: p.width, height: p.height, data: p.data }; };

/** Crop [x0,y0,x1,y1) of an RGBA image. */
function crop(img: Rgba, x0: number, y0: number, x1: number, y1: number): Rgba {
  const w = x1 - x0, h = y1 - y0;
  const data = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) img.data.subarray(((y0 + y) * img.width + x0) * 4, ((y0 + y) * img.width + x1) * 4).forEach((v, i) => { data[y * w * 4 + i] = v; });
  return { width: w, height: h, data };
}

function heat(v: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, v));
  return [Math.round(255 * Math.min(1, t * 2)), Math.round(255 * Math.max(0, t * 2 - 1)), Math.round(80 * (1 - t))];
}

/** original (cutout over neutral grey) | export | |difference| ×10 (dimmed outside the judged mask). */
function sheet(ref: Rgba, got: Rgba, mask: Uint8Array): Buffer {
  const { width: w, height: h } = ref;
  const gap = 16;
  const out = new PNG({ width: w * 3 + gap * 2, height: h });
  out.data.fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const a = ref.data[i + 3] / 255;
    const put = (col: number, rgb: number[]) => { const o = (y * out.width + col * (w + gap) + x) * 4; out.data[o] = rgb[0]; out.data[o + 1] = rgb[1]; out.data[o + 2] = rgb[2]; out.data[o + 3] = 255; };
    put(0, [0, 1, 2].map((c) => Math.round(ref.data[i + c] * a + 128 * (1 - a))));
    put(1, [got.data[i], got.data[i + 1], got.data[i + 2]]);
    const d = Math.max(...[0, 1, 2].map((c) => Math.abs(ref.data[i + c] - got.data[i + c])));
    const hc = heat((d * 10) / 255);
    put(2, mask[y * w + x] ? hc : hc.map((v) => Math.round(v * 0.25)));
  }
  return PNG.sync.write(out);
}

type Row = { portrait: string; style: string; layout: string; ssim: number; deltaE: number; pass: boolean; pixels: number };
const rows: Row[] = [];
const browser = await chromium.launch();
const refPage = await browser.newPage({ viewport: { width: BANNER_W, height: BANNER_H }, deviceScaleFactor: RENDER_SCALE });

try {
  const styles = STYLE_PACKS.filter((p) => !only || only.includes(p.id));
  const total = styles.length * LAYOUTS.length * portraits.length;
  let n = 0;
  for (const pack of styles) for (const layout of LAYOUTS) for (const pt of portraits) {
    n++;
    const input: BannerSpecInput = {
      ...testSpecs.default, style: pack.id, layout,
      photo: { id: `fidelity-${pt.name}`, files: { cutout: pt.url }, canvas: pt.canvas },
    };
    const spec = BannerSpec.parse(input);
    const box = personBox(spec)!;
    const tag = `${pt.name}--${pack.id}--${layout === "photo-right" ? "spotlight" : "classic"}`;
    const exportPath = join(outDir, "renders", `${tag}.png`);
    mkdirSync(join(outDir, "renders"), { recursive: true });
    await renderer.render(input, { outPath: exportPath });

    // The original cutout alone, same box, same browser resampling, transparent page.
    await refPage.setContent(`<!doctype html><html><body style="margin:0;background:transparent">
      <img id="p" src="${pt.url}" style="position:absolute;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px"></body></html>`);
    await refPage.waitForFunction(() => { const i = document.getElementById("p") as HTMLImageElement; return i.complete && i.naturalWidth > 0; });
    const refFull = decode(await refPage.screenshot({ omitBackground: true }));
    const gotFull = decode(readFileSync(exportPath));

    // Judge inside the person's box (clipped to the canvas), interior opaque pixels only.
    const s = RENDER_SCALE;
    const x0 = Math.max(0, Math.floor(box.left * s)), y0 = Math.max(0, Math.floor(box.top * s));
    const x1 = Math.min(refFull.width, Math.ceil((box.left + box.width) * s)), y1 = Math.min(refFull.height, Math.ceil((box.top + box.height) * s));
    const ref = crop(refFull, x0, y0, x1, y1), got = crop(gotFull, x0, y0, x1, y1);
    const mask = opaqueInterior(ref, 3);
    const pixels = mask.reduce((a, v) => a + v, 0);
    const ssim = maskedSsim(ref, got, mask);
    const { mean: deltaE } = meanDeltaE(ref, got, mask);
    const pass = pixels > 1000 && ssim >= SSIM_MIN && deltaE < DE_MAX;
    rows.push({ portrait: pt.name, style: pack.id, layout, ssim: +ssim.toFixed(4), deltaE: +deltaE.toFixed(3), pass, pixels });
    writeFileSync(join(outDir, `${tag}.png`), sheet(ref, got, mask));
    console.log(`${pass ? "ok  " : "FAIL"} ${String(n).padStart(3)}/${total} ${tag.padEnd(48)} SSIM ${ssim.toFixed(4)}  ΔE2000 ${deltaE.toFixed(2)}  (${pixels} px)`);
  }
} finally {
  await browser.close();
  await renderer.close();
}

writeFileSync(join(outDir, "results.json"), JSON.stringify(rows, null, 2));
const bad = rows.filter((r) => !r.pass);
const worst = rows.reduce((w, r) => (r.ssim < w.ssim ? r : w), rows[0]);
console.log(bad.length
  ? `\n✗ ${bad.length}/${rows.length} renders changed the person`
  : `\n✓ the person is untouched in all ${rows.length} renders (lowest SSIM ${worst?.ssim} on ${worst?.portrait}/${worst?.style}; max ΔE2000 ${Math.max(...rows.map((r) => r.deltaE)).toFixed(2)})`);
process.exitCode = bad.length ? 1 : 0;
