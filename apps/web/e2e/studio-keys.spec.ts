/** Regression: "Encountered two children with the same key, ``" — empty stat labels / repeated logo names. */
import { expect, test } from "@playwright/test";
import { seedStudioProject } from "./fixtures";

test("empty stat labels and logo names never produce duplicate React keys", async ({ page }) => {
    const request = page.request;
  const id = await seedStudioProject(request, "Keys regression");
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`/studio/${id}`);
  await page.getByRole("radio", { name: "Stats" }).click();
  await page.getByRole("button", { name: "Add stat" }).click();
  await page.getByRole("button", { name: "Add stat" }).click();
  await page.getByRole("radio", { name: "Logos" }).click();
  // Empty names are dropped by the guardrails; identical names must still render without key clashes.
  await page.getByRole("button", { name: "Add name" }).click();
  await page.getByLabel("Logo 3").fill("Acme");
  await page.getByLabel("Logo 1").fill("Acme");
  await page.waitForTimeout(1500);
  expect(errors.filter((e) => /same key/.test(e))).toEqual([]);
});
