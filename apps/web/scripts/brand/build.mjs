#!/usr/bin/env node
/**
 * BrandLume logo build: the single generator for every logo file, icon and the React path data.
 *
 *   pnpm --filter web brand:build
 *
 * The mark geometry below is the FINAL artwork from the brand owner. Never redraw, restyle or
 * "improve" it: change colours only through the variants listed in BRAND. The wordmark is
 * Geist SemiBold 600, letter-spacing -0.045em, outlined to paths with opentype.js (no <text> in
 * any exported file), so it looks identical without the font installed.
 *
 * Outputs (all SVGs optimised with SVGO, viewBox kept, no width/height):
 *   public/brand/brandlume-{logo,mark,wordmark}-*.svg, app-icon.svg, app-icon-dark.svg
 *   public/favicon.svg, favicon.ico (16/32/48), apple-touch-icon.png, icon-192.png, icon-512.png,
 *   maskable-512.png, site.webmanifest, og.png
 *   src/components/brand/logo-geometry.ts (path data + boxes for <Logo />)
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";
import { optimize } from "svgo";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, "..", "..");
const pub = join(web, "public");
const brandDir = join(pub, "brand");
mkdirSync(brandDir, { recursive: true });

// ── Brand tokens ─────────────────────────────────────────────────────────────
export const BRAND = {
  lume: "#2A5BFF", // Lume Blue: accent + logo on light grounds
  lumeOnDark: "#4C7BFF", // Lume Blue on dark grounds
  ink: "#0E1116",
  paper: "#F6F6F3",
  night: "#0B0D12",
  white: "#FFFFFF",
  slogan: "#A3A9B6",
};
const THEMES = {
  light: { circle: BRAND.lume, bar: BRAND.ink, brand: BRAND.ink, lume: BRAND.lume },
  dark: { circle: BRAND.lumeOnDark, bar: BRAND.white, brand: BRAND.white, lume: BRAND.lumeOnDark },
  "mono-dark": { circle: BRAND.ink, bar: BRAND.ink, brand: BRAND.ink, lume: BRAND.ink },
  "mono-white": { circle: BRAND.white, bar: BRAND.white, brand: BRAND.white, lume: BRAND.white },
};

// ── The mark ("Rise"): exact source shapes, padded viewBox 0 0 64 64, tight 6 10 52 42 ──
const MARK = { circle: { cx: 45.5, cy: 20, r: 10 }, bar: { x: 6, y: 38, width: 52, height: 14, rx: 4 }, tight: { x: 6, y: 10, w: 52, h: 42 } };
const markShapes = (c) =>
  `<circle cx="${MARK.circle.cx}" cy="${MARK.circle.cy}" r="${MARK.circle.r}" fill="${c.circle}"/>` +
  `<rect x="${MARK.bar.x}" y="${MARK.bar.y}" width="${MARK.bar.width}" height="${MARK.bar.height}" rx="${MARK.bar.rx}" fill="${c.bar}"/>`;

// ── Wordmark: Geist SemiBold outlined, "Brand" + "Lume", tracking -0.045em, kerning on ──
const parseFont = (file) => {
  const buf = readFileSync(join(here, "fonts", file));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};
const semibold = parseFont("Geist-SemiBold.ttf");
const regular = parseFont("Geist-Regular.ttf");
const r2 = (n) => Math.round(n * 100) / 100;

/** Outlines `parts` on one baseline at (0,0), font size `size`, CSS-like letter-spacing in em. */
function setLine(font, parts, size, tracking) {
  const scale = size / font.unitsPerEm;
  const text = parts.map((p) => p.t).join("");
  const glyphs = font.stringToGlyphs(text);
  const out = parts.map(() => new opentype.Path());
  let x = 0;
  let partIndex = 0;
  let partEnd = parts[0].t.length;
  glyphs.forEach((g, i) => {
    while (i >= partEnd) partEnd += parts[++partIndex].t.length;
    out[partIndex].extend(g.getPath(x, 0, size));
    x += g.advanceWidth * scale + tracking * size;
    if (i < glyphs.length - 1) x += font.getKerningValue(g, glyphs[i + 1]) * scale;
  });
  const boxes = out.map((p) => p.getBoundingBox());
  const box = { x1: Math.min(...boxes.map((b) => b.x1)), y1: Math.min(...boxes.map((b) => b.y1)), x2: Math.max(...boxes.map((b) => b.x2)), y2: Math.max(...boxes.map((b) => b.y2)) };
  return { paths: out, box };
}

/** Path data translated by (dx, dy), 2 decimals. */
const pathData = (path, dx, dy) => {
  const p = new opentype.Path();
  for (const c of path.commands) {
    const m = { ...c };
    for (const k of ["x", "x1", "x2"]) if (k in m) m[k] += dx;
    for (const k of ["y", "y1", "y2"]) if (k in m) m[k] += dy;
    p.commands.push(m);
  }
  return p.toPathData({ decimalPlaces: 2, optimize: true, flipY: false });
};

