/**
 * Renders the fictional showcase profiles (packages/templates/src/showcase.ts) with the real
 * engine into apps/web/public/samples/<id>.webp (1584 wide, + manifest.json with each verdict) for the
 * landing page. Fails if any sample doesn't pass the art director.
 * `pnpm samples`
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { localizedSample, showcaseSamples, teamSamples, type SampleLang } from "@banner/templates";
import { REPO_ROOT } from "./paths";
import { Renderer } from "./renderer";

const outDir = join(REPO_ROOT, "apps/web/public/samples");
mkdirSync(outDir, { recursive: true });
const renderer = new Renderer();
const manifest: Record<string, { hash: string; pass: boolean }> = {};
let failed = 0;
try {
  // Every sample in both UI languages: <id>.webp (EN) and <id>.fr.webp (FR).
  for (const base of [...showcaseSamples, ...teamSamples]) for (const lang of ["en", "fr"] as SampleLang[]) {
    const s = localizedSample(base, lang);
    const name = `${s.id}${lang === "fr" ? ".fr" : ""}`;
    const r = await renderer.render(s.spec);
    // 2× PNG → 1584-wide WebP (Lanczos), crisp at the sizes the landing shows. High quality + smart
    // chroma subsampling so the person's skin and colours stay true (photo-fidelity rule).
    await sharp(r.path).resize(1584, undefined, { kernel: "lanczos3" }).webp({ quality: 92, smartSubsample: true }).toFile(join(outDir, `${name}.webp`));
    manifest[name] = { hash: r.hash.slice(0, 12), pass: r.review.pass };
    if (!r.review.pass) failed++;
    const bad = r.review.criteria.filter((c) => !c.pass).map((c) => `${c.id}: ${c.summary}`);
    console.log(`${r.review.pass ? "✓" : "✗"} ${name}${bad.length ? `  ${bad.join(" · ")}` : ""}`);
  }
} finally {
  await renderer.close();
}
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
process.exitCode = failed ? 1 : 0;
