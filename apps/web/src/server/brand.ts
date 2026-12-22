import "server-only";
import { lookup as lookupCb, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import sharp from "sharp";

/** Brand colours from a logo image (or a website's icon / theme colour) → theme generator input. */

type Rgb = [number, number, number];
const hex = ([r, g, b]: Rgb) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

function hsl([r, g, b]: Rgb) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (l > 0.5 ? 2 - max - min : max + min);
  return { s, l };
}

/** Dominant colourful clusters of an image (transparent + near-white/black pixels ignored). */
export async function paletteFromImage(buf: Buffer): Promise<{ base: string; accent: string; colors: string[] } | null> {
  const { data, info } = await sharp(buf).resize(64, 64, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const buckets = new Map<string, { weight: number; pixels: number; sum: Rgb }>();
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i + 3] < 128) continue;
    const px: Rgb = [data[i], data[i + 1], data[i + 2]];
    const { s, l } = hsl(px);
    if (l > 0.94 || l < 0.06) continue;
    const key = px.map((v) => v >> 5).join(",");
    const b = buckets.get(key) ?? { weight: 0, pixels: 0, sum: [0, 0, 0] as Rgb };
    b.weight += s > 0.15 ? 2 : 1; // colourful pixels count double
    b.pixels += 1;
    b.sum = [b.sum[0] + px[0], b.sum[1] + px[1], b.sum[2] + px[2]];
    buckets.set(key, b);
  }
  const real = [...buckets.values()].sort((a, b) => b.weight - a.weight).slice(0, 6)
    .map((b) => [b.sum[0] / b.pixels, b.sum[1] / b.pixels, b.sum[2] / b.pixels] as Rgb);
  if (!real.length) return null;
  const colourful = real.filter((c) => hsl(c).s > 0.2);
  const base = colourful[0] ?? real[0];
  // Accent: the most different colourful cluster, else the base itself (the generator lifts it).
  const dist = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const accent = colourful.slice(1).sort((a, b) => dist(b, base) - dist(a, base))[0] ?? base;
  return { base: hex(base), accent: hex(accent), colors: real.map(hex) };
}

/* ── Website → icon / theme colour, with an SSRF guard ─────────────── */

/** Message safe to show the user (anything else becomes a generic message). */
export class BrandFetchError extends Error {}

/** Loopback, private, link-local, CGNAT, multicast, reserved, and IPv4-mapped forms of these. */
export function privateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 6) {
    const x = ip.toLowerCase();
    const mapped = /^(?:0*:)*:?ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x)?.[1];
    if (mapped) return privateIp(mapped);
    const hexMapped = /^(?:0*:)*:?ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(x);
    if (hexMapped) {
      const n = (parseInt(hexMapped[1], 16) << 16) | parseInt(hexMapped[2], 16);
      return privateIp([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."));
    }
    return x === "::" || x === "::1" || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x) || /^64:ff9b:/.test(x) || /^2001:(db8|0?:)/.test(x) || x.startsWith("::");
  }
  if (v !== 4) return true;
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0)
    || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}

