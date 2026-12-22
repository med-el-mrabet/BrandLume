import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ChildProcess } from "node:child_process";
import { chromium, type Browser, type Page } from "playwright";
import { BANNER_H, BANNER_W, BannerSpec, RENDER_SCALE, type BannerSpecInput } from "@banner/templates";
import { createHash } from "node:crypto";
import { getTemplatesFingerprint, RENDERER_VERSION, specHash } from "./hash";
import { measureLayout, type LayoutReport } from "./layout";
import { LIGHT_STATS_VERSION, measureLight } from "./light";
import { reviewLayout, type ArtDirectorReview } from "./art-director";
import { CACHE_DIR } from "./paths";
import { ensureWebServer, stopServer } from "./server";

export type RenderResult = {
  hash: string;
  path: string;
  cached: boolean;
  /** Measured boxes of every text/logo element (banner px). */
  layout: LayoutReport;
  /** Art-director scorecard incl. the "safe-zone" criterion. */
  review: ArtDirectorReview;
};

export type RendererOptions = {
  baseUrl?: string;
  cacheDir?: string;
  /** Start `pnpm --filter web dev` automatically if nothing is listening. Default true. */
  autoStartServer?: boolean;
};

/**
 * The render browser may only load the web app itself (BASE_URL, and the public APP_ORIGIN that
 * file URLs in specs use). Every other host goes to a closed proxy port and fails at once, so a
 * spec can't make the engine fetch internal services or the cloud metadata endpoint.
 * Loopback is always direct in Chromium (it is the web app's own address in our setups).
 */
export function renderProxy(baseUrl: string) {
  const hosts = new Set<string>([new URL(baseUrl).host, new URL(baseUrl).hostname]);
  for (const o of [process.env.APP_ORIGIN, ...(process.env.RENDER_ALLOWED_ORIGINS ?? "").split(",")]) {
    try { if (o?.trim()) { const u = new URL(o.trim()); hosts.add(u.host); hosts.add(u.hostname); } } catch { /* ignore a bad entry */ }
  }
  return { server: "http://127.0.0.1:9", bypass: [...hosts].join(",") };
}

/**
 * Spec JSON → PNG at 2×. Output is content-addressed: identical specs (same templates)
 * return the cached file without launching a page.
 */
export class Renderer {
  readonly baseUrl: string;
  readonly cacheDir: string;
  private autoStart: boolean;
  private server: ChildProcess | null = null;
  private browser: Browser | null = null;
  private page: Page | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(opts: RendererOptions = {}) {
    this.baseUrl = opts.baseUrl ?? process.env.BASE_URL ?? "http://localhost:3000";
    this.cacheDir = opts.cacheDir ?? CACHE_DIR;
    this.autoStart = opts.autoStartServer ?? true;
    mkdirSync(this.cacheDir, { recursive: true });
  }

  private async getPage(): Promise<Page> {
    if (this.page) return this.page;
    if (this.autoStart) this.server = await ensureWebServer(this.baseUrl);
    this.browser = await chromium.launch({ proxy: renderProxy(this.baseUrl) });
    this.page = await this.browser.newPage({
      viewport: { width: BANNER_W, height: BANNER_H },
      deviceScaleFactor: RENDER_SCALE,
    });
    return this.page;
  }

