#!/usr/bin/env node
/**
 * `pnpm dev` — starts everything the Studio needs, with prefixed logs:
 *   web     Next.js app              http://localhost:3000
 *   engine  renders + scorer + art director (Playwright)   http://localhost:4200
 *   vision  photo pipeline (Python, optional)              http://localhost:8100
 * Ollama (local copywriter) is optional: without it, copy is built from the user's own words.
 * `pnpm dev:web` starts the web app alone.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const colors = { web: 36, engine: 35, vision: 33, info: 90 };
const tag = (name) => `\x1b[${colors[name]}m${name.padEnd(6)}\x1b[0m │ `;
const procs = [];

function run(name, cmd, args, opts = {}) {
  const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, FORCE_COLOR: "1" }, ...opts });
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (d) => {
      buf += d;
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const l of lines) out.write(tag(name) + l + "\n");
    });
  };
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  p.on("exit", (code) => process.stdout.write(tag(name) + `exited (${code ?? "signal"})\n`));
  procs.push(p);
}

run("web", "pnpm", ["--filter", "web", "dev"]);
run("engine", "pnpm", ["--filter", "@banner/art-director", "dev"]);
if (existsSync("services/vision/.venv/bin/uvicorn")) {
  run("vision", ".venv/bin/uvicorn", ["app.main:app", "--port", "8100"], { cwd: "services/vision" });
} else {
  process.stdout.write(tag("info") + "vision service not set up (photos will be skipped) — see services/vision/README.md\n");
}
fetch("http://localhost:11434/api/tags").then(
  () => process.stdout.write(tag("info") + "Ollama found: AI copy suggestions on\n"),
  () => process.stdout.write(tag("info") + "Ollama not running: copy is built from your own words (install from ollama.com, then `ollama pull qwen2.5:7b`)\n"),
);

const stop = () => { for (const p of procs) p.kill("SIGTERM"); setTimeout(() => process.exit(0), 500); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