// Reference geometry at font size F = 100 (all files are vectors: the unit is arbitrary).
const F = 100;
const word = setLine(semibold, [{ t: "Brand" }, { t: "Lume" }], F, -0.045);
const wordW = word.box.x2 - word.box.x1;
const wordH = word.box.y2 - word.box.y1;
// Wordmark-only geometry: ink box moved to the origin.
const wordmark = { w: r2(wordW), h: r2(wordH), brand: pathData(word.paths[0], -word.box.x1, -word.box.y1), lume: pathData(word.paths[1], -word.box.x1, -word.box.y1) };

// Lockup: tight mark height = 0.86 F, gap = 0.23 F, both vertically centred on the wordmark's ink.
const markScale = (0.86 * F) / MARK.tight.h;
const markW = MARK.tight.w * markScale;
const markH = MARK.tight.h * markScale; // = 86
const gap = 0.23 * F;
const lockH = Math.max(markH, wordH);
const markTop = (lockH - markH) / 2;
const wordTop = (lockH - wordH) / 2;
const wordLeft = markW + gap;
const lockup = {
  w: r2(wordLeft + wordW),
  h: r2(lockH),
  // matrix that maps the tight mark (6 10 52 42) into the lockup box
  mark: { scale: markScale, tx: -MARK.tight.x * markScale, ty: markTop - MARK.tight.y * markScale },
  brand: pathData(word.paths[0], wordLeft - word.box.x1, wordTop - word.box.y1),
  lume: pathData(word.paths[1], wordLeft - word.box.x1, wordTop - word.box.y1),
  /** Clear space on every side = the circle's diameter, in lockup units. */
  clear: r2(2 * MARK.circle.r * markScale),
};
const markMatrix = `matrix(${lockup.mark.scale} 0 0 ${lockup.mark.scale} ${lockup.mark.tx} ${lockup.mark.ty})`;

// ── SVG writers ──────────────────────────────────────────────────────────────
const svgo = (svg) =>
  optimize(svg, {
    multipass: true,
    plugins: ["preset-default", "removeDimensions"], // SVGO 4 keeps the viewBox by default
  }).data;
const write = (file, data) => {
  writeFileSync(file, data);
  return file;
};
const svgDoc = (vb, body, label = "BrandLume") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;

const lockupSvg = (c) =>
  svgDoc(`0 0 ${lockup.w} ${lockup.h}`, `<g transform="${markMatrix}">${markShapes(c)}</g><path fill="${c.brand}" d="${lockup.brand}"/><path fill="${c.lume}" d="${lockup.lume}"/>`);
const markSvg = (c) => svgDoc(`${MARK.tight.x} ${MARK.tight.y} ${MARK.tight.w} ${MARK.tight.h}`, markShapes(c));
const wordmarkSvg = (c) => svgDoc(`0 0 ${wordmark.w} ${wordmark.h}`, `<path fill="${c.brand}" d="${wordmark.brand}"/><path fill="${c.lume}" d="${wordmark.lume}"/>`);
const appIconSvg = ({ tile, circle, bar, radius = 15 }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64"${radius ? ` rx="${radius}"` : ""} fill="${tile}"/><g transform="translate(10 10) scale(0.6875)">${markShapes({ circle, bar })}</g></svg>`;

const written = [];
for (const [name, c] of Object.entries(THEMES)) written.push(write(join(brandDir, `brandlume-logo-${name}.svg`), svgo(lockupSvg(c))));
written.push(write(join(brandDir, "brandlume-mark-light.svg"), svgo(markSvg(THEMES.light))));
written.push(write(join(brandDir, "brandlume-mark-dark.svg"), svgo(markSvg(THEMES.dark))));
written.push(write(join(brandDir, "brandlume-mark-mono.svg"), svgo(markSvg(THEMES["mono-dark"]))));
written.push(write(join(brandDir, "brandlume-wordmark-light.svg"), svgo(wordmarkSvg(THEMES.light))));
written.push(write(join(brandDir, "brandlume-wordmark-dark.svg"), svgo(wordmarkSvg(THEMES.dark))));
const appIcon = appIconSvg({ tile: BRAND.lume, circle: BRAND.white, bar: BRAND.white });
const appIconDark = appIconSvg({ tile: BRAND.ink, circle: BRAND.lumeOnDark, bar: BRAND.white });
written.push(write(join(brandDir, "app-icon.svg"), svgo(appIcon)));
written.push(write(join(brandDir, "app-icon-dark.svg"), svgo(appIconDark)));
written.push(write(join(pub, "favicon.svg"), svgo(appIcon)));

// ── Raster icons (resvg: exact vector rasteriser, no fonts needed: everything is paths) ──
const png = (svg, size) => new Resvg(svg, { fitTo: { mode: "width", value: size }, background: "rgba(0,0,0,0)" }).render().asPng();
// iOS rounds the icon itself: a transparent corner would show black, so the tile is square.
const appIconSquare = appIconSvg({ tile: BRAND.lume, circle: BRAND.white, bar: BRAND.white, radius: 0 });
written.push(write(join(pub, "apple-touch-icon.png"), png(appIconSquare, 180)));
written.push(write(join(pub, "icon-192.png"), png(appIcon, 192)));
written.push(write(join(pub, "icon-512.png"), png(appIcon, 512)));
// Maskable: full-bleed tile, tight mark 60 % of the width, centred (inside the 80 % safe circle).
{
  const s = (0.6 * 64) / MARK.tight.w;
  const tx = (64 - MARK.tight.w * s) / 2 - MARK.tight.x * s;
  const ty = (64 - MARK.tight.h * s) / 2 - MARK.tight.y * s;
  const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${BRAND.lume}"/><g transform="matrix(${s} 0 0 ${s} ${tx} ${ty})">${markShapes({ circle: BRAND.white, bar: BRAND.white })}</g></svg>`;
  written.push(write(join(pub, "maskable-512.png"), png(maskable, 512)));
}
// favicon.ico: PNG-compressed entries 16/32/48 (supported by every current browser).
{
  const sizes = [16, 32, 48];
  const images = sizes.map((s) => Buffer.from(png(appIcon, s)));
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(s, e);
    header.writeUInt8(s, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(images[i].length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += images[i].length;
  });
  written.push(write(join(pub, "favicon.ico"), Buffer.concat([header, ...images])));
}
written.push(
  write(
    join(pub, "site.webmanifest"),
    JSON.stringify(
      {
        name: "BrandLume",
        short_name: "BrandLume",
        description: "Your profile, in its best light.",
        start_url: "/",
        display: "standalone",
        theme_color: BRAND.lume,
        background_color: BRAND.night,
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
        ],
      },
      null,
      2,
    ) + "\n",
  ),
);

