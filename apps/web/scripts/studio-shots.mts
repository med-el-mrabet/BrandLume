/**
 * Studio review screenshots: every quick-start and Studio state × desktop (1440) / tablet (1024) /
 * mobile (390) × dark / light → <out>/<viewport>-<theme>/<state>.png
 *   node apps/web/scripts/studio-shots.mts [out-dir]          (default out/studio)
 *   VP=mobile,tablet → only those viewports · ONLY=<state> → only matching states
 * Needs the full stack (`pnpm dev`). Uses a fictional sample profile and the third-party test
 * photo in services/vision/test_photos (never committed). Exits 1 on console / page errors.
 */
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = resolve(process.argv[2] ?? "out/studio");
const PHOTO = resolve("services/vision/test_photos/selfie.jpg");
const ONLY = process.env.ONLY?.split(",");
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, tablet: { width: 1024, height: 768 }, mobile: { width: 390, height: 844 } } as const;
const THEMES = ["dark", "light"] as const;

const ABOUT = {
  name: "Maya Laurent", role: "Senior Analytics Engineer", company: "Freightline", industry: "data", audience: "logistics teams",
  value: "I turn messy pipelines into numbers leadership trusts.", skills: ["SQL", "dbt", "Snowflake"],
  achievements: ["Cut reporting time from 3 days to 2 hours"], language: "en",
};

/** Projects belong to a visitor cookie: the API calls and every browser context share this one. */
const VISITOR = (await import("node:crypto")).randomBytes(16).toString("hex");
const visitorCookie = () => [{ name: "bs_vid", value: VISITOR, url: BASE }];

async function api(path: string, init?: RequestInit) {
  const r = await fetch(BASE + path, { ...init, headers: { "Content-Type": "application/json", Cookie: `bs_vid=${VISITOR}`, ...init?.headers } });
  if (!r.ok) throw new Error(`${path} → ${r.status}`);
  return r.json();
}

/** One fully generated project (photo + variants + chosen design) reused by every Studio shot. */
async function seedFull(browser: import("@playwright/test").Browser): Promise<string> {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  await ctx.addCookies(visitorCookie());
  const p = await ctx.newPage();
  const { id } = await api("/api/projects", { method: "POST", body: "{}" });
  await api(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify({ about: ABOUT, name: "Maya Laurent" }) });
  await p.goto(`${BASE}/studio/${id}/start`);
  await p.locator("input[type=file]").first().setInputFiles(PHOTO);
  await p.getByText("Your photo is ready").waitFor({ timeout: 240_000 });
  await p.getByRole("button", { name: "Continue" }).last().click();
  await p.getByRole("button", { name: /Generate my 3 best/ }).click();
  await p.getByRole("button", { name: "Edit this design" }).first().waitFor({ timeout: 300_000 });
  await p.getByRole("button", { name: "Edit this design" }).first().click();
  await p.waitForURL(/\/studio\/\w+$/);
  await ctx.close();
  return id;
}

type Shot = { name: string; url: string; act?: (p: Page) => Promise<void>; full?: boolean; skip?: (vp: string) => boolean };

