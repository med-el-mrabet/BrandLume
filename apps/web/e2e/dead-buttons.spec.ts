/**
 * Dead button audit: crawls every page (and every Studio tab / artboard state), clicks every
 * visible button, link, tab, radio, switch and upload control, and fails when a click does
 * nothing, navigates to an error page (≥ 400), or anything logs a console error / page error /
 * failed same-origin request. Each click starts from a fresh page load so results are independent.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { SAMPLE_ABOUT, sampleDoc, seedDraftProject, seedStudioProject } from "./fixtures";

type Scenario = { name: string; url: string; setup?: (p: Page) => Promise<void>; reset?: () => Promise<void> };

const CANDIDATES = [
  "a[href]", "button", "[role=button]", "[role=tab]", "[role=radio]", "[role=switch]", "[role=menuitem]", "summary",
  "label:has(> input[type=file])", "label:has(input[type=file].sr-only)",
].join(",");

/** Same-signature controls (e.g. 12 gallery cards) are sampled, not all clicked. */
const PER_SIGNATURE = 2;

async function settle(p: Page) {
  await p.waitForLoadState("domcontentloaded");
  await p.waitForLoadState("networkidle").catch(() => undefined);
  await p.waitForTimeout(300);
}

async function open(p: Page, s: Scenario) {
  // A previous click may have switched the UI language (next-intl cookie) or theme: start clean.
  await p.context().clearCookies();
  // Clicks autosave into the seeded project: put it back so every probe starts from the same page.
  await s.reset?.();
  await p.goto(s.url);
  await settle(p);
  if (s.setup) { await s.setup(p); await p.waitForTimeout(300); }
}

/** Visible, enabled candidates (outside open dialogs) with a stable signature. */
async function scan(p: Page, scope = "body"): Promise<{ index: number; sig: string; label: string }[]> {
  return p.evaluate(({ sel, scope }) => {
    const root = document.querySelector(scope) ?? document.body;
    const all = Array.from(root.querySelectorAll<HTMLElement>(sel));
    return all.flatMap((el, index) => {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      const disabled = (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true" || el.closest("fieldset:disabled");
      // sr-only skip links are keyboard-only (1 px); they're covered by the keyboard tests, not clicks.
      if (r.width <= 2 || r.height <= 2 || st.visibility === "hidden" || st.pointerEvents === "none" || disabled) return [];
      if (el.closest("[inert],[aria-hidden=true]")) return [];
      // Keyboard-only skip links (sr-only until focused).
      if (el.matches(".sr-only") || el.getAttribute("href") === "#main") return [];
      // Already-active tab / radio / segment / current page: clicking again is correctly a no-op.
      if (el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-checked") === "true" || el.getAttribute("aria-pressed") === "true" || el.getAttribute("data-state") === "on"
        || ["page", "step", "true"].includes(el.getAttribute("aria-current") ?? "")) return [];
      if (scope === "body" && el.closest("[role=dialog]")) return [];
      const label = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const href = el.getAttribute("href") ?? "";
      return [{ index, sig: `${el.tagName}|${el.getAttribute("role") ?? ""}|${label}|${href}`, label: label || el.outerHTML.slice(0, 80) }];
    });
  }, { sel: CANDIDATES, scope });
}

/** Index of the n-th control with this signature on the CURRENT page (content may shift between loads). */
async function resolve(p: Page, sig: string, n: number): Promise<number> {
  const items = (await scan(p)).filter((x) => x.sig === sig);
  return items[n]?.index ?? -1;
}

/** Click one control and report whether anything observable happened. */
async function probe(p: Page, loc: Locator): Promise<{ ok: boolean; why: string; opensDialog: boolean }> {
  const before = p.url();
  await p.evaluate(() => {
    const w = window as unknown as { __mut: number; __obs?: MutationObserver };
    w.__mut = 0;
    w.__obs?.disconnect();
    w.__obs = new MutationObserver((records) => {
      for (const m of records) {
        const t = m.target as Element;
        // Tooltips opening on hover/focus are not an effect of the click.
        if (t.closest?.("[role=tooltip],[data-radix-popper-content-wrapper]")) continue;
        if (m.type === "attributes" && m.attributeName === "data-state" && /open|closed/.test((t.getAttribute("data-state") ?? "") + (m.oldValue ?? "")) && t.hasAttribute("data-slot-tooltip")) continue;
        if (m.type === "childList" && Array.from(m.addedNodes).every((n) => (n as Element).querySelector?.("[role=tooltip]") || (n as Element).getAttribute?.("role") === "tooltip")) continue;
        w.__mut++;
      }
    });
    w.__obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true, attributeOldValue: true });
  });
  let chooser = false, popup = false, download = false, badStatus = 0;
  const onChooser = () => { chooser = true; };
  const onPopup = () => { popup = true; };
  const onDownload = () => { download = true; };
  const onResponse = (r: import("@playwright/test").Response) => {
    if (r.request().isNavigationRequest() && r.frame() === p.mainFrame() && r.status() >= 400) badStatus = r.status();
  };
  p.on("filechooser", onChooser); p.on("popup", onPopup); p.on("download", onDownload); p.on("response", onResponse);
  try {
    await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => undefined);
    await loc.click({ timeout: 5000 });
  } catch (e) {
    return { ok: false, why: `not clickable: ${(e as Error).message.split("\n")[0]}`, opensDialog: false };
  } finally {
    // Client navigations in dev can take a few seconds (on-demand compile): poll for any effect.
    for (let t = 0; t < 20; t++) {
      await p.waitForTimeout(200);
      if (p.url() !== before || chooser || popup || download) break;
      const m = await p.evaluate(() => (window as unknown as { __mut?: number }).__mut ?? 1).catch(() => 1);
      if (m > 0 && t >= 2) break;
    }
    await p.waitForLoadState("domcontentloaded").catch(() => undefined);
    p.off("filechooser", onChooser); p.off("popup", onPopup); p.off("download", onDownload); p.off("response", onResponse);
  }
  if (badStatus) return { ok: false, why: `navigated to an error page (${badStatus}) at ${p.url()}`, opensDialog: false };
  const navigated = p.url() !== before;
  const mut = navigated ? 0 : await p.evaluate(() => (window as unknown as { __mut: number }).__mut).catch(() => 1);
  const opensDialog = !navigated && (await p.locator("[role=dialog]:visible").count()) > 0;
  const ok = navigated || chooser || popup || download || mut > 0;
  return { ok, why: ok ? "" : "click had no visible effect", opensDialog };
}

