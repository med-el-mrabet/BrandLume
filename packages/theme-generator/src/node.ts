/**
 * Node-only brand colour extraction: a logo image, or a website homepage.
 * Output feeds `generateTheme(preset, swatches)`.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import sharp from "sharp";
import { parseCssColor, rgbToHex, rgbToOklch } from "./color";
import { NEUTRAL_CHROMA, quantizePixels, type Swatch } from "./palette";

export * from "./index";

/* ── Logo image ─────────────────────────────────────────────── */

/** Any raster sharp reads (PNG, JPEG, WebP, GIF, AVIF) or SVG → weighted swatches. */
export async function paletteFromImage(input: Buffer | Uint8Array, k = 6): Promise<Swatch[]> {
  const { data } = await sharp(Buffer.from(input), { density: 144, limitInputPixels: 40_000_000 })
    .ensureAlpha()
    .resize(128, 128, { fit: "inside", withoutEnlargement: false })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return quantizePixels(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), k);
}

/* ── Website ────────────────────────────────────────────────── */

export type UrlOptions = {
  /** Allow localhost / private networks (tests only). Default false: blocks SSRF. */
  allowPrivateHosts?: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

export type UrlPalette = {
  swatches: Swatch[];
  /** What was found, for the UI ("theme-color #0e9f9a", "logo …/logo.svg"). */
  sources: { kind: "theme-color" | "logo" | "css"; detail: string }[];
  logoUrl: string | null;
};

const UA = "BannerStudio-ThemeGenerator/0.1 (+brand colour extraction)";
const MAX_HTML = 1_500_000;
const MAX_CSS = 1_000_000;
const MAX_IMG = 4_000_000;

/**
 * Fetch a homepage and collect brand colours from, in order of trust:
 *  1. `<meta name="theme-color">`, `msapplication-TileColor`, mask-icon colour   (weight 3)
 *  2. the logo (img/svg with "logo" in it, else apple-touch-icon / icon)         (weight 3, by pixel share)
 *  3. CSS colours, boosted for custom properties named brand/primary/accent      (weight 2, by frequency)
 */
export async function paletteFromUrl(url: string, opts: UrlOptions = {}): Promise<UrlPalette> {
  const page = new URL(url);
  const html = await fetchText(page, MAX_HTML, opts);
  const sources: UrlPalette["sources"] = [];
  const swatches: Swatch[] = [];

  // 1. theme-color & friends
  const metaColors: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = attr(tag, "name")?.toLowerCase();
    if (name === "theme-color" || name === "msapplication-tilecolor") {
      const c = attr(tag, "content");
      if (c) metaColors.push(c);
    }
  }
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    if (/mask-icon/i.test(attr(tag, "rel") ?? "")) { const c = attr(tag, "color"); if (c) metaColors.push(c); }
  }
  const metaHex = metaColors.map(cssHex).filter((x): x is string => !!x);
  for (const hex of metaHex) {
    swatches.push({ hex, weight: 3 / metaHex.length, source: "theme-color" });
    sources.push({ kind: "theme-color", detail: hex });
  }

  // 2. logo
  let logoUrl: string | null = null;
  const inlineSvg = findInlineLogoSvg(html);
  try {
    let logo: Swatch[] = [];
    if (inlineSvg) {
      logo = await paletteFromImage(Buffer.from(inlineSvg));
      logoUrl = "inline <svg>";
    } else {
      const cand = findLogoUrl(html, page);
      if (cand) {
        logo = await paletteFromImage(await fetchBytes(cand, MAX_IMG, opts));
        logoUrl = cand.href;
      }
    }
    if (logo.length) {
      for (const s of logo) swatches.push({ ...s, weight: s.weight * 3, source: "logo" });
      sources.push({ kind: "logo", detail: logoUrl! });
    }
  } catch {
    /* a broken logo must not break extraction; CSS + meta may still be enough */
  }

  // 3. CSS: inline <style>, style="" attributes, and up to 3 same-site stylesheets
  let css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  css += "\n" + [...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(";\n");
  const sheets = (html.match(/<link\b[^>]*>/gi) ?? [])
    .filter((t) => /stylesheet/i.test(attr(t, "rel") ?? ""))
    .map((t) => attr(t, "href"))
    .filter((h): h is string => !!h)
    .map((h) => safeUrl(h, page))
    .filter((u): u is URL => !!u && sameSite(u, page))
    .slice(0, 3);
  for (const u of sheets) {
    try { css += "\n" + (await fetchText(u, MAX_CSS, opts)); } catch { /* skip */ }
  }
  const cssSwatches = paletteFromCss(css);
  for (const s of cssSwatches) swatches.push({ ...s, weight: s.weight * 2 });
  if (cssSwatches.length) sources.push({ kind: "css", detail: `${cssSwatches.length} colours` });

  return { swatches, sources, logoUrl };
}

