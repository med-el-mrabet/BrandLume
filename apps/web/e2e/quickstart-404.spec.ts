/**
 * Regression: "the step that generates the 3 variants returns a 404".
 * Root cause seen in the dev log: the project was DELETED (by the dead-button audit, which ran
 * against the developer's own database and clicked "Delete" in My designs) while the user was in
 * the quick start → POST /variants 404 → reload → the bare Next.js 404 page.
 * This test replays it: full quick start, the project is deleted from My designs in another tab,
 * then "Generate". The user must get a designed state with a way forward, never a 404 page.
 */
import { expect, test, type Page } from "@playwright/test";

async function quickStartToStyle(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Design my banner/ }).first().click();
  await page.waitForURL(/\/studio\/[a-z0-9]+\/start$/);
  await page.getByLabel("Your name").fill("Maya Laurent");
  await page.getByLabel("Role or title").fill("Senior Analytics Engineer");
  await page.getByRole("radio", { name: "Data & analytics" }).click();
  await page.getByLabel("What you do, in one sentence").fill("I turn messy pipelines into numbers leadership trusts.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skip, no photo" }).click();
  await expect(page.getByRole("radiogroup", { name: "Styles", exact: true })).toBeVisible();
  return page.url().match(/studio\/([a-z0-9]+)\/start/)![1];
}

const NOT_FOUND = /This page could not be found|404/;

test("generating variants for a project deleted elsewhere never shows a 404", async ({ page, context }) => {
  const id = await quickStartToStyle(page);

  // Another tab deletes it from My designs (what the audit did).
  const other = await context.newPage();
  await other.goto("/studio");
  const card = other.getByTestId("design-card").filter({ has: other.locator(`a[href$="/studio/${id}/start"]`) });
  await card.getByRole("button", { name: /^Delete/ }).click();
  await other.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(other.getByText("deleted")).toBeVisible();
  await other.close();

  await page.getByRole("button", { name: /Generate my 3 best/ }).click();
  // A designed state explains it and offers a way forward …
  await expect(page.getByRole("heading", { name: /no longer exists/i })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(NOT_FOUND)).toHaveCount(0);
  // … and reloading the URL is a designed page too, not the framework 404.
  await page.reload();
  await expect(page.getByRole("heading", { name: /no longer exists/i })).toBeVisible();
  await expect(page.getByText("This page could not be found")).toHaveCount(0);
  await page.getByRole("button", { name: /Start a new design/ }).click();
  await page.waitForURL((u) => /\/studio\/[a-z0-9]+\/start$/.test(u.pathname) && !u.pathname.includes(id));
  await expect(page.getByLabel("Your name")).toBeVisible();
});

test("when the design engine is down, generation falls back to rule-based variants (no 404, no dead end)", async ({ page }) => {
  await quickStartToStyle(page);
  // Test hook (STUDIO_TEST_HOOKS=1 only): point this request's engine at a closed port.
  await page.route("**/variants", (route) => route.continue({ headers: { ...route.request().headers(), "x-test-engine-url": "http://localhost:4999" } }));
  await page.getByRole("button", { name: /Generate my 3 best/ }).click();
  const use = page.getByRole("button", { name: "Edit this design" });
  await expect(use).toHaveCount(3, { timeout: 120_000 });
  await expect(page.getByText(/design engine isn't running/i)).toBeVisible();
  await use.first().click();
  await page.waitForURL(/\/studio\/[a-z0-9]+$/);
  await expect(page.getByTestId("banner-stage")).toBeVisible();
});
