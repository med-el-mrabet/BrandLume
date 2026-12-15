/**
 * Renders the fictional showcase profiles (packages/templates/src/showcase.ts) with the real
 * engine into apps/web/public/samples/<id>.webp (1584 wide, + manifest.json with each verdict) for the
 * landing page. Fails if any sample doesn't pass the art director.
 * `pnpm samples`
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { showcaseSamples, teamSamples } from "@banner/templates";
import { REPO_ROOT } from "./paths";
import { Renderer } from "./renderer";

const outDir = join(REPO_ROOT, "apps/web/public/samples");
mkdirSync(outDir, { recursive: true });
const renderer = new Renderer();
const manifest: Record<string, { hash: string; pass: boolean }> = {};
let failed = 0;
try {
  for (const s of [...showcaseSamples, ...teamSamples]) {
    const r = await renderer.render(s.spec);
    // 2× PNG → 1584-wide WebP: crisp at the sizes the landing shows, ~10× lighter.
    await sharp(r.path).resize(1584).webp({ quality: 86 }).toFile(join(outDir, `${s.id}.webp`));
    manifest[s.id] = { hash: r.hash.slice(0, 12), pass: r.review.pass };
    if (!r.review.pass) failed++;
    const bad = r.review.criteria.filter((c) => !c.pass).map((c) => `${c.id}: ${c.summary}`);
    console.log(`${r.review.pass ? "✓" : "✗"} ${s.id}${bad.length ? `  ${bad.join(" · ")}` : ""}`);
  }
} finally {
  await renderer.close();
}
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
process.exitCode = failed ? 1 : 0;
