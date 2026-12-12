import { PROJECT_ACTION_BODY_LIMIT } from "./src/lib/images/limits";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: { serverActions: { bodySizeLimit: PROJECT_ACTION_BODY_LIMIT } },
  poweredByHeader: false,
  outputFileTracingExcludes: {
    "/*": ["./.verification/**/*.env", "./.verification/**/*.log"],
  },
  ...(process.env.CMS_CONTENT_SOURCE === "snapshot"
    ? {
        outputFileTracingIncludes: {
          "/*": ["./.verification/published-content.json"],
        },
      }
    : {}),
};

export default nextConfig;
