#!/usr/bin/env tsx
/**
 * banner-theme <logo-file | https://site> [--style midnight-glow] [--json]
 * Prints the generated tokens (ready for spec.palette) and the contrast report.
 */
import { readFileSync } from "node:fs";
import { getTheme, themes } from "@banner/templates";
import { generateTheme, paletteFromImage, paletteFromUrl } from "./node";

const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith("--"));
const styleIdx = args.indexOf("--style");
const style = styleIdx >= 0 ? args[styleIdx + 1] : "midnight-glow";
if (!input || !themes[style]) {
  console.error(`usage: banner-theme <logo-file | https://site> [--style ${Object.keys(themes).join("|")}] [--json]`);
  process.exit(2);
}

const swatches = /^https?:\/\//.test(input)
  ? (await paletteFromUrl(input)).swatches
  : await paletteFromImage(readFileSync(input));
const g = generateTheme(getTheme(style), swatches);

if (args.includes("--json")) {
  console.log(JSON.stringify({ palette: g.tokens, mode: g.mode, primary: g.brand.primary?.hex ?? null, checks: g.checks, notes: g.notes }, null, 2));
} else {
  console.log(`style ${style} · mode ${g.mode} · primary ${g.brand.primary?.hex ?? "—"} (${g.brand.family ?? "neutral"})`);
  console.log(JSON.stringify(g.tokens, null, 2));
  for (const c of g.checks) console.log(`${c.pass ? "✓" : "✗"} ${c.token} vs ${c.against}: ${c.ratio}:1 (≥ ${c.required})`);
  for (const n of g.notes) console.log(`· ${n}`);
}