/** Colour frequency in CSS. Brand-named custom properties count 8×; greys are kept (they signal "neutral"). */
export function paletteFromCss(css: string): Swatch[] {
  const counts = new Map<string, number>();
  const colorRe = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi;
  for (const decl of css.split(/[;{}]/)) {
    const m = decl.match(/^\s*([\w-]+)\s*:\s*(.+)$/s);
    if (!m) continue;
    const prop = m[1].toLowerCase();
    const boost = /^--.*(brand|primary|accent|main|theme)/.test(prop) ? 8 : 1;
    for (const raw of m[2].match(colorRe) ?? []) {
      if (/rgba?\([^)]*,\s*0(\.0*)?\s*\)/.test(raw)) continue; // fully transparent
      const hex = cssHex(raw);
      if (hex) counts.set(hex, (counts.get(hex) ?? 0) + boost);
    }
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (!total) return [];
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 24)
    .map(([hex, n]) => ({ hex, weight: n / total, source: "css" }));
}

/* ── helpers ────────────────────────────────────────────────── */

function cssHex(v: string): string | null {
  const rgb = parseCssColor(v);
  return rgb ? rgbToHex(rgb) : null;
}

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3]).trim() : null;
}

function safeUrl(href: string, base: URL): URL | null {
  try {
    const u = new URL(href, base);
    return u.protocol === "http:" || u.protocol === "https:" || u.protocol === "data:" ? u : null;
  } catch { return null; }
}

const registrable = (h: string) => h.split(".").slice(-2).join(".");
const sameSite = (a: URL, b: URL) => registrable(a.hostname) === registrable(b.hostname);

function findInlineLogoSvg(html: string): string | null {
  for (const m of html.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi)) {
    const open = m[0].slice(0, m[0].indexOf(">") + 1);
    if (/logo|brand/i.test(open)) {
      return /xmlns=/.test(open) ? m[0] : m[0].replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
  }
  return null;
}

function findLogoUrl(html: string, base: URL): URL | null {
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  // A header logo usually comes first; prefer explicit "logo" in class/id/alt/src.
  for (const tag of imgs) {
    const hay = [attr(tag, "class"), attr(tag, "id"), attr(tag, "alt"), attr(tag, "src")].join(" ");
    const src = attr(tag, "src");
    if (src && /logo/i.test(hay)) { const u = safeUrl(src, base); if (u) return u; }
  }
  // Icons are the brand mark at small size: good colour source.
  const links = html.match(/<link\b[^>]*>/gi) ?? [];
  const rank = (rel: string) => (/apple-touch-icon/i.test(rel) ? 0 : /\bicon\b/i.test(rel) ? 1 : 9);
  const icons = links
    .map((t) => ({ rel: attr(t, "rel") ?? "", href: attr(t, "href") }))
    .filter((l) => l.href && rank(l.rel) < 9)
    .sort((a, b) => rank(a.rel) - rank(b.rel));
  for (const l of icons) { const u = safeUrl(l.href!, base); if (u) return u; }
  return null;
}

/** Block loopback, private, link-local and metadata addresses (the URL comes from users). */
async function assertPublicHost(u: URL, opts: UrlOptions) {
  if (opts.allowPrivateHosts) return;
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(`unsupported protocol ${u.protocol}`);
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  for (const a of addrs) {
    if (isPrivateAddress(a)) throw new Error(`refusing to fetch private address ${a} (${u.hostname})`);
  }
}

export function isPrivateAddress(ip: string): boolean {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const x = ip.toLowerCase();
  return x === "::" || x === "::1" || x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe80");
}

async function fetchRaw(u: URL, max: number, opts: UrlOptions): Promise<Uint8Array> {
  if (u.protocol === "data:") {
    const res = await fetch(u);
    return new Uint8Array(await res.arrayBuffer()).slice(0, max);
  }
  let cur = u;
  for (let hop = 0; hop < 5; hop++) {
    await assertPublicHost(cur, opts); // re-checked on every redirect hop
    const res = await (opts.fetchImpl ?? fetch)(cur, {
      redirect: "manual",
      headers: { "user-agent": UA, accept: "*/*" },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      cur = new URL(res.headers.get("location")!, cur);
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`GET ${cur.href} → ${res.status}`);
    const chunks: Uint8Array[] = [];
    let n = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
      n += chunk.byteLength;
      if (n > max) break; // truncated is fine for colour sniffing
    }
    return Buffer.concat(chunks).subarray(0, max);
  }
  throw new Error(`too many redirects: ${u.href}`);
}

const fetchText = async (u: URL, max: number, o: UrlOptions) => Buffer.from(await fetchRaw(u, max, o)).toString("utf8");
const fetchBytes = (u: URL, max: number, o: UrlOptions) => fetchRaw(u, max, o);

/** True when every swatch is grey (used by the CLI to explain a neutral result). */
export const allNeutral = (s: Swatch[]) =>
  s.every((x) => rgbToOklch(parseCssColor(x.hex)!).c < NEUTRAL_CHROMA);
