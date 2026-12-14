/**
 * Theme-generator checks. `pnpm --filter @banner/theme-generator test`
 *  - colour math round-trips
 *  - every sample brand × every preset: all AA checks pass, hue preserved, structure preserved
 *  - edge cases: neutral fallback, neon taming, red/green readability, no red+green pairing
 *  - logo pipeline (SVG → sharp → k-means) finds the expected primary
 *  - website pipeline (local fake homepage) finds theme-color, logo and CSS colours; SSRF guard
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { BannerSpec, themes, testSpecs } from "@banner/templates";
import {
  analyzePalette, contrast, deltaE, generateTheme, hexToOklch, hueDelta, isPrivateAddress, oklchToHex,
  paletteFromCss, paletteFromImage, paletteFromUrl, parseCssColor, sampleBrands,
} from "../src/node";

let failures = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  try { await fn(); console.log(`✓ ${name}`); } catch (e) { failures++; console.log(`✗ ${name}\n  ${(e as Error).message}`); }
}

await test("OKLCH round-trip", () => {
  for (const hex of ["#000000", "#ffffff", "#0e9f9a", "#c8102e", "#39ff14", "#5b8cff", "#ff00d4"]) {
    assert.equal(oklchToHex(hexToOklch(hex)), hex);
  }
  assert.ok(Math.abs(contrast(parseCssColor("#000")!, parseCssColor("#fff")!) - 21) < 1e-6);
});

for (const brand of sampleBrands) {
  for (const preset of Object.values(themes)) {
    await test(`${brand.id} × ${preset.id}`, () => {
      const g = generateTheme(preset, brand.colors);
      const failed = g.checks.filter((c) => !c.pass);
      assert.equal(failed.length, 0, `AA failures: ${JSON.stringify(failed)}`);
      assert.ok(BannerSpec.safeParse({ ...testSpecs.default, style: preset.id, palette: g.tokens }).success, "tokens rejected by spec schema");

      if (brand.expectPrimary === null) {
        assert.equal(g.mode, "neutral");
        return;
      }
      assert.equal(g.mode, "brand");
      assert.ok(deltaE(hexToOklch(g.brand.primary!.hex), hexToOklch(brand.expectPrimary)) < 0.03,
        `primary ${g.brand.primary!.hex} ≠ ${brand.expectPrimary}`);
      const H = g.brand.primary!.h;
      // Accent keeps the brand hue (contrast fixes move lightness only). Hex rounding at very
      // low/high lightness wobbles hue a little, hence the tolerance.
      const acc = hexToOklch(g.tokens.accent);
      assert.ok(Math.abs(hueDelta(H, acc.h)) < 6, `accent hue ${acc.h.toFixed(1)} vs brand ${H.toFixed(1)}`);
      // Structure: very dark base, glow brighter than base, accent brighter than glow base.
      const P = Object.fromEntries(Object.entries(g.tokens).filter(([, v]) => v.startsWith("#")).map(([k, v]) => [k, hexToOklch(v)]));
      assert.ok(P.bgDeep.l < 0.2, `bgDeep too light (${P.bgDeep.l.toFixed(2)})`);
      assert.ok(P.bgMid.l < 0.42, `bgMid too light (${P.bgMid.l.toFixed(2)})`);
      assert.ok(P.glow.l > P.bgMid.l, "glow must be brighter than the base");
      assert.ok(P.accent.l > P.bgMid.l + 0.25, "accent must stand off the base");
      // Neon tamed: luminous chroma never above the preset's own.
      if (g.brand.neon) {
        assert.ok(g.notes.some((n) => n.includes("neon")));
        for (const k of ["glow", "accent"] as const) assert.ok(P[k].c <= hexToOklch(preset.colors[k]).c + 0.01, `${k} chroma not tamed`);
      }
    });
  }
}

await test("red/green: accent separated from base by lightness ≥ 4.5:1", () => {
  for (const id of ["crimson", "verdant"]) {
    const b = sampleBrands.find((x) => x.id === id)!;
    for (const preset of Object.values(themes)) {
      const g = generateTheme(preset, b.colors);
      const chk = g.checks.find((c) => c.token === "accent")!;
      assert.equal(chk.required, 4.5);
      assert.ok(chk.pass);
    }
  }
});

await test("never pairs red with green as secondary", () => {
  const a = analyzePalette([{ hex: "#c8102e", weight: 0.5 }, { hex: "#1f9d55", weight: 0.4 }]);
  assert.equal(a.family, "red");
  assert.equal(a.secondary, null);
});

await test("greys / near-black-and-white → neutral", () => {
  assert.equal(analyzePalette(["#000000", "#ffffff", "#777777", "#1a1a1d"]).kind, "neutral");
  assert.equal(analyzePalette([]).kind, "neutral");
});

await test("saturated logo mark beats a large pale tint", () => {
  const a = analyzePalette([{ hex: "#eef4ff", weight: 0.7 }, { hex: "#e8590c", weight: 0.08 }, { hex: "#ffffff", weight: 0.22 }]);
  assert.equal(a.family, "orange");
});

for (const brand of sampleBrands) {
  await test(`logo → palette: ${brand.id}`, async () => {
    const sw = await paletteFromImage(Buffer.from(brand.logo));
    const a = analyzePalette(sw);
    if (brand.expectPrimary === null) return assert.equal(a.kind, "neutral");
    assert.ok(a.primary, "no primary found");
    assert.ok(deltaE(a.primary!, hexToOklch(brand.expectPrimary)) < 0.05, `logo primary ${a.primary!.hex} ≠ ${brand.expectPrimary}`);
  });
}

await test("CSS colours: brand custom properties win over frequency", () => {
  const sw = paletteFromCss(`:root{--brand-primary:#7a3cff} body{color:#333;background:#fff} a{color:#333} p{color:#333}`);
  assert.equal(analyzePalette(sw).family, "violet");
});

await test("website: theme-color + logo + CSS from a local fake homepage", async () => {
  const brand = sampleBrands[0];
  const server = createServer((req, res) => {
    if (req.url === "/") {
      res.setHeader("content-type", "text/html");
      res.end(`<!doctype html><html><head><meta name="theme-color" content="#0e9f9a">
        <link rel="stylesheet" href="/site.css"></head>
        <body><header><img class="site-logo" src="/logo.svg" alt="Tidewater"></header></body></html>`);
    } else if (req.url === "/logo.svg") {
      res.setHeader("content-type", "image/svg+xml"); res.end(brand.logo);
    } else if (req.url === "/site.css") {
      res.setHeader("content-type", "text/css"); res.end(`:root{--color-primary:#0e9f9a} body{color:#0b2545;background:#ffffff}`);
    } else { res.statusCode = 404; res.end(); }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  try {
    await assert.rejects(paletteFromUrl(url), /private address/, "SSRF guard must block localhost by default");
    const p = await paletteFromUrl(url, { allowPrivateHosts: true });
    assert.deepEqual(p.sources.map((s) => s.kind), ["theme-color", "logo", "css"]);
    const a = analyzePalette(p.swatches);
    assert.ok(deltaE(a.primary!, hexToOklch("#0e9f9a")) < 0.05, `site primary ${a.primary?.hex}`);
  } finally { server.close(); }
});

await test("private address detection", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.1", "172.20.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:10.0.0.1"]) {
    assert.ok(isPrivateAddress(ip), ip);
  }
  for (const ip of ["8.8.8.8", "151.101.1.69", "2606:4700::1111"]) assert.ok(!isPrivateAddress(ip), ip);
});

console.log(failures ? `\n${failures} failing` : "\nall passing");
process.exit(failures ? 1 : 0);
