/**
 * Security regression suite (run before every public deployment):
 * headers, cross-site request blocking, ownership of projects and files, SSRF guard of the
 * "brand colours from a website" fetch, forged photo references, and the abuse limits.
 * Each test uses its own client address (X-Forwarded-For) so limits never leak between tests.
 */
import { expect, test, type APIRequestContext } from "@playwright/test";

const LOGO = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect x="4" y="6" width="28" height="28" rx="7" fill="#e33"/><rect x="40" y="12" width="76" height="16" rx="4" fill="#222"/></svg>`);
let n = 0;
const ip = () => `203.0.113.${(Date.now() + n++) % 250}`;

async function newProject(request: APIRequestContext, xff = ip()) {
  const r = await request.post("/api/projects", { data: { name: "Security" }, headers: { "x-forwarded-for": xff } });
  expect(r.status()).toBe(201);
  return (await r.json()).id as string;
}

test("pages and files carry the security headers", async ({ request }) => {
  const page = await request.get("/en");
  const h = page.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("SAMEORIGIN");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["content-security-policy"]).toContain("frame-ancestors 'self'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-powered-by"]).toBeUndefined();

  // Uploaded files keep their own sandboxed CSP (an uploaded SVG can never run script here).
  const id = await newProject(request);
  const up = await request.post(`/api/projects/${id}/assets`, { multipart: { file: { name: "l.svg", mimeType: "image/svg+xml", buffer: LOGO } } });
  expect(up.status()).toBe(200);
  const file = await request.get(new URL((await up.json()).url).pathname);
  expect(file.status()).toBe(200);
  expect(file.headers()["content-security-policy"]).toContain("sandbox");
  expect(file.headers()["x-content-type-options"]).toBe("nosniff");
});

test("changes sent from another website are refused (CSRF)", async ({ request, baseURL }) => {
  const xff = ip();
  const evil = await request.post("/api/projects", { data: {}, headers: { origin: "https://evil.example", "x-forwarded-for": xff } });
  expect(evil.status()).toBe(403);
  expect((await evil.json()).error.code).toBe("cross_site");
  const signout = await request.post("/api/auth/signout", { headers: { origin: "https://evil.example" } });
  expect(signout.status()).toBe(403);
  // Same site, and server-to-server calls (no Origin), still work.
  expect((await request.post("/api/projects", { data: {}, headers: { origin: baseURL!, "x-forwarded-for": xff } })).status()).toBe(201);
  expect((await request.post("/api/projects", { data: {}, headers: { "x-forwarded-for": xff } })).status()).toBe(201);
});

test("another visitor can't read, change or upload into my project", async ({ request, playwright, baseURL }) => {
  const id = await newProject(request);
  const stranger = await playwright.request.newContext({ baseURL });
  try {
    expect((await stranger.get(`/api/projects/${id}`)).status()).toBe(404);
    expect((await stranger.patch(`/api/projects/${id}`, { data: { name: "pwned" } })).status()).toBe(404);
    expect((await stranger.delete(`/api/projects/${id}`)).status()).toBe(404);
    // Brand logo upload names its project in the form: it must belong to the caller.
    const brand = await stranger.post("/api/brand", { multipart: { projectId: id, logo: { name: "l.svg", mimeType: "image/svg+xml", buffer: LOGO } } });
    expect(brand.status()).toBe(404);
    expect((await stranger.get("/api/projects")).ok()).toBe(true);
    expect(((await (await stranger.get("/api/projects")).json()).projects as { id: string }[]).some((p) => p.id === id)).toBe(false);
  } finally {
    await stranger.dispose();
  }
});

test("a photo can only reference the project's own files", async ({ request, baseURL }) => {
  const id = await newProject(request);
  const other = await newProject(request);
  const forged = [
    { originalKey: "app.db", originalUrl: `${baseURL}/api/files/projects/${id}/x.jpg`, width: 1, height: 1 },
    { originalKey: `projects/${other}/photo/original.jpg`, originalUrl: `${baseURL}/api/files/projects/${other}/photo/original.jpg`, width: 1, height: 1 },
    { originalKey: `projects/${id}/photo/o.jpg`, originalUrl: "http://169.254.169.254/latest/meta-data", width: 1, height: 1 },
    {
      originalKey: `projects/${id}/photo/o.jpg`, originalUrl: `${baseURL}/api/files/projects/${id}/photo/o.jpg`, width: 1, height: 1,
      processed: { id: "x", style: "midnight-glow", files: { cutout: `${baseURL}/api/files/projects/${other}/photo/x/cutout.png` } },
    },
    { originalKey: `projects/${id}/../../app.db`, originalUrl: `${baseURL}/api/files/projects/${id}/a.jpg`, width: 1, height: 1 },
  ];
  for (const photo of forged) {
    const r = await request.patch(`/api/projects/${id}`, { data: { photo } });
    expect(r.status(), JSON.stringify(photo)).toBe(400);
  }
  expect((await request.patch(`/api/projects/${id}`, { data: { photo: null } })).status()).toBe(200);
});

test("brand colours from a website never reach private addresses (SSRF)", async ({ request }) => {
  const xff = ip();
  for (const url of [
    "http://127.0.0.1:3100", "http://localhost:4200/health", "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://[::ffff:7f00:1]/", "http://10.0.0.1/", "http://192.168.1.1/",
    "http://100.64.0.1/", "http://0.0.0.0/", "file:///etc/passwd", "ftp://example.com/",
  ]) {
    const r = await request.post("/api/brand", { data: { url }, headers: { "x-forwarded-for": xff } });
    expect(r.status(), url).toBe(422);
    const msg = (await r.json()).error.message as string;
    // Only our own wording: nothing about sockets, DNS or internal errors.
    expect(msg, url).not.toMatch(/ECONN|ENOTFOUND|socket|fetch failed|getaddrinfo/i);
  }
});

test("sign-in attempts are limited per client address", async ({ request }) => {
  const xff = ip();
  const statuses: number[] = [];
  for (let i = 0; i < 22; i++) {
    const r = await request.post("/api/auth/signin", { data: { email: `nobody${i}@example.com`, password: "wrong-password" }, headers: { "x-forwarded-for": xff } });
    statuses.push(r.status());
  }
  expect(statuses.slice(0, 20).every((s) => s === 401)).toBe(true);
  expect(statuses.at(-1)).toBe(429);
  // Another address is not affected.
  const other = await request.post("/api/auth/signin", { data: { email: "nobody@example.com", password: "x" }, headers: { "x-forwarded-for": ip() } });
  expect(other.status()).toBe(401);
});

test("creating projects is limited per client address", async ({ request }) => {
  const xff = ip();
  let last = 0;
  for (let i = 0; i < 61; i++) last = (await request.post("/api/projects", { data: {}, headers: { "x-forwarded-for": xff } })).status();
  expect(last).toBe(429);
});