const errors: string[] = [];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const full = process.env.PROJECT ?? (await seedFull(browser));
  const draft = (await api("/api/projects", { method: "POST", body: "{}" })).id;
  const withAbout = (await api("/api/projects", { method: "POST", body: "{}" })).id;
  await api(`/api/projects/${withAbout}`, { method: "PATCH", body: JSON.stringify({ about: ABOUT }) });
  const tab = (n: string) => async (p: Page) => { await p.getByRole("tab", { name: n, exact: true }).click(); };
  const board = (n: string) => async (p: Page) => { await p.getByRole("radio", { name: n, exact: true }).click(); await p.waitForTimeout(1200); };
  const S = `/studio/${full}`;
  // The deliver-warning state edits the headline: it runs on a throwaway copy so no later shot inherits it.
  const scratch = (await api(`/api/projects/${full}/duplicate`, { method: "POST" })).project.id as string;
  const desktopOnly = (vp: string) => vp === "mobile";

  const shots: Shot[] = [
    { name: "01-start-about-empty", url: `/studio/${draft}/start`, full: true },
    { name: "02-start-about-filled", url: `/studio/${draft}/start`, full: true, act: async (p) => {
      await p.getByLabel("Your name").fill(ABOUT.name); await p.getByLabel("Role or title").fill(ABOUT.role);
      await p.getByLabel("Who you help").fill(ABOUT.audience); await p.getByRole("radio", { name: "Data & analytics" }).click();
      await p.getByLabel("What you do, in one sentence").fill(ABOUT.value);
      for (const s of ABOUT.skills) { await p.locator("#skills").fill(s); await p.locator("#skills").press("Enter"); }
    } },
    { name: "03-start-about-validation", url: `/studio/${draft}/start`, act: async (p) => { await p.getByRole("button", { name: "Continue" }).click(); } },
    { name: "04-start-paste", url: `/studio/${draft}/start`, act: tab("Paste text") },
    { name: "05-start-pdf", url: `/studio/${draft}/start`, act: tab("LinkedIn PDF") },
    { name: "06-start-photo-empty", url: `/studio/${withAbout}/start` },
    { name: "07-start-photo-processing", url: `/studio/${withAbout}/start`, act: async (p) => {
      // Hold the stream open after a few steps so the in-progress state is captured.
      await p.route("**/photo/process", async (route) => {
        await route.fulfill({ status: 200, contentType: "text/event-stream", body: ["upload:done", "detect:done", "enhance:skipped", "background:active"].map((x) => { const [s, st] = x.split(":"); return `event: step\ndata: {"step":"${s}","state":"${st}"}\n\n`; }).join("") });
      });
      await p.locator("input[type=file]").first().setInputFiles(PHOTO);
      await p.waitForTimeout(1500);
    } },
    { name: "08-start-photo-error", url: `/studio/${withAbout}/start`, act: async (p) => {
      await p.route("**/photo/process", (route) => route.fulfill({ status: 200, contentType: "text/event-stream",
        body: `event: step\ndata: {"step":"upload","state":"done"}\n\nevent: step\ndata: {"step":"detect","state":"active"}\n\nevent: error\ndata: {"code":"photo_422","message":"We couldn't find a face in this photo. Use a photo where your face is clearly visible."}\n\n` }));
      await p.locator("input[type=file]").first().setInputFiles(PHOTO);
      await p.waitForTimeout(1500);
    } },
    { name: "09-start-photo-done", url: `/studio/${full}/start`, act: async (p) => { await p.getByRole("button", { name: /Photo/ }).click().catch(() => undefined); } },
    { name: "10-start-style", url: `/studio/${full}/start`, full: true, act: async (p) => {
      await p.getByRole("button", { name: /Style/ }).first().click().catch(() => undefined);
      await p.getByRole("button", { name: "Change style" }).click().catch(() => undefined);
      await p.waitForTimeout(2500);
    } },
    { name: "11-start-results", url: `/studio/${full}/start`, full: true },
    { name: "12-start-results-generating", url: `/studio/${full}/start`, act: async (p) => {
      await p.route("**/variants", (route) => route.fulfill({ status: 200, contentType: "text/event-stream",
        body: `event: stage\ndata: {"stage":"render"}\n\nevent: planned\ndata: {"total":6}\n\nevent: rendered\ndata: {"id":"R1","done":2,"total":6,"score":90}\n\n` }));
      await p.getByRole("button", { name: "More variations" }).click();
      await p.waitForTimeout(800);
    } },
    { name: "13-start-demo-gallery", url: "/", full: true, act: async (p) => {
      await p.getByRole("button", { name: /Try with a sample profile/ }).first().click();
      await p.waitForURL(/\/start/, { timeout: 60_000 }); await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {}); await p.waitForTimeout(2500);
    } },
    { name: "20-studio-banner", url: S },
    { name: "21-studio-inline-headline", url: S, act: async (p) => { await p.getByTestId("banner-stage").locator("[data-qa=headline]").click(); } },
    { name: "22-studio-photo-snap", url: S, skip: desktopOnly, act: async (p) => {
      const b = (await p.getByTestId("banner-stage").locator("img[data-photo]").boundingBox())!;
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 3); await p.mouse.down();
      await p.mouse.move(b.x + b.width / 2 + 2, b.y + b.height / 3 + 1, { steps: 3 });
    } },
    { name: "23-studio-style", url: S, act: tab("Style") },
    { name: "23b-studio-style-advanced", url: S, skip: desktopOnly, act: async (p) => {
      await tab("Style")(p); await p.getByRole("radio", { name: "Advanced", exact: true }).click(); await p.waitForTimeout(400);
      await p.getByRole("heading", { name: "Fonts & sizes" }).scrollIntoViewIfNeeded();
    } },
    { name: "24-studio-colours", url: S, act: tab("Colours"), skip: desktopOnly },
    { name: "25-studio-colours-custom-adjusted", url: S, skip: desktopOnly, act: async (p) => {
      await tab("Colours")(p);
      await p.getByLabel("Accent hex code").fill("#1a2b8c");
    } },
    { name: "26-studio-light", url: S, act: tab("Light"), skip: desktopOnly },
    { name: "27-studio-photo", url: S, act: tab("Photo") },
    { name: "28-studio-touchup", url: S, skip: desktopOnly, act: async (p) => { await tab("Photo")(p); await p.getByRole("button", { name: "Open touch-up" }).click(); await p.waitForTimeout(1500); } },
    { name: "29-studio-profile", url: S, act: board("Profile photo") },
    { name: "30-studio-profile-frame", url: S, skip: desktopOnly, act: async (p) => { await board("Profile photo")(p); await p.getByLabel("Show frame area").click(); await p.getByLabel("Vertical").focus(); for (let i = 0; i < 20; i++) await p.keyboard.press("ArrowRight"); } },
    { name: "31-studio-featured", url: S, act: board("Featured cards") },
    { name: "32-studio-posts", url: S, act: board("Posts") },
    { name: "33-studio-history-empty", url: S, act: async (p) => { await p.getByRole("button", { name: "Versions" }).click(); await p.waitForTimeout(800); } },
    { name: "34-studio-history", url: S, act: async (p) => {
      await p.getByRole("button", { name: "Versions" }).click();
      await p.getByLabel("Snapshot name").fill("Blue original"); await p.getByRole("button", { name: "Save", exact: true }).click(); await p.waitForTimeout(1200);
    } },
    { name: "35-studio-compare", url: S, skip: desktopOnly, act: async (p) => {
      await tab("Colours")(p); await p.getByRole("radio", { name: "Cobalt" }).click(); await p.waitForTimeout(600);
      await p.getByRole("button", { name: "Versions" }).click(); await p.getByRole("button", { name: "Compare" }).first().click(); await p.waitForTimeout(800);
    } },
    { name: "36-studio-preview-desktop", url: S, skip: desktopOnly, act: async (p) => { await p.keyboard.press("p"); await p.waitForTimeout(1000); } },
    { name: "37-studio-preview-mobile-zones", url: S, skip: desktopOnly, act: async (p) => {
      await p.keyboard.press("p"); await p.getByRole("dialog").getByRole("radio", { name: "Mobile" }).click(); await p.getByRole("dialog").getByLabel("Safe zones").click(); await p.waitForTimeout(800);
    } },
    { name: "38-studio-shortcuts", url: S, skip: desktopOnly, act: async (p) => { await p.keyboard.press("?"); } },
    { name: "39-studio-deliver-warning", url: `/studio/${scratch}`, act: async (p) => {
      await p.getByTestId("banner-stage").locator("[data-qa=headline]").click();
      await p.getByRole("dialog").getByRole("textbox").fill("A much longer headline that keeps going and going here");
      await p.keyboard.press("Escape"); await p.waitForTimeout(4000);
      await p.getByTestId("deliver").click();
    } },
    { name: "40-studio-checks-drawer", url: S, skip: (vp) => vp === "desktop", act: async (p) => { await p.getByRole("button", { name: "Quality checks" }).click(); await p.waitForTimeout(800); } },
    { name: "41-studio-tour", url: S, act: async (p) => { await p.getByTestId("tour-start").click(); await p.waitForTimeout(700); } },
    { name: "42-studio-tour-style", url: S, skip: desktopOnly, act: async (p) => { await p.getByTestId("tour-start").click(); await p.getByTestId("tour-next").click(); await p.waitForTimeout(700); } },
    { name: "50-my-designs", url: "/studio", full: true },
    { name: "51-deliver-entry", url: `/studio/${full}/deliver` },
  ];

  for (const [vpName, vp] of Object.entries(VIEWPORTS).filter(([n]) => !process.env.VP || process.env.VP.split(",").includes(n))) {
    for (const theme of THEMES) {
      const dir = join(OUT, `${vpName}-${theme}`);
      mkdirSync(dir, { recursive: true });
      for (const s of shots) {
        if (ONLY && !ONLY.some((o) => s.name.includes(o))) continue;
        if (s.skip?.(vpName)) continue;
        const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vpName === "mobile" ? 2 : 1 });
        await ctx.addCookies(visitorCookie());
        await ctx.addInitScript((th) => localStorage.setItem("theme", th), theme);
        const p = await ctx.newPage();
        p.on("console", (m) => { if (m.type() === "error") errors.push(`${s.name} ${vpName} ${theme}: ${m.text().slice(0, 200)}`); });
        p.on("pageerror", (e) => errors.push(`${s.name} ${vpName} ${theme}: ${e.message.slice(0, 200)}`));
        // Some states poll (photo processing): "networkidle" may never come, so cap it.
        await p.goto(BASE + s.url, { waitUntil: "load" });
        await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
        await p.waitForTimeout(1500);
        try { await s.act?.(p); } catch (e) { errors.push(`${s.name} ${vpName} ${theme}: action failed: ${(e as Error).message.split("\n")[0]}`); }
        await p.waitForTimeout(1200);
        await p.screenshot({ path: join(dir, `${s.name}.png`), fullPage: s.full ?? false });
        await ctx.close();
      }
      console.log(`✓ ${vpName}-${theme}`);
    }
  }
  console.log(`project used: ${full}`);
} finally {
  await browser.close();
}
if (!existsSync(PHOTO)) console.warn("test photo missing");
if (errors.length) {
  console.error(`\n${errors.length} error(s):\n${errors.join("\n")}`);
  process.exit(1);
}
