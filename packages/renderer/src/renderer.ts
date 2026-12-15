import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ChildProcess } from "node:child_process";
import { chromium, type Browser, type Page } from "playwright";
import { BANNER_H, BANNER_W, BannerSpec, RENDER_SCALE, type BannerSpecInput } from "@banner/templates";
import { specHash } from "./hash";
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
