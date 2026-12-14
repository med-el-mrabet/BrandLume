/** Renders every test spec × every style to <repo>/out. `pnpm render:test [--debug]` */
import { join } from "node:path";
import { testSpecs, themes } from "@banner/templates";
import { OUT_DIR } from "./paths";
import { Renderer } from "./renderer";

const debug = process.argv.includes("--debug");
const renderer = new Renderer();
try {
  for (const style of Object.keys(themes)) {
    for (const [name, spec] of Object.entries(testSpecs)) {
      const out = join(OUT_DIR, `${style}--${name}${debug ? "--debug" : ""}.png`);
      const r = await renderer.render({ ...spec, style }, { outPath: out, debug });
      console.log(`${r.cached ? "cache" : "render"}  ${r.hash.slice(0, 12)}  ${out}`);
    }
  }
} finally {
  await renderer.close();
}
