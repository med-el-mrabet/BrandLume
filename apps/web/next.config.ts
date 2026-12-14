import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Templates are shipped as TypeScript source from the workspace.
  transpilePackages: ["@banner/templates", "@banner/theme-generator"],
  // The dev badge would otherwise appear in Playwright renders.
  devIndicators: false,
};

export default nextConfig;
