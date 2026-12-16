import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Templates are shipped as TypeScript source from the workspace.
  transpilePackages: ["@banner/templates", "@banner/kits"],
  // BullMQ/ioredis are Node-only; keep them out of the bundle.
  serverExternalPackages: ["bullmq"],
  // The dev badge would otherwise appear in Playwright renders.
  devIndicators: false,
};

export default nextConfig;
