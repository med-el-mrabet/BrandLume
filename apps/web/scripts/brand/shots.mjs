#!/usr/bin/env node
/**
 * Brand review screenshots → <repo>/out/brand: header, footer, landing hero, studio bar, auth, /design Brand,
 * the favicon in a (drawn) browser tab at 1× and 2×, and the OG image, in light and dark.
 *   BASE_URL=http://localhost:3000 node apps/web/scripts/brand/shots.mjs
 * Read-only page views (no data is created).
 */
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, "..", "..");
const out = join(web, "..", "..", "out", "brand");
mkdirSync(out, { recursive: true });
const base = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

const browser = await chromium.launch();
try {
  for (const theme of ["dark", "light"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
    const page = await ctx.newPage();
    await page.goto(`${base}/en`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(out, `hero-${theme}.png`) });
    await page.locator("header").first().screenshot({ path: join(out, `header-${theme}.png`) });
    await page.locator("footer").first().scrollIntoViewIfNeeded();
    await page.locator("footer").first().screenshot({ path: join(out, `footer-${theme}.png`) });
    // Mobile: header + menu sheet.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `mobile-hero-${theme}.png`) });
    await page.getByRole("button", { name: /menu/i }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(out, `mobile-menu-${theme}.png`) });
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [name, path] of [["signin", "/en/signin"], ["studio", "/en/studio"], ["design-brand", "/en/design#brand"]]) {
      await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(400);
      if (name === "design-brand") await page.locator("#brand").screenshot({ path: join(out, `${name}-${theme}.png`) });
      else await page.screenshot({ path: join(out, `${name}-${theme}.png`) });
    }
    await ctx.close();
  }

  // Favicon in a browser tab (drawn tab strip: headless Chrome has no visible tab bar), 1× and 2×.
  const ico = `data:image/svg+xml;base64,${readFileSync(join(web, "public", "favicon.svg")).toString("base64")}`;
  const png32 = `${base}/favicon.ico`;
  for (const scale of [1, 2]) {
    for (const theme of ["light", "dark"]) {
      const ctx = await browser.newContext({ viewport: { width: 520, height: 120 }, deviceScaleFactor: scale });
      const page = await ctx.newPage();
      const bar = theme === "dark" ? "#202124" : "#dee1e6", tab = theme === "dark" ? "#35363a" : "#ffffff", fg = theme === "dark" ? "#e8eaed" : "#202124";
      await page.setContent(`<!doctype html><body style="margin:0;background:${bar};font:12px system-ui,sans-serif">
        <div style="display:flex;gap:2px;padding:8px 8px 0">
          ${[["BrandLume", ico], ["BrandLume (favicon.ico)", png32]].map(([t, src], i) => `
          <div style="display:flex;align-items:center;gap:8px;width:220px;height:34px;padding:0 12px;border-radius:8px 8px 0 0;background:${i ? bar : tab};color:${fg}">
            <img src="${src}" width="16" height="16" style="flex:none"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t} — Your LinkedIn, redesigned.</span></div>`).join("")}
        </div><div style="height:60px;background:${tab}"></div></body>`);
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(out, `favicon-tab-${theme}@${scale}x.png`) });
      await ctx.close();
    }
  }
  copyFileSync(join(web, "public", "og.png"), join(out, "og.png"));
  // OG as a link preview card (how LinkedIn/X show it), light and dark feed.
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 600, height: 420 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const bg = theme === "dark" ? "#1b1f23" : "#f4f2ee", card = theme === "dark" ? "#22272b" : "#ffffff", fg = theme === "dark" ? "#e8e8e8" : "#191919";
    await page.setContent(`<!doctype html><body style="margin:0;padding:24px;background:${bg};font:14px system-ui,sans-serif">
      <div style="border-radius:10px;overflow:hidden;background:${card};color:${fg};box-shadow:0 0 0 1px rgb(0 0 0/.08)">
        <img src="${base}/og.png" style="display:block;width:100%;aspect-ratio:1200/630">
        <div style="padding:10px 14px"><div style="font-weight:600">BrandLume</div><div style="opacity:.7;font-size:12px">brandlume</div></div>
      </div></body>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `og-card-${theme}.png`), fullPage: true });
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log("screenshots →", out);
