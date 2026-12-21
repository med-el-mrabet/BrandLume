/**
 * Regression: Social proof › Logos. Names AND uploaded logos must show in the banner (an uploaded
 * logo's URL used to be cut to 24 characters by the guardrails → broken image, nothing shown).
 * Screenshots → out/e2e-logos.
 */
import { expect, test } from "@playwright/test";
import { sampleDoc, SAMPLE_ABOUT } from "./fixtures";

const SHOTS = "../../out/e2e-logos";
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 48"><rect x="0" y="10" width="28" height="28" rx="7" fill="#e33"/><path d="M40 14h20v6H47v4h11v6H47v10h-7z" fill="#222"/><rect x="66" y="14" width="140" height="22" rx="4" fill="#222"/></svg>`;

for (const style of ["editorial-blush", "midnight-glow"]) {
  test(`client logos (names + uploaded image) show in the banner · ${style}`, async ({ page }) => {
    const request = page.request;
    const { id } = await (await request.post("/api/projects", { data: { name: `Logos · ${style}` } })).json();
    const doc = sampleDoc();
    doc.banner.style = style;
    await request.patch(`/api/projects/${id}`, { data: { about: SAMPLE_ABOUT, doc, stage: "studio" } });
    const failed: string[] = [];
    const errors: string[] = [];
    page.on("response", (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.goto(`/studio/${id}`);
    const stage = page.getByTestId("banner-stage");
    await expect(stage.locator("[data-qa=headline]")).toBeVisible({ timeout: 60_000 });

    await page.getByRole("radio", { name: "Logos" }).click();
    const logos = stage.locator("[data-qa=logo]");
    await expect(logos).toHaveCount(2);
    await expect(logos.nth(0)).toBeVisible();

    await page.locator("#panel-logos input[type=file]").setInputFiles({ name: "globex.svg", mimeType: "image/svg+xml", buffer: Buffer.from(SVG) });
    await expect(logos).toHaveCount(3, { timeout: 15_000 });
    const img = stage.locator("img[data-qa=logo]");
    await expect(img).toHaveCount(1);
    // Fully loaded, a real size, and the URL kept whole.
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    expect(await img.getAttribute("src")).toMatch(/\/api\/files\/projects\/.+\/assets\/logo-.+\.png$/);
    const box = await img.boundingBox();
    expect(box && box.width > 10 && box.height > 5).toBeTruthy();
    // The panel shows the image (not the "couldn't load" state)...
    await expect(page.locator("#panel-logos img")).toHaveCount(1);
    // ...and it survives a reload (saved whole).
    await page.waitForTimeout(1500);
    await page.reload();
    await expect(stage.locator("img[data-qa=logo]")).toHaveCount(1, { timeout: 60_000 });
    await expect.poll(() => stage.locator("img[data-qa=logo]").evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    await stage.screenshot({ path: `${SHOTS}/${style}.png` });

    expect(failed.filter((f) => !f.includes("/_next/"))).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("long client-logo names never run into the text: extra logos are hidden and the Studio says so", async ({ page }) => {
  const request = page.request;
  const { id } = await (await request.post("/api/projects", { data: { name: "Logos · long names" } })).json();
  const doc = sampleDoc();
  doc.banner.style = "clean-light";
  (doc.banner as { proof: unknown }).proof = { type: "logos", items: ["Northwind Traders", "Contoso Pharma", "Fabrikam Industries", "Globex Corporation"] };
  await request.patch(`/api/projects/${id}`, { data: { about: SAMPLE_ABOUT, doc, stage: "studio" } });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`/studio/${id}`);
  const stage = page.getByTestId("banner-stage");
  await expect(stage.locator("[data-qa=headline]")).toBeVisible({ timeout: 60_000 });
  const row = stage.locator("[data-logos-shown]");
  await expect(row).toHaveAttribute("data-logos-total", "4");
  const shown = Number(await row.getAttribute("data-logos-shown"));
  expect(shown).toBeGreaterThanOrEqual(1);
  expect(shown).toBeLessThan(4);
  // Visible logos end before the text column starts (eyebrow / headline).
  const ends = await stage.locator("[data-qa=logo]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => r.right));
  const colLeft = (await stage.locator("[data-qa=headline]").boundingBox())!.x;
  expect(ends.length).toBe(shown);
  expect(Math.max(...ends)).toBeLessThan(colLeft);
  await expect(page.getByRole("status").filter({ hasText: /don't fit next to your text/ })).toBeVisible();
  await stage.screenshot({ path: `${SHOTS}/long-names.png` });
});
