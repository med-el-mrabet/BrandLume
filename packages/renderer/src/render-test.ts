/**
 * Renders every test spec × every style to <repo>/out, the same profile in every language
 * (i18nTestSpecs) to <repo>/out/i18n, plus the deliberately broken fixtures, and checks the art
 * director's verdict: good specs must pass, broken specs must be flagged.
 * Writes `<name>.review.json` next to each PNG. Exit 1 on any unexpected verdict.
 * `pnpm render:test [--debug]`
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { brokenTestSpecs, i18nTestSpecs, testSpecs, themes, type BannerSpecInput } from "@banner/templates";
import { OUT_DIR } from "./paths";
import { Renderer } from "./renderer";

const debug = process.argv.includes("--debug");
const renderer = new Renderer();
const jobs: { name: string; spec: BannerSpecInput; expectPass: boolean }[] = [];
for (const style of Object.keys(themes)) {
  for (const [name, spec] of Object.entries(testSpecs)) jobs.push({ name: `${style}--${name}`, spec: { ...spec, style }, expectPass: true });
  for (const [lang, specs] of Object.entries(i18nTestSpecs)) {
    for (const [name, spec] of Object.entries(specs)) jobs.push({ name: `i18n/${style}--${name}--${lang}`, spec: { ...spec, style }, expectPass: true });
  }
  for (const [name, spec] of Object.entries(brokenTestSpecs)) jobs.push({ name: `${style}--${name}`, spec: { ...spec, style }, expectPass: false });
}

let unexpected = 0;
try {
  for (const job of jobs) {
    const base = join(OUT_DIR, `${job.name}${debug ? "--debug" : ""}`);
    const r = await renderer.render(job.spec, { outPath: `${base}.png`, debug });
    writeFileSync(`${base}.review.json`, JSON.stringify(r.review, null, 2));
    const ok = r.review.pass === job.expectPass;
    if (!ok) unexpected++;
    const lines = r.review.criteria.map((c) => `        ${c.id} ${c.pass ? "PASS" : "FAIL"} (${c.score}) — ${c.summary}`);
    console.log(
      `${r.cached ? "cache " : "render"}  ${r.hash.slice(0, 12)}  ${base}.png\n${lines.join("\n")}` +
      `${job.expectPass ? "" : "  [expected FAIL]"}${ok ? "" : "  ✗ UNEXPECTED"}`,
    );
  }
} finally {
  await renderer.close();
}
console.log(unexpected ? `\n✗ ${unexpected} unexpected verdict(s)` : `\n✓ all ${jobs.length} verdicts as expected`);
process.exitCode = unexpected ? 1 : 0;
