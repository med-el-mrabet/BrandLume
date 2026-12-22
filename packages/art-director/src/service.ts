/**
 * Studio engine — local HTTP service used by the web app's API routes (Playwright and Chromium
 * can't run inside the Next.js bundle). Started by `pnpm dev` next to the web app and vision.
 *   GET  /health
 *   POST /score     { spec }  → deterministic scorecard from a real render (cached by spec hash)
 *   POST /variants  { profile, copy, style, brand?, photo?, lightSeed?, outDir } → text/event-stream
 *                    planned {total} · rendered {id, done, total, score} · result {variants} · error
 *   POST /export    { outDir, lang, slug, person, spec, profile?, featured, posts } → text/event-stream
 *                    stage {stage} · item {kind, done, total} · result {files, zip, guide, review} · error
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { isAbsolute, join, resolve, sep } from "node:path";
import { ZodError } from "zod";
import { BannerSpec, type BannerSpecInput, type BrandInput } from "@banner/templates";
import { Renderer } from "@banner/renderer";
import { Profile } from "./profile";
import type { Copy } from "./copy/copywriter";
import { MY_CRITERIA, fixesForRendererCriteria } from "./criteria";
import { directVariant, overall } from "./director";
import { generateVariants } from "./variants";
import type { Tunable } from "./fixes";
import { REPO_ROOT } from "./config";
import { exportKit, type ExportReq } from "./export";

const PORT = Number(process.env.ENGINE_PORT ?? 4200);
/** Internal service (writes files to paths it is sent): never listen on a public interface by default. */
const HOST = process.env.ENGINE_HOST ?? "127.0.0.1";
/** When set (Docker: the shared /data volume), outputs may only be written inside it. */
const OUT_ROOT = process.env.STORAGE_DIR ? resolve(process.env.STORAGE_DIR) : null;
const outDirOk = (d: unknown) => typeof d === "string" && isAbsolute(d) && !d.split(/[\\/]/).includes("..")
  && (!OUT_ROOT || resolve(d).startsWith(OUT_ROOT + sep));
const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";
const MAX_BODY = 2 * 1024 * 1024;
const renderer = new Renderer({ baseUrl: WEB_URL, autoStartServer: false });

/** One render at a time (single Chromium page); queued requests wait their turn. */
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = chain.then(job);
  chain = run.catch(() => undefined);
  return run;
}

async function body(req: IncomingMessage): Promise<unknown> {
  let s = "";
  for await (const chunk of req) {
    s += chunk;
    if (s.length > MAX_BODY) throw Object.assign(new Error("body too large"), { status: 413 });
  }
  return JSON.parse(s || "{}");
}

function json(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

export async function scoreSpec(spec: BannerSpecInput) {
  const r = await serial(() => renderer.render(spec));
  const mine = MY_CRITERIA.map((f) => f(r.layout, spec as Tunable));
  const all = [...r.review.criteria, ...mine.map((m) => m.criterion)];
  const card = overall(all);
  const fixes = [...fixesForRendererCriteria(r.review.criteria, spec as Tunable, r.layout), ...mine.flatMap((m) => m.fixes)];
  return {
    overall: card.overall, hardFail: card.hardFail, hash: r.hash, png: r.path, layout: { headlineSize: r.layout.headlineSize, boxes: r.layout.boxes },
    criteria: all.map((c) => ({ id: c.id, label: c.label, score: c.score, pass: c.pass, soft: c.soft, summary: c.summary })),
    fixes: fixes.map((f) => ({ field: f.field, value: f.value, reason: f.reason })),
  };
}

type VariantsReq = { profile: unknown; copy: Copy; style: string; brand?: BrandInput; photo?: BannerSpecInput["photo"]; lightSeed?: number; lang?: string; outDir: string };

async function variants(req: VariantsReq, send: (event: string, data: unknown) => void) {
  const profile = Profile.parse(req.profile);
  const list = generateVariants({ ...profile, style: req.style }, req.copy, { hasPhoto: !!req.photo }).map((v) => ({
    ...v,
    spec: {
      ...v.spec,
      ...(req.lang ? { lang: req.lang as "en" } : {}),
      ...(req.photo ? { photo: req.photo } : {}),
      ...(req.brand ? { brand: req.brand } : {}),
      ...(req.lightSeed !== undefined ? { lightSeed: req.lightSeed } : {}),
    },
  }));
  send("planned", { total: list.length });
  const results = [];
  for (const v of list) {
    const r = await serial(() => directVariant("v", v, { renderer, judge: null, outDir: req.outDir, logFile: join(req.outDir, "scores.jsonl") }));
    results.push(r);
    send("rendered", { id: v.id, done: results.length, total: list.length, score: r.best.score.overall });
  }
  // Hard failures always rank last, then by score.
  const ranked = results.sort((a, b) => Number(a.best.score.hardFail) - Number(b.best.score.hardFail) || b.best.score.overall - a.best.score.overall);
  send("result", {
    variants: ranked.slice(0, 3).map((r) => ({
      id: r.id, spec: r.best.spec, score: r.best.score.overall, hardFail: r.best.score.hardFail, png: r.best.png,
      criteria: r.best.score.criteria.map((c) => ({ id: c.id, label: c.label, score: c.score, pass: c.pass, soft: c.soft, summary: c.summary })),
    })),
  });
}

const server = createServer(async (req, res) => {
  const path = req.url?.split("?")[0];
  if (req.method === "GET" && path === "/health") return json(res, 200, { ok: true });
  try {
    if (req.method === "POST" && path === "/score") {
      const { spec } = (await body(req)) as { spec: unknown };
      BannerSpec.parse(spec);
      return json(res, 200, await scoreSpec(spec as BannerSpecInput));
    }
    if (req.method === "POST" && path === "/variants") {
      const input = (await body(req)) as VariantsReq;
      if (!outDirOk(input.outDir)) return json(res, 400, { error: "outDir must be an absolute path inside storage" });
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
      const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      try {
        await variants(input, send);
      } catch (e) {
        console.error("[variants]", e);
        send("error", { code: "render_failed", message: "We couldn't render your designs. Please try again." });
      }
      return void res.end();
    }
    if (req.method === "POST" && path === "/export") {
      const input = (await body(req)) as ExportReq;
      if (!outDirOk(input.outDir)) return json(res, 400, { error: "outDir must be an absolute path inside storage" });
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
      const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      try {
        // One export at a time on the shared Chromium (captures queue behind scoring renders).
        send("result", await serial(() => exportKit(input, renderer, send)));
      } catch (e) {
        console.error("[export]", e);
        send("error", { code: "export_failed", message: "We couldn't build your kit. Please try again." });
      }
      return void res.end();
    }
    json(res, 404, { error: "not found" });
  } catch (err) {
    const status = (err as { status?: number }).status ?? (err instanceof ZodError || err instanceof SyntaxError ? 400 : 500);
    if (status === 500) console.error("[engine]", err);
    json(res, status, { error: err instanceof ZodError ? err.issues : status === 500 ? "internal error" : String(err) });
  }
});

server.listen(PORT, HOST, () => console.log(`studio engine on http://${HOST}:${PORT} (renders ${WEB_URL}, repo ${REPO_ROOT})`));
const shutdown = async () => {
  server.close();
  await renderer.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
