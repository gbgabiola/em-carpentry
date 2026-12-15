import type { NextConfig } from "next";

// Local development settings. The deployed site is a static export built by
// scripts/build-pages.mjs, which writes its own configuration.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: true,
};

export default nextConfig;
