/** Pixel-compare PNGs with the same name in two directories.  compare <dirA> <dirB> */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { PNG } from "pngjs";

const base = process.env.INIT_CWD ?? process.cwd();
const [a, b] = process.argv.slice(2).map((p) => resolve(base, p));
if (!a || !b) {
  console.error("usage: compare <dirA> <dirB>");
  process.exit(1);
}
let failed = 0;
for (const name of readdirSync(a).filter((f) => f.endsWith(".png"))) {
  const pa = PNG.sync.read(readFileSync(join(a, name)));
  let pb: PNG;
  try {
    pb = PNG.sync.read(readFileSync(join(b, name)));
  } catch {
    console.log(`MISSING   ${name}`);
    failed++;
    continue;
  }
  if (pa.width !== pb.width || pa.height !== pb.height) {
    console.log(`SIZE      ${name}  ${pa.width}x${pa.height} vs ${pb.width}x${pb.height}`);
    failed++;
    continue;
  }
  let diff = 0;
  for (let i = 0; i < pa.data.length; i += 4) {
    if (pa.data[i] !== pb.data[i] || pa.data[i + 1] !== pb.data[i + 1] ||
        pa.data[i + 2] !== pb.data[i + 2] || pa.data[i + 3] !== pb.data[i + 3]) diff++;
  }
  console.log(`${diff === 0 ? "IDENTICAL" : "DIFFERENT"} ${name}  (${pa.width}x${pa.height}, ${diff} px differ)`);
  if (diff) failed++;
}
process.exit(failed ? 1 : 0);
