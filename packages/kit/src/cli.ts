#!/usr/bin/env tsx
/**
 * banner-kit <kit.json> [--photo face.jpg] [-o out/kits/<name>]
 * One spec → every kit file at 2×, review.json (art-director scores), overview.pdf and a ZIP.
 * Needs the web app (auto-started) and, with --photo, the vision service (VISION_URL, default :8100).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OUT_DIR } from "@banner/renderer";
import { buildKit, slug } from "./build";

const args = process.argv.slice(2);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a, i) => !a.startsWith("-") && !["--photo", "-o"].includes(args[i - 1] ?? ""));
if (!file) { console.error("usage: banner-kit <kit.json> [--photo face.jpg] [-o dir]"); process.exit(2); }
const spec = JSON.parse(readFileSync(file, "utf8"));
const res = await buildKit(spec, { outDir: opt("-o") ?? join(OUT_DIR, "kits", slug(spec.person?.name ?? "kit")), photoFile: opt("--photo") });
const failing = res.items.filter((i) => !i.pass);
console.log(failing.length ? `✗ ${failing.length} item(s) still below the bar: ${failing.map((i) => i.item).join(", ")}` : `✓ all ${res.items.length} items pass`);
process.exitCode = failing.length ? 1 : 0;
