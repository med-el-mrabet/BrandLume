/**
 * UI review screenshots: every route × desktop (1440) / mobile (390) × dark / light, full page.
 *   node apps/web/scripts/screenshots.mts <out-dir> [route ...]
 * Default routes: the landing (EN + FR) and /design. Needs the web app on BASE_URL (default :3000).
 * Fails (exit 1) on any console error or page error, so the review loop also catches runtime noise.
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const [outArg, ...routeArgs] = process.argv.slice(2);
const outDir = resolve(outArg ?? "out/ui/latest");
const routes = routeArgs.length ? routeArgs : ["/", "/fr", "/design"];
const viewports = { desktop: { width: 1440, height: 900 }, laptop: { width: 1280, height: 800 }, tablet: { width: 834, height: 1112 }, mobile: { width: 390, height: 844 } } as const;
/** 1440 + 390 in both themes (the review set); 1280 and tablet in dark only (responsive check). */
const themesFor = (vp: string) => (vp === "laptop" || vp === "tablet" ? (["dark"] as const) : themes);
const themes = ["dark", "light"] as const;

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const errors: string[] = [];
try {
  for (const route of routes) {
    for (const [vpName, vp] of Object.entries(viewports)) {
      for (const theme of themesFor(vpName)) {
        const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vpName === "mobile" ? 2 : 1 });
        await ctx.addInitScript((th) => localStorage.setItem("theme", th), theme);
        const page = await ctx.newPage();
        page.on("console", (m) => { if (m.type() === "error") errors.push(`${route} ${vpName} ${theme}: ${m.text()}`); });
        page.on("pageerror", (e) => errors.push(`${route} ${vpName} ${theme}: ${e.message}`));
        await page.goto(BASE + route, { waitUntil: "networkidle" });
        // Lazy images + entrance animations: scroll through once, then settle.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
          window.scrollTo(0, 0);
        });
        await page.waitForLoadState("networkidle");
        await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete), null, { timeout: 15000 }).catch(() => undefined);
        await page.waitForTimeout(900);
        const name = `${route.replace(/^\//, "").replace(/[/?=&]/g, "_") || "home"}--${vpName}--${theme}.png`;
        await page.screenshot({ path: join(outDir, name), fullPage: true });
        console.log(`✓ ${name}`);
        await ctx.close();
      }
    }
  }
} finally {
  await browser.close();
}
if (errors.length) {
  console.error(`\n✗ ${errors.length} console error(s):\n${[...new Set(errors)].join("\n")}`);
  process.exitCode = 1;
}
