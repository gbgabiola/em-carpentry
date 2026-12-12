import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testDir: "./src/test/pages-browser",
  outputDir: "./.verification/pages-browser-results",
  use: { ...base.use, baseURL: "http://127.0.0.1:3110" },
  webServer: {
    command: "node scripts/serve-pages.mjs",
    url: "http://127.0.0.1:3110",
    reuseExistingServer: false,
    timeout: 30000,
  },
});