/** DNS answer checked at CONNECT time (no rebinding between the check and the request). */
const guardedLookup: LookupFunction = (host, opts, cb) => {
  lookupCb(host, { ...opts, all: true }, (err, addrs) => {
    if (err) return cb(err, "", 4);
    const list = addrs as LookupAddress[];
    if (!list.length || list.some((a) => privateIp(a.address))) return cb(new BrandFetchError("That address isn't reachable."), "", 4);
    if ((opts as { all?: boolean }).all) return (cb as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    cb(null, list[0].address, list[0].family);
  });
};

type Fetched = { status: number; url: URL; type: string; body: Buffer; truncated: boolean };

/** One GET with the guard, a timeout and a size cap; redirects are followed by the caller. */
function getOnce(url: URL, accept: string, maxBytes: number): Promise<Fetched & { location?: string }> {
  return new Promise((resolveP, reject) => {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && privateIp(host)) return reject(new BrandFetchError("That address isn't reachable."));
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.get(url, { headers: { Accept: accept, "User-Agent": "BrandLume/1.0" }, lookup: guardedLookup, timeout: 8000 }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0, settled = false;
      const done = (truncated: boolean) => {
        if (settled) return;
        settled = true;
        resolveP({ status: res.statusCode ?? 0, url, type: String(res.headers["content-type"] ?? ""), body: Buffer.concat(chunks), truncated, location: res.headers.location });
      };
      res.on("data", (c: Buffer) => {
        if (settled) return;
        if (size + c.length > maxBytes) { chunks.push(c.subarray(0, maxBytes - size)); done(true); req.destroy(); return; }
        size += c.length;
        chunks.push(c);
      });
      res.on("end", () => done(false));
      res.on("close", () => done(!res.complete));
      res.on("error", (e) => { if (!settled) reject(e); });
    });
    req.on("timeout", () => req.destroy(new BrandFetchError("That site took too long to answer.")));
    req.on("error", (e) => reject(e));
  });
}

async function guardedFetch(raw: string, accept: string, maxBytes: number): Promise<Fetched> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new BrandFetchError("That doesn't look like a website address."); }
  for (let hop = 0; hop < 4; hop++) {
    if (!/^https?:$/.test(url.protocol)) throw new BrandFetchError("Only http(s) links are supported.");
    if (url.port && !["80", "443", "8080", "8443"].includes(url.port)) throw new BrandFetchError("That address isn't reachable.");
    const r = await getOnce(url, accept, maxBytes);
    if (r.status >= 300 && r.status < 400 && r.location) { url = new URL(r.location, url); continue; }
    return r;
  }
  throw new BrandFetchError("Too many redirects.");
}

export async function brandFromUrl(raw: string): Promise<{ base: string; accent: string; colors: string[]; logo?: Buffer } | null> {
  const page = await guardedFetch(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`, "text/html", 400_000);
  const html = page.body.toString("utf8");
  const attr = (tag: string, name: string) => new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(tag)?.[1];
  const tags = html.match(/<(meta|link)\b[^>]*>/gi) ?? [];
  const themeColor = tags.map((t) => (/name=["']theme-color["']/i.test(t) ? attr(t, "content") : undefined)).find((c) => c && /^#[0-9a-f]{6}$/i.test(c));
  // Raster icons first (largest first: apple-touch-icon), SVG/ICO last (sharp can't read them), then og:image.
  const icons = tags.filter((t) => /rel=["'][^"']*(apple-touch-icon|icon)[^"']*["']/i.test(t))
    .map((t) => ({ href: attr(t, "href"), vector: /svg|\.ico\b/i.test(t), touch: /apple-touch-icon/i.test(t) }))
    .filter((i): i is { href: string; vector: boolean; touch: boolean } => !!i.href && !i.vector)
    .sort((a, b) => Number(b.touch) - Number(a.touch));
  const ogImage = tags.map((t) => (/property=["']og:image["']/i.test(t) ? attr(t, "content") : undefined)).find(Boolean);
  const candidates = [...new Set([...icons.map((i) => i.href), ...(ogImage ? [ogImage] : []), "/favicon.ico"])].slice(0, 3);
  let logo: Buffer | undefined;
  let fromIcon: Awaited<ReturnType<typeof paletteFromImage>> = null;
  for (const href of candidates) {
    try {
      const r = await guardedFetch(new URL(href, page.url).toString(), "image/*", 5_000_000);
      if (r.status === 200 && /image\//.test(r.type) && !/svg|icon/.test(r.type) && !r.truncated) {
        fromIcon = await paletteFromImage(r.body);
        if (fromIcon) { logo = r.body; break; }
      }
    } catch { /* this icon is optional: try the next one */ }
  }
  if (fromIcon) return { ...fromIcon, base: themeColor ?? fromIcon.base, logo };
  if (themeColor) return { base: themeColor, accent: themeColor, colors: [themeColor] };
  return null;
}
