/**
 * Minimal render service.
 *   POST /render  body: BannerSpec JSON → image/png
 *                 headers: X-Spec-Hash, X-Cache: HIT|MISS, X-Safe-Zone: pass|fail, X-Art-Director-Score
 *   POST /review  body: BannerSpec JSON → { hash, review, layout } (art-director scorecard)
 *   GET  /health  → ok
 */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { ZodError } from "zod";
import { Renderer } from "./renderer";

const PORT = Number(process.env.RENDERER_PORT ?? 4100);
const MAX_BODY = 256 * 1024;
const renderer = new Renderer();

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") return void res.end("ok");
  const path = req.url?.split("?")[0];
  if (req.method !== "POST" || (path !== "/render" && path !== "/review")) {
    res.statusCode = 404;
    return void res.end("not found");
  }
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) {
      res.statusCode = 413;
      return void res.end("spec too large");
    }
  }
  try {
    const debug = new URL(req.url ?? "/", "http://x").searchParams.get("debug") === "1";
    const r = await renderer.render(JSON.parse(body), { debug });
    const safeZone = r.review.criteria.find((c) => c.id === "safe-zone");
    res.setHeader("X-Spec-Hash", r.hash);
    res.setHeader("X-Cache", r.cached ? "HIT" : "MISS");
    res.setHeader("X-Safe-Zone", safeZone?.pass ? "pass" : "fail");
    res.setHeader("X-Art-Director-Score", String(r.review.score));
    if (path === "/review") {
      res.setHeader("Content-Type", "application/json");
      return void res.end(JSON.stringify({ hash: r.hash, review: r.review, layout: r.layout }));
    }
    res.setHeader("Content-Type", "image/png");
    res.end(readFileSync(r.path));
  } catch (err) {
    res.statusCode = err instanceof ZodError || err instanceof SyntaxError ? 400 : 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: err instanceof ZodError ? err.issues : String(err) }));
  }
});

server.listen(PORT, () => console.log(`renderer listening on http://localhost:${PORT}`));
const shutdown = async () => {
  server.close();
  await renderer.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
