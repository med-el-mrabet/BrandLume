/**
 * Runs the art director on the 4 sample profiles → out/art-director/ (PNGs, results.json,
 * scores.jsonl log, contact-sheet.html/png). 100 % local: Ollama if running, else rule copy.
 *   pnpm --filter @banner/art-director test:profiles [profile-id ...]
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Renderer } from "@banner/renderer";
import { OUT_DIR } from "./config";
import { pickCopywriter } from "./copy/copywriter";
import { direct, type DirectorResult } from "./director";
import { pickJudge } from "./premium";
import { Profile } from "./profile";
import { sampleProfiles } from "./profiles";
import { writeContactSheet } from "./sheet";

const only = process.argv.slice(2);
const profiles = sampleProfiles.map((p) => Profile.parse(p)).filter((p) => !only.length || only.includes(p.id));
rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });

// Phase 1: all copy first (text model loaded once), then unload before the vision model.
const copywriter = await pickCopywriter();
console.log(`copywriter: ${copywriter.name}`);
const copies = new Map<string, Awaited<ReturnType<typeof copywriter.write>>>();
for (const p of profiles) {
  const t = Date.now();
  copies.set(p.id, await copywriter.write(p));
  console.log(`  copy ${p.id}: ${((Date.now() - t) / 1000).toFixed(1)}s (${copies.get(p.id)!.source})`);
}

// Phase 2: render, score, fix, re-score.
const judge = await pickJudge();
console.log(`premium judge: ${judge?.name ?? "skipped (Ollama vision model not available)"}`);
const renderer = new Renderer();
const runs: { profile: Profile; result: DirectorResult; judge: string }[] = [];
try {
  for (const p of profiles) {
    const t = Date.now();
    const result = await direct(p, copies.get(p.id)!, { renderer, judge, outDir: OUT_DIR, logFile: join(OUT_DIR, "scores.jsonl") });
    runs.push({ profile: p, result, judge: judge?.name ?? "none" });
    console.log(`  ${p.id}: ${((Date.now() - t) / 1000).toFixed(0)}s  top3 ${result.top3.map((v) => `${v.id}=${(v.best.score.overall / 10).toFixed(1)}`).join(" ")}`);
  }
} finally {
  await renderer.close();
  await judge?.close();
}
writeFileSync(join(OUT_DIR, "results.json"), JSON.stringify(runs.map((r) => r.result), null, 2));
console.log("sheet:", await writeContactSheet(OUT_DIR, runs));
