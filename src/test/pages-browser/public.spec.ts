import AxeBuilder from "@axe-core/playwright";
import { expect, origin, routes, test } from "./public-fixtures";

for (const route of routes) {
  test(`responsive accessible static page ${route}`, async ({
    page,
    external,
  }, testInfo) => {
    const runtimeErrors: string[] = [];
    page.on("pageerror", (error) => runtimeErrors.push(error.message));
    await page.goto(route);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-AU");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    if (["/contact/", "/reviews/"].includes(route))
      await expect(page.locator("form, input, textarea")).toHaveCount(0);
    for (const dark of [false, true]) {
      const toggle = page.getByRole("button", { name: /Dark mode/ });
      if ((await toggle.getAttribute("aria-pressed")) !== String(dark))
        await toggle.click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-theme",
        dark ? "dark" : "light",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        result.violations.map((violation) => ({
          id: violation.id,
          targets: violation.nodes.map((node) => node.target),
        })),
      ).toEqual([]);
      if (["/", "/contact/", "/reviews/"].includes(route))
        await page.screenshot({
          path: testInfo.outputPath(
            `${route.replaceAll("/", "") || "home"}-${dark ? "dark" : "light"}.png`,
          ),
          fullPage: true,
        });
    }
    expect(runtimeErrors).toEqual([]);
    expect(external).toEqual([]);
  });
}

test("theme choice persists and keyboard navigation reaches main content", async ({
  page,
  external,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main-content$/);
  await expect(page.getByRole("main")).toBeFocused();
  const toggle = page.getByRole("button", { name: /Dark mode/ });
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: /Dark mode/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Contact", exact: true })
    .click();
  await expect(page).toHaveURL(/\/contact\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Let’s talk about your project.",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(external).toEqual([]);
});

test("layouts reflow from 320px phone to desktop and at enlarged text", async ({
  page,
  external,
}, testInfo) => {
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/contact/", "/projects/"]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "200%"),
      );
      const overflow = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth,
        elements: [...document.querySelectorAll("body *")]
          .filter(
            (element) =>
              element.getBoundingClientRect().right > window.innerWidth + 1,
          )
          .map((element) => ({
            tag: element.tagName,
            className: element.className,
          }))
          .slice(0, 5),
      }));
      expect(
        overflow.page,
        JSON.stringify({ route, width, ...overflow }),
      ).toBeLessThanOrEqual(width);
      await page.evaluate(() => window.scrollTo(0, 0));
      if (width === 320)
        await page.screenshot({
          path: testInfo.outputPath(
            `${route.replaceAll("/", "")}-320px-enlarged-text.png`,
          ),
        });
      await page.evaluate(() => (document.documentElement.style.fontSize = ""));
    }
  }
  expect(external).toEqual([]);
});

test("saved theme is restored when an early theme attribute is lost", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("em-theme", "dark");
    const observer = new MutationObserver(() => {
      if (document.documentElement?.hasAttribute("data-theme")) {
        document.documentElement.removeAttribute("data-theme");
        observer.disconnect();
      }
    });
    observer.observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  });
  await page.goto("/contact/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /Dark mode/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("theme controls still work when browser storage is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Synthetic blocked storage", "SecurityError");
      },
    });
  });
  await page.goto("/contact/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const toggle = page.getByRole("button", { name: /Dark mode/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("contact and reviews offer direct channels without collecting visitor details", async ({
  page,
  external,
}) => {
  await page.goto("/contact/");
  const contacts = page.getByRole("region", { name: "Get in touch" });
  await expect(contacts.locator('a[href="tel:+61412345678"]')).toBeVisible();
  await expect(
    contacts.locator('a[href="mailto:owner@example.test"]'),
  ).toBeVisible();
  await expect(
    contacts.locator('a[href="https://www.facebook.com/emcarpentryexample"]'),
  ).toBeVisible();
  await expect(page.locator("form, input, textarea")).toHaveCount(0);
  await page.goto("/reviews/");
  await expect(page.locator("form, input, textarea")).toHaveCount(0);
  await expect(
    page.getByText("This website does not accept review submissions.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "business Facebook page", exact: true }),
  ).toHaveAttribute("href", "https://www.facebook.com/emcarpentryexample");
  expect(external).toEqual([]);
});

test("privacy notice describes direct contact, current providers and deleted legacy records", async ({
  page,
}) => {
  await page.goto("/privacy/");
  await expect(
    page.getByText(
      "This website does not collect enquiry or review submissions.",
      { exact: false },
    ),
  ).toBeVisible();
  await expect(
    page.getByText("The website is hosted by Cloudflare Pages.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByText(/Netlify/)).toHaveCount(0);
  await expect(
    page.getByRole("heading", {
      name: "Earlier website submissions and backups",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("have been deleted from the former website backend", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByText(/legacy backend/)).toHaveCount(0);
});

test("signed-out visitors to owner pages are sent to sign-in without loading owner content", async ({
  page,
}) => {
  const api: string[] = [];
  await page.route("https://auth.example.test/**", (route) =>
    route.fulfill({
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
      },
      body: "null",
    }),
  );
  await page.route("https://cms.example.test/**", (route) => {
    api.push(route.request().url());
    return route.abort("blockedbyclient");
  });
  await page.goto("/admin/projects/");
  await expect(page).toHaveURL(/\/login\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  expect(api).toEqual([]);
});
