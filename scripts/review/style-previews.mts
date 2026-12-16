/**
 * LinkedIn profile mockups per style (desktop + mobile, hidden zones on) for review.
 *   BASE_URL=http://localhost:3100 node scripts/review/style-previews.mts out/demo/phase-1/previews
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { STYLE_PACKS } from "../../packages/templates/styles/index.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const out = process.argv[2] ?? "out/demo/previews";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let errors = 0;
for (const pack of STYLE_PACKS) {
  for (const mode of ["desktop", "mobile"] as const) {
    const page = await browser.newPage({ viewport: mode === "desktop" ? { width: 1440, height: 1000 } : { width: 390, height: 844 }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => { errors++; console.error(pack.id, mode, e.message); });
    await page.goto(`${BASE}/preview?style=${pack.id}&mode=${mode}&zones=1`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(out, `${pack.id}--${mode}.png`), fullPage: mode === "mobile" });
    await page.close();
    console.log("✓", pack.id, mode);
  }
}
await browser.close();
process.exitCode = errors ? 1 : 0;