const tab = (name: string) => async (p: Page) => { await p.getByRole("tab", { name, exact: true }).click(); };
const board = (name: string) => async (p: Page) => { await p.getByRole("radio", { name, exact: true }).click(); await p.waitForTimeout(800); };

/** Scenario URLs use placeholders filled with seeded project ids. */
const SCENARIOS: Scenario[] = [
  { name: "landing", url: "/" },
  { name: "landing fr", url: "/fr" },
  { name: "my designs", url: "/studio" },
  { name: "quick start · about", url: "/studio/{draft}/start" },
  { name: "quick start · paste", url: "/studio/{draft}/start", setup: tab("Paste text") },
  { name: "quick start · pdf", url: "/studio/{draft}/start", setup: tab("LinkedIn PDF") },
  { name: "studio · content", url: "/studio/{studio}" },
  { name: "studio · style", url: "/studio/{studio}", setup: tab("Style") },
  { name: "studio · colours", url: "/studio/{studio}", setup: tab("Colours") },
  { name: "studio · light", url: "/studio/{studio}", setup: tab("Light") },
  { name: "studio · photo", url: "/studio/{studio}", setup: tab("Photo") },
  { name: "studio · profile", url: "/studio/{studio}", setup: board("Profile photo") },
  { name: "studio · featured", url: "/studio/{studio}", setup: board("Featured cards") },
  { name: "studio · posts", url: "/studio/{studio}", setup: board("Posts") },
  { name: "deliver", url: "/studio/{studio}/deliver" },
  { name: "preview", url: "/preview" },
  { name: "design system", url: "/design" },
];

test.describe.configure({ mode: "parallel" });
// Seeding (API request context) and browsing (page) use separate cookie jars, and every probe clears
// cookies: the test-only owner override (honoured only with STUDIO_TEST_HOOKS=1) keeps the seeded
// projects reachable from both.
test.use({ extraHTTPHeaders: { "x-test-all-owners": "1" } });

for (const base of SCENARIOS) {
  test(`dead button audit · ${base.name}`, async ({ page }) => {
    const request = page.request;
    test.setTimeout(20 * 60_000);
    const ids = { studio: await seedStudioProject(request), draft: await seedDraftProject(request) };
    const reset = base.url.includes("{studio}")
      ? async () => { await request.patch(`/api/projects/${ids.studio}`, { data: { about: SAMPLE_ABOUT, doc: sampleDoc(), stage: "studio" } }); }
      : base.url.includes("{draft}")
        ? async () => { await request.patch(`/api/projects/${ids.draft}`, { data: { about: null, photo: null, variants: null, doc: null, stage: "start" } }); }
        : undefined;
    const s: Scenario = { ...base, reset, url: base.url.replace("{studio}", ids.studio).replace("{draft}", ids.draft) };

    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(`[console] ${page.url()} ${m.text().slice(0, 200)}`); });
    page.on("pageerror", (e) => errors.push(`[pageerror] ${page.url()} ${e.message.slice(0, 200)}`));
    page.on("response", (r) => {
      if (r.url().startsWith("http://localhost:3000") && r.status() >= 500) errors.push(`[http ${r.status()}] ${r.url()}`);
    });

    const dead: string[] = [];
    let clicked = 0;
    await open(page, s);
    const items = await scan(page);
    const seen = new Map<string, number>();
    for (const it of items) {
      const n = seen.get(it.sig) ?? 0;
      if (n >= PER_SIGNATURE) continue;
      seen.set(it.sig, n + 1);
      await open(page, s);
      const idx = await resolve(page, it.sig, n);
      if (idx < 0) continue;
      const r = await probe(page, page.locator(CANDIDATES).nth(idx));
      clicked++;
      if (!r.ok) dead.push(`“${it.label}” — ${r.why}`);
      // One level into dialogs/sheets opened by this control.
      if (r.opensDialog) {
        const inner = await scan(page, "[role=dialog]");
        const innerSeen = new Set<string>();
        for (const d of inner) {
          if (innerSeen.has(d.sig)) continue;
          innerSeen.add(d.sig);
          await open(page, s);
          const oi = await resolve(page, it.sig, n);
          if (oi < 0) continue;
          const ok = await page.locator(CANDIDATES).nth(oi).click({ timeout: 5000 }).then(() => true, () => false);
          if (!ok) continue;
          await page.waitForTimeout(500);
          const dl = page.locator("[role=dialog]").last().locator(CANDIDATES).nth(d.index);
          if (!(await dl.isVisible().catch(() => false))) continue;
          const rr = await probe(page, dl);
          clicked++;
          if (!rr.ok) dead.push(`dialog of “${it.label}” › “${d.label}” — ${rr.why}`);
        }
      }
    }
    console.log(`${s.name}: ${clicked} controls clicked, ${dead.length} dead`);
    expect(dead, `dead controls on ${s.name}:\n${dead.join("\n")}`).toEqual([]);
    expect(errors, `errors on ${s.name}:\n${errors.join("\n")}`).toEqual([]);
  });
}
