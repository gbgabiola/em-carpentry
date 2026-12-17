import { readFile } from "node:fs/promises";
import { test as base, expect } from "@playwright/test";

export const origin = "http://127.0.0.1:3110";
export const routes = [
  "/",
  "/about/",
  "/services/",
  "/projects/",
  "/reviews/",
  "/contact/",
  "/faq/",
  "/privacy/",
];
const photos = Promise.all(
  ["before", "after"].map((role) =>
    readFile(`.verification/synthetic-${role}.webp`),
  ),
);

// Public pages must work from the static files alone: project photos are served
// from local synthetic images, and any other external request is blocked.
export const test = base.extend<{ external: string[]; policy: undefined }>({
  // Fail any page check that the Content-Security-Policy would break.
  policy: [
    async ({ page }, use) => {
      const violations: string[] = [];
      await page.exposeFunction("reportPolicyViolation", (value: string) => {
        violations.push(value);
      });
      await page.addInitScript(() =>
        document.addEventListener("securitypolicyviolation", (event) =>
          (
            window as unknown as {
              reportPolicyViolation: (value: string) => void;
            }
          ).reportPolicyViolation(
            `${event.effectiveDirective} blocked ${event.blockedURI} in ${event.sourceFile}:${event.lineNumber}:${event.columnNumber}`,
          ),
        ),
      );
      await use(undefined);
      expect(violations, "Content-Security-Policy violations").toEqual([]);
    },
    { auto: true },
  ],
  external: async ({ page }, provide) => {
    const [before, after] = await photos;
    const external: string[] = [];
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.hostname === "res.cloudinary.com")
        return route.fulfill({
          contentType: "image/webp",
          body: url.pathname.endsWith("-after.webp") ? after : before,
        });
      external.push(url.href);
      return route.abort("blockedbyclient");
    });
    await provide(external);
  },
});
export { expect };
