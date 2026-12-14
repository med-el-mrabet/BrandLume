import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { chromium } from "playwright";
import { isPrivateAddress } from "@banner/theme-generator/node";
import { putAsset } from "./assets";

/**
 * Playwright screenshot of the person's homepage (1440×900 at 1×, above the fold) → asset URL.
 * The URL comes from users: every request the page makes to a private / loopback / metadata
 * address is aborted unless allowPrivateHosts (local test fixtures only).
 */
export async function screenshotSite(url: string, opts: { allowPrivateHosts?: boolean; hostMap?: Record<string, string> } = {}): Promise<string> {
  const u = new URL(url);
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(`unsupported URL: ${url}`);
  // hostMap (tests): serve invented `.example` domains from a local fixture server.
  const rules = Object.entries(opts.hostMap ?? {}).map(([h, to]) => `MAP ${h} ${to}`).join(",");
  const browser = await chromium.launch(rules ? { args: [`--host-resolver-rules=${rules}`] } : {});
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, javaScriptEnabled: true });
    const page = await ctx.newPage();
    const verdict = new Map<string, Promise<boolean>>();
    const isPrivate = (host: string) => {
      if (!verdict.has(host)) {
        verdict.set(host, (async () => {
          const h = host.replace(/^\[|\]$/g, "");
          const addrs = isIP(h) ? [h] : (await lookup(h, { all: true }).catch(() => [])).map((a) => a.address);
          return addrs.length === 0 || addrs.some(isPrivateAddress);
        })());
      }
      return verdict.get(host)!;
    };
    await page.route("**/*", async (route) => {
      const r = new URL(route.request().url());
      if (r.protocol === "data:" || r.protocol === "blob:") return route.continue();
      if (!opts.allowPrivateHosts && (await isPrivate(r.hostname))) return route.abort("blockedbyclient");
      return route.continue();
    });
    const res = await page.goto(url, { waitUntil: "networkidle", timeout: 30_000 }).catch(() => null);
    if (!res || !res.ok()) throw new Error(`could not load ${url} (${res?.status() ?? "blocked/unreachable"})`);
    await page.waitForTimeout(400); // late fonts / fade-ins
    return putAsset(await page.screenshot({ type: "jpeg", quality: 86 }), "jpg");
  } finally {
    await browser.close();
  }
}