  /** Validate, hash, render (or hit cache), measure + review. Optionally copy the PNG to `outPath`. */
  render(input: BannerSpecInput, opts: { outPath?: string; debug?: boolean } = {}): Promise<RenderResult> {
    // Serialise renders on the single page.
    const run = this.queue.then(() => this.renderNow(input, opts));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async renderNow(input: BannerSpecInput, opts: { outPath?: string; debug?: boolean }): Promise<RenderResult> {
    const spec = BannerSpec.parse(input);
    const hash = specHash(spec, { debug: opts.debug });
    const cachePath = join(this.cacheDir, `${hash}.png`);
    // Layout sidecar: same hash, so a cache hit also skips measuring.
    const layoutPath = join(this.cacheDir, `${hash}.layout.json`);
    const needPng = !existsSync(cachePath);
    // Older sidecars lack light stats → measure again (the PNG stays cached).
    const cachedLayout = existsSync(layoutPath) ? (JSON.parse(readFileSync(layoutPath, "utf8")) as LayoutReport) : null;
    const needLayout = cachedLayout?.light?.v !== LIGHT_STATS_VERSION;
    let layout: LayoutReport;

    if (needPng || needLayout) {
      const page = await this.getPage();
      const d = Buffer.from(JSON.stringify(spec), "utf8").toString("base64url");
      const url = `${this.baseUrl}/render/${encodeURIComponent(spec.style)}?d=${d}${opts.debug ? "&debug=1" : ""}`;
      await page.goto(url, { waitUntil: "load" });
      const el = page.locator('[data-ready="true"]');
      await el.waitFor({ timeout: 30_000 });
      layout = await measureLayout(page);
      if (needPng) {
        const tmp = `${cachePath}.${process.pid}.tmp.png`;
        await el.screenshot({ path: tmp });
        renameSync(tmp, cachePath); // atomic: never leave half-written cache entries
      }
      // After the real screenshot: this one hides the content layer to see the bare light.
      layout.light = await measureLight(page, layout.boxes, layout.dir);
      writeAtomic(layoutPath, JSON.stringify(layout));
    } else {
      layout = cachedLayout!;
    }
    const cached = !needPng;

    if (opts.outPath) {
      mkdirSync(dirname(opts.outPath), { recursive: true });
      copyFileSync(cachePath, opts.outPath);
    }
    return { hash, path: opts.outPath ?? cachePath, cached, layout, review: reviewLayout(layout, spec) };
  }

  /**
   * Any canvas page (banner or kit artboard) → PNG at `scale`× its CSS size, content-addressed like
   * `render` (path + templates fingerprint + scale). Used by the kit export: capture at 3×, then
   * downscale for the final files (sharper text and light than a 1× screenshot).
   */
  capture(input: { path: string; width: number; height: number; scale: number }): Promise<{ path: string; cached: boolean }> {
    const run = this.queue.then(() => this.captureNow(input));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async captureNow({ path, width, height, scale }: { path: string; width: number; height: number; scale: number }) {
    const hash = createHash("sha256").update(`capture|${path}|${width}x${height}@${scale}|tpl:${getTemplatesFingerprint()}|r:${RENDERER_VERSION}`).digest("hex");
    const out = join(this.cacheDir, `cap-${hash}.png`);
    if (existsSync(out)) return { path: out, cached: true };
    await this.getPage(); // launches the browser (and the web server if allowed)
    const ctx = await this.browser!.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
    try {
      const page = await ctx.newPage();
      await page.goto(`${this.baseUrl}${path}`, { waitUntil: "load" });
      const el = page.locator('[data-ready="true"]').first();
      await el.waitFor({ timeout: 45_000 });
      const tmp = `${out}.${process.pid}.tmp.png`;
      await el.screenshot({ path: tmp });
      renameSync(tmp, out);
    } finally {
      await ctx.close();
    }
    return { path: out, cached: false };
  }

  /** Print an HTML document to PDF (A4) — e.g. the kit's upload guide. */
  pdf(html: string, outPath: string): Promise<void> {
    const run = this.queue.then(async () => {
      await this.getPage();
      const ctx = await this.browser!.newContext();
      try {
        const page = await ctx.newPage();
        await page.setContent(html, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        mkdirSync(dirname(outPath), { recursive: true });
        await page.pdf({ path: outPath, format: "A4", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
      } finally {
        await ctx.close();
      }
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async close() {
    await this.queue.catch(() => undefined);
    await this.browser?.close();
    this.browser = this.page = null;
    stopServer(this.server);
    this.server = null;
  }
}

function writeAtomic(path: string, data: string) {
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, path);
}
