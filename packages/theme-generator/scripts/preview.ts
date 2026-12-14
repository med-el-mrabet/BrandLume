/**
 * Renders every sample brand × preset at 2× to out/themes/<brand>--<style>.png, plus a full-page
 * screenshot of the /themes preview page (out/themes/_overview.png). `pnpm themes:preview`
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { testSpecs, themes } from "@banner/templates";
import { Renderer } from "@banner/renderer";
import { generateTheme, sampleBrands } from "../src/index";

const OUT = join(import.meta.dirname, "../../../out/themes");
mkdirSync(OUT, { recursive: true });
const PRESETS = ["midnight-glow", "gold-prestige"];
const SPECS = { default: testSpecs.default, long: testSpecs.long };

const renderer = new Renderer();
try {
  for (const style of PRESETS) {
    const r = await renderer.render({ ...testSpecs.default, style }, { outPath: join(OUT, `_original--${style}.png`) });
    console.log(r.path);
    for (const b of sampleBrands) {
      const g = generateTheme(themes[style], b.colors);
      for (const [name, spec] of Object.entries(SPECS)) {
        const out = join(OUT, `${b.id}--${style}${name === "default" ? "" : `--${name}`}.png`);
        const res = await renderer.render({ ...spec, style, palette: g.tokens }, { outPath: out });
        console.log(`${res.cached ? "cache " : "render"}  ${out}  (${g.mode}, AA ${g.checks.every((c) => c.pass) ? "pass" : "FAIL"})`);
      }
    }
  }

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto(`${renderer.baseUrl}/themes`, { waitUntil: "load" });
  // Wait until every iframe's banner reports ready (fonts loaded, headline fitted).
  await page.waitForFunction(() => Array.from(document.querySelectorAll("iframe")).every(
    (f) => f.contentDocument?.querySelector('[data-ready="true"]')), null, { timeout: 120_000 });
  await page.screenshot({ path: join(OUT, "_overview.png"), fullPage: true });
  console.log(join(OUT, "_overview.png"));
  await browser.close();
} finally {
  await renderer.close();
}
