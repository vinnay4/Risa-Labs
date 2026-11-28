import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/*": ["./migrations/**/*", "./data/source/workbook.json"],
    "/api/*": ["./migrations/**/*", "./data/source/workbook.json"],
  },
};

export default nextConfig;
