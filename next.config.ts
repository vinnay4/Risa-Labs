import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] }];
  },
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js", ".jsx"],
    };
    return config;
  },
  outputFileTracingIncludes: {
    "/*": ["./migrations/**/*", "./data/source/workbook.json"],
    "/api/*": ["./migrations/**/*", "./data/source/workbook.json"],
  },
};

export default nextConfig;
