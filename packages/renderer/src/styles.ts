/**
 * Style-pack QA.
 *   pnpm test:styles  [-- --only midnight-glow,clean-light]
 *     The test matrix (templates/src/style-matrix.ts): every style × palette (+ brand) × layout ×
 *     3 profiles must pass every hard art-director criterion. PNG + review per job in
 *     out/styles/matrix/, summary out/styles/matrix.json. Exit 1 on any failure.
 *   pnpm styles:grid  [-- --only <ids>] [--photo <cutout.png>] [--seed <n>]
 *     Review grid per style → out/styles/<id>.png: rows = palettes (+ brand), columns = layouts,
 *     with a realistic profile. `--photo` = a real cutout (copied to the web app's gitignored
 *     public/test-assets/local/); default = the committed silhouette.
 * Uses BASE_URL (default http://localhost:3000) like every renderer command.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { BannerSpec, STYLE_PACKS, styleMatrix, MATRIX_BRAND, USER_LAYOUTS, type BannerSpecInput } from "@banner/templates";
import { OUT_DIR, REPO_ROOT } from "./paths";
import { Renderer } from "./renderer";

const argv = process.argv.slice(2);
const mode = argv[0] === "grid" ? "grid" : "test";
const opt = (name: string) => { const i = argv.indexOf(`--${name}`); return i > -1 ? argv[i + 1] : undefined; };
const only = opt("only")?.split(",").filter(Boolean);
const outDir = join(OUT_DIR, "styles");
mkdirSync(join(outDir, "matrix"), { recursive: true });

const renderer = new Renderer();
const base = renderer.baseUrl.replace(/\/$/, "");
const silhouette = `${base}/test-assets/silhouette.svg`;

try {
  process.exitCode = mode === "grid" ? await grids() : await matrix();
} finally {
  await renderer.close();
}

async function matrix(): Promise<number> {
  const jobs = styleMatrix(silhouette, only);
  const rows: { id: string; pass: boolean; failed: string[]; notes: string[] }[] = [];
  let i = 0;
  for (const job of jobs) {
    i++;
    const file = join(outDir, "matrix", `${job.id}.png`);
    const r = await renderer.render(job.spec, { outPath: file });
    const failed = r.review.criteria.filter((c) => !c.soft && !c.pass);
    const fit = r.review.criteria.find((c) => c.id === "text-fit");
    const contrast = r.review.criteria.find((c) => c.id === "light-contrast");
    rows.push({ id: job.id, pass: !failed.length, failed: failed.map((c) => `${c.id}: ${c.summary}`), notes: [contrast?.summary ?? "", fit?.summary ?? ""] });
    console.log(`${failed.length ? "FAIL" : "ok  "} ${String(i).padStart(3)}/${jobs.length} ${r.cached ? "(cache) " : ""}${job.id}` +
      (failed.length ? `\n       ${failed.map((c) => `✗ ${c.id}: ${c.summary}`).join("\n       ")}` : ""));
    if (failed.length) writeFileSync(file.replace(/\.png$/, ".review.json"), JSON.stringify(r.review, null, 2));
  }
  writeFileSync(join(outDir, "matrix.json"), JSON.stringify(rows, null, 2));
  const bad = rows.filter((r) => !r.pass);
  console.log(bad.length ? `\n✗ ${bad.length}/${rows.length} matrix job(s) failed` : `\n✓ all ${rows.length} matrix jobs pass`);
  return bad.length ? 1 : 0;
}

/** Realistic review profile (photo, role pill + avatars, chips, stats, CTA). */
function reviewProfile(photo: BannerSpecInput["photo"]): BannerSpecInput {
  return {
    style: "midnight-glow",
    eyebrow: "Growth & Revenue Advisor",
    headline: [{ t: "Turn your pipeline into" }, { t: "predictable", accent: true }, { t: "revenue." }],
    subline: "I help B2B teams build outbound systems that book qualified calls every week.",
    chips: ["Outbound", "RevOps", "CRM"],
    avatars: { count: 80, label: "clients supported" },
    stats: [{ value: "3×", label: "pipeline" }],
    quote: "No fluff, just systems that work.",
    cta: "Book a call",
    photo,
  };
}

