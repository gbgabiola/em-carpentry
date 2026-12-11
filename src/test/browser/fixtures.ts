import { test as base, expect } from "@playwright/test";
export const test = base.extend({
  page: async ({ page, baseURL }, provide) => {
    if (baseURL !== "http://127.0.0.1:3107")
      throw new Error("Browser checks require the isolated loopback fixture.");
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === baseURL
        ? route.continue()
        : route.abort("blockedbyclient"),
    );
    await provide(page);
  },
});
export { expect };
