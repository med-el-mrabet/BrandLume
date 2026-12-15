import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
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

function privateIp(ip: string) {
  if (ip.includes(":")) return ip === "::1" || /^f[cd]/i.test(ip) || /^fe80/i.test(ip) || ip.startsWith("::ffff:127.");
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

async function guardedFetch(raw: string, accept: string): Promise<Response> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    if (!/^https?:$/.test(url.protocol)) throw new Error("Only http(s) links are supported.");
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error("That address isn't reachable.");
    const r = await fetch(url, { redirect: "manual", headers: { Accept: accept, "User-Agent": "BannerStudio/1.0" }, signal: AbortSignal.timeout(8000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { url = new URL(r.headers.get("location")!, url); continue; }
    return r;
  }
  throw new Error("Too many redirects.");
}

export async function brandFromUrl(raw: string): Promise<{ base: string; accent: string; colors: string[]; logo?: Buffer } | null> {
  const page = await guardedFetch(raw.startsWith("http") ? raw : `https://${raw}`, "text/html");
  const html = (await page.text()).slice(0, 400_000);
  const attr = (tag: string, name: string) => new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(tag)?.[1];
  const tags = html.match(/<(meta|link)\b[^>]*>/gi) ?? [];
  const themeColor = tags.map((t) => (/name=["']theme-color["']/i.test(t) ? attr(t, "content") : undefined)).find((c) => c && /^#[0-9a-f]{6}$/i.test(c));
  const iconHref = tags
    .filter((t) => /rel=["'][^"']*(apple-touch-icon|icon)[^"']*["']/i.test(t))
    .map((t) => attr(t, "href")).find(Boolean)
    ?? tags.map((t) => (/property=["']og:image["']/i.test(t) ? attr(t, "content") : undefined)).find(Boolean)
    ?? "/favicon.ico";
  let logo: Buffer | undefined;
  let fromIcon: Awaited<ReturnType<typeof paletteFromImage>> = null;
  try {
    const r = await guardedFetch(new URL(iconHref, page.url || raw).toString(), "image/*");
    const type = r.headers.get("content-type") ?? "";
    const len = Number(r.headers.get("content-length") ?? 0);
    if (r.ok && /image\//.test(type) && !/svg|icon/.test(type) && len < 5_000_000) {
      logo = Buffer.from(await r.arrayBuffer());
      fromIcon = await paletteFromImage(logo);
    }
  } catch { /* icon is optional */ }
  if (fromIcon) return { ...fromIcon, base: themeColor ?? fromIcon.base, logo };
  if (themeColor) return { base: themeColor, accent: themeColor, colors: [themeColor] };
  return null;
}