async function grids(): Promise<number> {
  let photo = silhouette;
  const src = opt("photo");
  if (src) {
    const dir = join(REPO_ROOT, "apps/web/public/test-assets/local");
    mkdirSync(dir, { recursive: true });
    copyFileSync(src, join(dir, basename(src)));
    photo = `${base}/test-assets/local/${basename(src)}`;
  }
  const seed = opt("seed") ? Number(opt("seed")) : undefined;
  // --vision <photo>: process the photo through services/vision PER STYLE (cutout + that style's
  // grade + rim light), exactly like the product does, instead of one plain cutout for all.
  const visionSrc = opt("vision");
  const visionUrl = (process.env.VISION_URL ?? "http://localhost:8100").replace(/\/$/, "");
  let failures = 0;
  for (const pack of STYLE_PACKS) {
    if (only?.length && !only.includes(pack.id)) continue;
    let packPhoto: BannerSpecInput["photo"] = photo;
    if (visionSrc) {
      const form = new FormData();
      form.set("photo", new Blob([readFileSync(visionSrc)]), basename(visionSrc));
      form.set("style", pack.id);
      const res = await fetch(`${visionUrl}/process-photo`, { method: "POST", body: form });
      if (!res.ok) throw new Error(`vision ${res.status}: ${await res.text()}`);
      packPhoto = (await res.json()) as BannerSpecInput["photo"];
      console.log(`photo processed for ${pack.id}`);
    }
    const palettes = [...pack.palettes.map((p) => ({ id: p.id, name: p.name.en })), { id: "brand", name: `Brand colours (${MATRIX_BRAND.palette.base} / ${MATRIX_BRAND.palette.accent})` }];
    const tiles: { file: string; label: string; pass: boolean }[][] = [];
    for (const pal of palettes) {
      const row: { file: string; label: string; pass: boolean }[] = [];
      for (const layout of USER_LAYOUTS) {
        const spec = BannerSpec.parse({
          ...reviewProfile(packPhoto), style: pack.id, layout, palette: pal.id, lightSeed: seed,
          ...(pal.id === "brand" ? { brand: MATRIX_BRAND } : {}),
        });
        const file = join(outDir, "tiles", `${pack.id}--${pal.id}--${layout}.png`);
        mkdirSync(join(outDir, "tiles"), { recursive: true });
        const r = await renderer.render(spec, { outPath: file });
        const failed = r.review.criteria.filter((c) => !c.soft && !c.pass);
        if (failed.length) failures++;
        const contrast = r.review.criteria.find((c) => c.id === "light-contrast")?.summary ?? "";
        row.push({ file, pass: !failed.length, label: `${pal.name} · ${layout}${failed.length ? ` · ✗ ${failed.map((c) => c.id).join(", ")}` : ""} · ${contrast}` });
        console.log(`${failed.length ? "FAIL" : "ok  "} ${pack.id} ${pal.id} ${layout}${failed.length ? `  ${failed.map((c) => `${c.id}: ${c.summary}`).join(" · ")}` : ""}`);
      }
      tiles.push(row);
    }
    await sheet(pack.id, `${pack.name} — palettes × layouts`, tiles);
  }
  return failures ? 1 : 0;
}

async function sheet(id: string, title: string, rows: { file: string; label: string; pass: boolean }[][]) {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0b0d12;color:#c9d0dc;font:12px/1.4 system-ui,sans-serif}
    h1{font-size:20px;color:#fff;margin:0 0 16px} .g{display:grid;grid-template-columns:repeat(3,792px);gap:14px 18px}
    figure{margin:0} img{width:792px;height:198px;display:block;border-radius:4px}
    figcaption{margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:792px} .bad{color:#ff6b6b}
  </style><h1>${esc(title)}</h1><div class="g">${rows.flat().map((t) => `
    <figure><img src="${pathToFileURL(t.file).href}"><figcaption class="${t.pass ? "" : "bad"}">${esc(t.label)}</figcaption></figure>`).join("")}</div>`;
  const htmlPath = join(outDir, `${id}.html`);
  writeFileSync(htmlPath, html);
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 2460, height: 900 }, deviceScaleFactor: 1 });
    await p.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await p.screenshot({ path: join(outDir, `${id}.png`), fullPage: true });
  } finally {
    await b.close();
  }
  console.log(`grid → ${join(outDir, `${id}.png`)}`);
}
