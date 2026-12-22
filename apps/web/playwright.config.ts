import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const TEST_URL = "http://localhost:3100";
const TEST_STORAGE = resolve(__dirname, "../../storage-test");

/**
 * App tests: an isolated web server (:3100, storage-test/) + the shared stateless engine/vision.
 *   pnpm test:audit  → dead-button audit (every page, every button/link)
 *   pnpm test:e2e:app → end-to-end: landing CTA → quick start → Studio edits
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 15 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  reporter: [["list"]],
  outputDir: "../../out/e2e-results",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: TEST_URL,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
  },
  // Tests NEVER use the developer's server or data: their own Next server on :3100 with its own
  // database + files (storage-test/), so an audit clicking "Delete" can't touch real projects.
  // The engine (:4200) and vision (:8100) are stateless and shared (started if not running).
  projects: [
    { name: "audit", testMatch: /dead-buttons\.spec/, grepInvert: /my designs/ },
    // My designs deletes projects: it runs after the other audit pages, never alongside them.
    { name: "audit-designs", testMatch: /dead-buttons\.spec/, grep: /my designs/, dependencies: ["audit"] },
    { name: "e2e", testMatch: /(studio-e2e|quickstart-404|studio-keys|studio-logos|security)\.spec/ },
  ],
  webServer: [
    {
      command: "pnpm exec next dev -p 3100",
      url: `${TEST_URL}/render/midnight-glow?sample=short`,
      reuseExistingServer: true,
      timeout: 180_000,
      env: { STORAGE_DIR: TEST_STORAGE, APP_ORIGIN: TEST_URL, NEXT_DIST_DIR: ".next-test", STUDIO_TEST_HOOKS: "1" },
    },
    {
      command: "pnpm --filter @banner/art-director serve",
      cwd: "../..",
      url: "http://127.0.0.1:4200/health",
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
