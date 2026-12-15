import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Templates are shipped as TypeScript source from the workspace.
  transpilePackages: ["@banner/templates", "@banner/copywriter", "@banner/art-director"],
  // Native / browser-driving deps stay in node_modules (never bundled).
  serverExternalPackages: ["playwright", "playwright-core", "sharp", "pngjs", "unpdf"],
  // The dev badge would otherwise appear in Playwright renders.
  devIndicators: false,
  // Monorepo root (also correct inside git worktrees, which contain a second lockfile).
  // Tests run their own server (port 3100, isolated storage) next to `pnpm dev`: separate build dir.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
