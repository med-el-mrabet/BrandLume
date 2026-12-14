import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Templates are shipped as TypeScript source from the workspace.
  transpilePackages: ["@banner/templates", "@banner/copywriter"],
  // The dev badge would otherwise appear in Playwright renders.
  devIndicators: false,
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
