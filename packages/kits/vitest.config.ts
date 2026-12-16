import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Both suites share one local Supabase + Redis; run files one at a time.
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
