import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(process.env.CODEX_PREVIEW_HOST ? { allowedDevOrigins: [process.env.CODEX_PREVIEW_HOST] } : {}),
  serverExternalPackages: ["@electric-sql/pglite", "pg", "node-cron"],
};

export default nextConfig;
