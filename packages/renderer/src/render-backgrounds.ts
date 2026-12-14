/**
 * Seeded-lighting QA: renders N light seeds per preset (cycling the test specs so the headline
 * moves around), writes each PNG + the resolved lighting values, and composes a labelled grid.
 *   pnpm render:backgrounds [-- --count 12 --start 1]
 * Output: out/backgrounds/<preset>--seed-<n>.png, <preset>--grid.png, <preset>--seeds.json.
 * Exit 1 if any seed fails a hard art-director criterion.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { BannerSpec, resolveLighting, resolveTheme, testSpecs, themes } from "@banner/templates";
import { OUT_DIR } from "./paths";
import { Renderer } from "./renderer";

const arg = (name: string, def: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? Number(process.argv[i + 1]) : def;
};
const count = arg("count", 12);
const start = arg("start", 1);
const dir = join(OUT_DIR, "backgrounds");
mkdirSync(dir, { recursive: true });

const specNames = ["default", "long", "short"] as const;
const renderer = new Renderer();
let failures = 0;
type Row = { seed: number; spec: string; file: string; pass: boolean; notes: string[]; lighting: unknown };

try {
  for (const style of Object.keys(themes)) {
    const rows: Row[] = [];
    for (let seed = start; seed < start + count; seed++) {
      const specName = specNames[(seed - start) % specNames.length];
      const spec = BannerSpec.parse({ ...testSpecs[specName], style, lightSeed: seed });
      const file = join(dir, `${style}--seed-${seed}.png`);
      const r = await renderer.render(spec, { outPath: file });
      const hard = r.review.criteria.filter((c) => !c.soft);
      const failed = hard.filter((c) => !c.pass);
      const light = r.review.criteria.filter((c) => c.id.startsWith("light"));
      const notes = [...failed.map((c) => `✗ ${c.id}: ${c.summary}`), ...light.filter((c) => c.pass).map((c) => `${c.id}: ${c.summary}`)];
      if (failed.length) failures++;
      const lighting = resolveLighting(resolveTheme(spec).lighting, seed, { columnLeft: spec.photo ? 800 : 640 });
      rows.push({ seed, spec: specName, file, pass: failed.length === 0, notes, lighting });
      console.log(`${failed.length ? "FAIL" : "ok  "}  ${style} seed ${seed} (${specName})  ${notes.join(" | ")}`);
    }
    writeFileSync(join(dir, `${style}--seeds.json`), JSON.stringify(rows, null, 2));
    await grid(style, rows);
  }
} finally {
  await renderer.close();
}
console.log(failures ? `\n✗ ${failures} seed(s) failed` : `\n✓ all seeds pass`);
process.exitCode = failures ? 1 : 0;

/** 2-column contact sheet with seed, spec and verdict under each tile. */
async function grid(style: string, rows: Row[]) {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  const tiles = rows.map((r) => `
    <figure><img src="${pathToFileURL(r.file).href}">
      <figcaption><b class="${r.pass ? "ok" : "bad"}">seed ${r.seed}</b> · ${r.spec} · ${esc(r.notes.join(" · "))}</figcaption>
    </figure>`).join("");
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0b0d12;color:#c9d0dc;font:13px/1.4 system-ui,sans-serif}
    h1{font-size:20px;color:#fff;margin:0 0 16px} .g{display:grid;grid-template-columns:repeat(2,792px);gap:18px 20px}
    figure{margin:0} img{width:792px;height:198px;display:block;border-radius:4px}
    figcaption{margin-top:6px} .ok{color:#7be08f} .bad{color:#ff6b6b}
  </style><h1>${esc(style)} — light seeds ${rows[0].seed}–${rows.at(-1)!.seed}</h1><div class="g">${tiles}</div>`;
  const htmlPath = join(dir, `${style}--grid.html`);
  writeFileSync(htmlPath, html);
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1652, height: 800 }, deviceScaleFactor: 1 });
    await p.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await p.screenshot({ path: join(dir, `${style}--grid.png`), fullPage: true });
  } finally {
    await b.close();
  }
  console.log(`grid → ${join(dir, `${style}--grid.png`)}`);
}
