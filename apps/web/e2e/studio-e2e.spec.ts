/**
 * End-to-end: landing CTA → quick start (about, photo, style) → art director's top 3 → choose a
 * variant → Studio: edit the headline inline, change colours, reposition the photo (drag + snap)
 * → everything autosaved. Needs the full stack (`pnpm dev`): web + engine + vision (+ Ollama
 * optional). The test photo is a third-party Pexels image kept out of git (services/vision/test_photos).
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

// Test photos are third-party and never committed: this checkout, else TEST_PHOTO, else the main
// checkout when running from a git worktree (.claude/worktrees/<name>).
const PHOTO = [
  resolve(__dirname, "../../../services/vision/test_photos/selfie.jpg"),
  process.env.TEST_PHOTO ?? "",
  resolve(__dirname, "../../../../../../services/vision/test_photos/selfie.jpg"),
].find((p) => p && existsSync(p)) ?? "";

test("landing → quick start → Studio edits are applied and saved", async ({ page }) => {
    const request = page.request;
  test.skip(!PHOTO, "test photo missing: run services/vision/tests/fetch_test_photos.py");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  // 1. Landing CTA creates a project (POST) and opens its quick start.
  await page.goto("/");
  await page.getByRole("button", { name: /Design my banner/ }).first().click();
  await page.waitForURL(/\/studio\/[a-z0-9]+\/start$/);
  const id = page.url().match(/studio\/([a-z0-9]+)\/start/)![1];

  // 2. About you
  await page.getByLabel("Your name").fill("Maya Laurent");
  await page.getByLabel("Role or title").fill("Senior Analytics Engineer");
  await page.getByLabel("Who you help").fill("logistics teams");
  await page.getByRole("radio", { name: "Data & analytics" }).click();
  await page.getByLabel("What you do, in one sentence").fill("I turn messy pipelines into numbers leadership trusts.");
  for (const s of ["SQL", "dbt", "Snowflake"]) { await page.locator("#skills").fill(s); await page.locator("#skills").press("Enter"); }
  await page.getByRole("button", { name: "Continue" }).click();

  // 3. Photo: upload → streamed processing steps → before/after
  await page.locator("input[type=file]").first().setInputFiles(PHOTO);
  await expect(page.getByText("Find your face")).toBeVisible();
  await expect(page.getByText("Your photo is ready")).toBeVisible({ timeout: 240_000 });
  await expect(page.getByRole("slider", { name: "Compare before and after" })).toBeAttached();
  await page.getByRole("button", { name: "Continue" }).last().click();

  // 4. Style gallery (live, with the user's words) → generate
  await expect(page.getByRole("radiogroup", { name: "Styles", exact: true })).toBeVisible();
  await page.getByRole("radio", { name: /^Ember Noir · / }).click();
  await page.getByRole("button", { name: /Generate my 3 best/ }).click();
  const use = page.getByRole("button", { name: "Edit this design" });
  await expect(use).toHaveCount(3, { timeout: 300_000 });
  await use.first().click();
  await page.waitForURL(new RegExp(`/studio/${id}$`));

  // 5. Studio: edit the headline inline on the canvas
  const stage = page.getByTestId("banner-stage");
  await expect(stage.locator("[data-ready=true]")).toBeVisible({ timeout: 30_000 });
  await stage.locator("[data-qa=headline]").click();
  const editor = page.getByRole("dialog", { name: /Editing Headline/ });
  await editor.getByRole("textbox").fill("Dashboards your leadership trusts");
  await editor.getByRole("radio", { name: "leadership" }).click();
  await editor.getByRole("button", { name: "Done", exact: true }).click();
  await expect(stage.locator("[data-qa=headline]")).toHaveText("Dashboards your leadership trusts");
  await expect(stage.locator("[data-accent]")).toHaveText("leadership");

  // 6. Change colours (curated palette)
  await page.getByRole("tab", { name: "Colours" }).click();
  await page.getByRole("radio", { name: "Rust" }).click();

  // 7. Reposition the photo: drag on the canvas, then check it snaps back near the ideal spot
  const photo = stage.locator("img[data-photo]");
  const box = (await photo.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 3 + 12, { steps: 6 });
  await page.mouse.up();

  // 8. Autosave → the server has every change
  await expect(page.getByTestId("save-status")).toHaveAttribute("data-state", "saved", { timeout: 10_000 });
  const { project } = await (await request.get(`/api/projects/${id}`)).json();
  const b = project.doc.banner;
  expect(b.headline.map((p: { t: string }) => p.t).join(" ")).toBe("Dashboards your leadership trusts");
  expect(b.headline.find((p: { accent?: boolean }) => p.accent).t).toBe("leadership");
  expect(b.style).toBe("ember-noir");
  expect(project.doc.paletteId).toBe("rust");
  expect(b.palette).toBe("rust");
  expect(Math.abs(b.photoAdjust.dx)).toBeGreaterThan(5);

  // 9. Quality checks ran on the real render
  await expect(page.getByTestId("quality-panel")).toContainText(/check/);

  // 10. Deliver → the kit is built from the edited design: exact sizes, ZIP + guide downloadable
  await page.getByTestId("deliver").click();
  const issues = page.getByTestId("deliver-issues");
  await Promise.race([page.waitForURL(new RegExp(`/studio/${id}/deliver$`)), issues.waitFor()]);
  expect(await issues.count() ? await issues.innerText() : "").toBe("");
  const zip = page.getByTestId("download-zip");
  await expect(zip).toBeVisible({ timeout: 300_000 });
  const { kit } = await (await request.get(`/api/projects/${id}/export`)).json();
  expect(kit.files.map((f: { w: number; h: number }) => `${f.w}x${f.h}`)).toEqual(expect.arrayContaining(["1584x396", "3168x792", "800x800", "1200x627", "1080x1350"]));
  expect(kit.review.pass).toBe(true);
  const z = await request.get(kit.zip.url);
  expect(z.status()).toBe(200);
  expect(z.headers()["content-type"]).toBe("application/zip");
  expect(z.headers()["content-disposition"]).toMatch(/attachment; filename=".+-linkedin-kit\.zip"/);
  expect((await z.body()).subarray(0, 2).toString()).toBe("PK");
  const g = await request.get(kit.guide.download);
  expect((await g.body()).subarray(0, 4).toString()).toBe("%PDF");
  expect(errors).toEqual([]);
});
