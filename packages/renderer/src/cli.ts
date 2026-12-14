#!/usr/bin/env -S npx tsx
/** pnpm --filter @banner/renderer render <spec.json> [-o out.png] [--debug] */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Renderer } from "./renderer";

const args = process.argv.slice(2);
const specPath = args.find((a) => !a.startsWith("-") && args[args.indexOf(a) - 1] !== "-o");
const oIdx = args.indexOf("-o");
if (!specPath) {
  console.error("usage: render <spec.json> [-o out.png] [--debug]");
  process.exit(1);
}
const renderer = new Renderer();
try {
  const spec = JSON.parse(readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), specPath), "utf8"));
  const out = oIdx > -1 ? resolve(process.env.INIT_CWD ?? process.cwd(), args[oIdx + 1]) : undefined;
  const r = await renderer.render(spec, { outPath: out, debug: args.includes("--debug") });
  console.log(JSON.stringify(r));
} finally {
  await renderer.close();
}