// ── OG image 1200×630: Night ground, centred dark lockup, slogan below ──
{
  const W = 1200;
  const H = 630;
  const k = 1.05; // lockup at font size 105
  const lw = lockup.w * k;
  const lh = lockup.h * k;
  const slogan = setLine(regular, [{ t: "Your profile, in its best light." }], 40, -0.01);
  const sw = slogan.box.x2 - slogan.box.x1;
  const sh = slogan.box.y2 - slogan.box.y1;
  const gapY = 48;
  const top = (H - (lh + gapY + sh)) / 2;
  const lx = (W - lw) / 2;
  const sx = (W - sw) / 2 - slogan.box.x1;
  const sy = top + lh + gapY - slogan.box.y1;
  const c = THEMES.dark;
  const og = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${BRAND.night}"/>` +
    `<g transform="translate(${lx} ${top}) scale(${k})"><g transform="${markMatrix}">${markShapes(c)}</g><path fill="${c.brand}" d="${lockup.brand}"/><path fill="${c.lume}" d="${lockup.lume}"/></g>` +
    `<path fill="${BRAND.slogan}" d="${pathData(slogan.paths[0], sx, sy)}"/></svg>`;
  written.push(write(join(pub, "og.png"), await sharp(Buffer.from(new Resvg(og, { fitTo: { mode: "original" } }).render().asPng())).png({ compressionLevel: 9 }).toBuffer()));
}

// ── Geometry for the React <Logo /> (inline SVG, themeable) ──
written.push(
  write(
    join(web, "src", "components", "brand", "logo-geometry.ts"),
    `// GENERATED by scripts/brand/build.mjs: do not edit. Change the generator and re-run \`pnpm --filter web brand:build\`.
/** The BrandLume mark ("Rise"): exact source shapes. viewBox padded 0 0 64 64, tight 6 10 52 42. */
export const MARK = ${JSON.stringify(MARK)} as const;

/** "BrandLume" in Geist SemiBold 600, tracking -0.045em, outlined. Ink box at the origin. */
export const WORDMARK = ${JSON.stringify(wordmark)} as const;

/** Mark + wordmark: mark 0.86 × font size, gap 0.23 × font size, vertically centred. Font size = 100 units. */
export const LOCKUP = ${JSON.stringify({ ...lockup, markTransform: markMatrix })} as const;

/** Brand colours per theme. */
export const LOGO_THEMES = ${JSON.stringify(THEMES)} as const;
export const BRAND = ${JSON.stringify(BRAND)} as const;
`,
  ),
);

// ── The kit's printable upload guide (packages/art-director) shows the light lockup. ──
written.push(
  write(
    join(web, "..", "..", "packages", "art-director", "src", "brand-logo.ts"),
    `// GENERATED by apps/web/scripts/brand/build.mjs: do not edit.
/** BrandLume lockup, light variant (Ink + Lume Blue), outlined paths. viewBox ${lockup.w}×${lockup.h}. */
export const BRANDLUME_LOGO_LIGHT_SVG = ${JSON.stringify(svgo(lockupSvg(THEMES.light)))};
export const BRANDLUME_LOGO_RATIO = ${lockup.w / lockup.h};
`,
  ),
);

for (const f of written) console.log("wrote", f.replace(web + "/", ""));
console.log(`lockup ${lockup.w}×${lockup.h} (clear space ${lockup.clear}), wordmark ${wordmark.w}×${wordmark.h}`);
