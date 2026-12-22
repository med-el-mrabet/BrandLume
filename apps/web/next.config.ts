import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const HTTPS = (process.env.APP_ORIGIN ?? "").startsWith("https://");

/** Sent with every page and API answer (/api/files adds its own stricter sandbox CSP). */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(HTTPS ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

/**
 * Pages: no plugins, no foreign framing, no <base> or form hijacking (scripts stay Next's own).
 * No upgrade-insecure-requests: the engine renders /render pages over the internal http address
 * (HSTS already keeps browsers on https).
 */
const PAGE_CSP = "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/((?!api/files/).*)", headers: [{ key: "Content-Security-Policy", value: PAGE_CSP }] },
    ];
  },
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
