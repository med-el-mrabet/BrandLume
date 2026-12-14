import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ChildProcess } from "node:child_process";
import { chromium, type Browser, type Page } from "playwright";
import { BANNER_H, BANNER_W, BannerSpec, RENDER_SCALE, type BannerSpecInput } from "@banner/templates";
import { specHash } from "./hash";
import { measureLayout, type LayoutReport } from "./layout";
import { reviewLayout, type ArtDirectorReview } from "./art-director";
import { measureItem, scoreItem, type ItemMeasure, type ItemReview } from "./kit-review";
import { ASSET_DIR, CACHE_DIR } from "./paths";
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

/** One kit item render (any route / size). */
export type ItemRequest = {
  /** Route + query, e.g. `/kit/featured-guide?d=…`. */
  path: string;
  width: number;
  height: number;
  /** Everything that determines the pixels (hashed together with the templates fingerprint). */
  key: unknown;
  /** Kit item id: selects item-specific art-director rules. */
  item: string;
  /** Keep transparency (email signature). */
  transparent?: boolean;
  outPath?: string;
};
export type ItemResult = { hash: string; path: string; cached: boolean; measure: ItemMeasure; review: ItemReview };

/** Fake origin for local files (photos, screenshots): requests are answered from ASSET_DIR. */
export const ASSET_ORIGIN = "https://assets.kit.local";

export type RendererOptions = {
  baseUrl?: string;
  cacheDir?: string;
  /** Start `pnpm --filter web dev` automatically if nothing is listening. Default true. */
  autoStartServer?: boolean;
};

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
    this.browser = await chromium.launch();
    this.page = await this.browser.newPage({
      viewport: { width: BANNER_W, height: BANNER_H },
      deviceScaleFactor: RENDER_SCALE,
    });
    // Content-addressed local assets (kit photos, website screenshots) under a stable fake origin,
    // so specs (and therefore cache keys) never contain machine-specific URLs.
    await this.page.route(`${ASSET_ORIGIN}/**`, async (route) => {
      const name = new URL(route.request().url()).pathname.replace(/^\/+/, "");
      const file = join(ASSET_DIR, name);
      if (!/^[\w.-]+$/.test(name) || !existsSync(file)) return route.fulfill({ status: 404 });
      return route.fulfill({ path: file });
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
    const needLayout = !existsSync(layoutPath);
    let layout: LayoutReport;

    if (needPng || needLayout) {
      const page = await this.getPage();
      await page.setViewportSize({ width: BANNER_W, height: BANNER_H });
      const d = Buffer.from(JSON.stringify(spec), "utf8").toString("base64url");
      const url = `${this.baseUrl}/render/${encodeURIComponent(spec.style)}?d=${d}${opts.debug ? "&debug=1" : ""}`;
      await page.goto(url, { waitUntil: "load" });
      const el = page.locator('[data-ready="true"]');
      await el.waitFor({ timeout: 30_000 });
      layout = await measureLayout(page);
      writeAtomic(layoutPath, JSON.stringify(layout));
      if (needPng) {
        const tmp = `${cachePath}.${process.pid}.tmp.png`;
        await el.screenshot({ path: tmp });
        renameSync(tmp, cachePath); // atomic: never leave half-written cache entries
      }
    } else {
      layout = JSON.parse(readFileSync(layoutPath, "utf8")) as LayoutReport;
    }
    const cached = !needPng;

    if (opts.outPath) {
      mkdirSync(dirname(opts.outPath), { recursive: true });
      copyFileSync(cachePath, opts.outPath);
    }
    return { hash, path: opts.outPath ?? cachePath, cached, layout, review: reviewLayout(layout) };
  }

  /** Render any kit route at 2×, measure it and score it (art director, 0–10). Cached by `key`. */
  renderItem(req: ItemRequest): Promise<ItemResult> {
    const run = this.queue.then(() => this.renderItemNow(req));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async renderItemNow(req: ItemRequest): Promise<ItemResult> {
    const hash = specHash({ kitItem: req.item, key: req.key, w: req.width, h: req.height, t: !!req.transparent } as never);
    const cachePath = join(this.cacheDir, `${hash}.png`);
    const measurePath = join(this.cacheDir, `${hash}.item.json`);
    const cached = existsSync(cachePath) && existsSync(measurePath);
    let measure: ItemMeasure;
    if (!cached) {
      const page = await this.getPage();
      await page.setViewportSize({ width: req.width, height: req.height });
      await page.goto(`${this.baseUrl}${req.path}`, { waitUntil: "load" });
      const el = page.locator('[data-ready="true"]').first();
      await el.waitFor({ timeout: 30_000 });
      // Every image decoded (the email signature has no fit pass to wait for).
      await page.evaluate(() => Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => undefined))));
      const tmp = `${cachePath}.${process.pid}.tmp.png`;
      await el.screenshot({ path: tmp, omitBackground: !!req.transparent });
      measure = await measureItem(page, readFileSync(tmp));
      writeAtomic(measurePath, JSON.stringify(measure));
      renameSync(tmp, cachePath);
    } else {
      measure = JSON.parse(readFileSync(measurePath, "utf8")) as ItemMeasure;
    }
    if (req.outPath) {
      mkdirSync(dirname(req.outPath), { recursive: true });
      copyFileSync(cachePath, req.outPath);
    }
    return { hash, path: req.outPath ?? cachePath, cached, measure, review: scoreItem(req.item, measure) };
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
