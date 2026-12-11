import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";
import { syntheticSession } from "./owner-session";
import type { Page } from "@playwright/test";

async function signInToFixture(page: Page, owner = true) {
  await page.context().addCookies([
    {
      name: "sb-127-auth-token",
      value: `base64-${Buffer.from(JSON.stringify(syntheticSession(owner))).toString("base64url")}`,
      url: "http://127.0.0.1:3107",
      httpOnly: true,
      sameSite: "Lax",
      secure: false,
    },
  ]);
}

test("owner CMS separates management from public navigation and supports both themes", async ({
  page,
}, testInfo) => {
  await signInToFixture(page);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toHaveCount(0);
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Download private export" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Enquiries/ })).toHaveCount(0);
  for (const dark of [false, true]) {
    const toggle = page.getByRole("button", { name: "Dark mode", exact: true });
    if ((await toggle.getAttribute("aria-pressed")) !== String(dark))
      await toggle.click();
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(
        `owner-dashboard-${dark ? "dark" : "light"}.png`,
      ),
      fullPage: true,
    });
  }
  await page
    .getByRole("link", { name: /Testimonials.*Open workspace/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Testimonials",
  );
});

test("mobile CMS navigation traps focus, closes with Escape and highlights the active section", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signInToFixture(page);
  await page.goto("/admin");
  const trigger = page.getByRole("button", { name: "Open admin navigation" });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "Admin menu" });
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("link", { name: "Dashboard", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await menu.getByRole("button", { name: "Sign out", exact: true }).focus();
  await page.keyboard.press("Tab");
  expect(
    await menu.evaluate((element) => element.contains(document.activeElement)),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole("link", { name: "Testimonials", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/reviews$/);
  await expect(menu).not.toBeVisible();
  await trigger.click();
  await expect(
    menu.getByRole("link", { name: "Testimonials", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
});

test("CMS reflows at narrow widths and enlarged text", async ({ page }) => {
  await signInToFixture(page);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });
  }
});

test("testimonial management preserves source attribution and bounded publication filters", async ({
  page,
}, testInfo) => {
  await signInToFixture(page);
  await page.goto("/admin/reviews?status=pending");
  await expect(page.locator("article")).toHaveCount(20);
  await expect(page.getByText(/Received:/).first()).toContainText(
    "Melbourne time",
  );
  await expect(
    page
      .getByRole("link", {
        name: "View original Facebook feedback (opens in a new tab)",
      })
      .first(),
  ).toHaveAttribute("href", /facebook\.com\/EMscarpentryworks/);
  await page.getByRole("link", { name: "Next page", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await page
    .getByLabel("Filter by publication", { exact: true })
    .selectOption("approved");
  await page.getByRole("button", { name: "Apply filter", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(2);
  await expect(page).not.toHaveURL(/page=2/);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    result.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => node.target),
    })),
  ).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath("owner-testimonials.png"),
    fullPage: true,
  });
});

test("owner can edit an attributed testimonial without inventing a rating", async ({
  page,
}) => {
  await signInToFixture(page);
  await page.goto("/admin/reviews?status=approved");
  const article = page
    .locator("article")
    .filter({ has: page.getByText("Facebook testimonial", { exact: false }) })
    .first();
  await article.getByText("Edit testimonial", { exact: true }).click();
  const editor = article
    .locator("details")
    .filter({ hasText: "Edit testimonial" })
    .first();
  const feedback =
    "The new pantry shelves fit neatly around the pipework, and the kitchen was left tidy.";
  await editor
    .getByRole("textbox", { name: "Feedback", exact: true })
    .fill(feedback);
  await editor
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(editor.getByRole("status")).toContainText("Testimonial saved");
  await page.reload();
  await expect(
    page.locator("p.preserve-lines").filter({ hasText: feedback }),
  ).toBeVisible();
  const updated = page.locator("article").filter({
    has: page.locator("p.preserve-lines").filter({ hasText: feedback }),
  });
  await expect(
    updated.getByText("Previously supplied rating:", { exact: false }),
  ).toHaveCount(0);
});

test("anonymous and signed-in non-owner sessions cannot open the CMS", async ({
  page,
}) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  await signInToFixture(page, false);
  for (const path of [
    "/admin",
    "/admin/reviews",
    "/admin/projects",
    "/admin/settings",
    "/admin/content",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?notice=denied$/);
    await expect(
      page.getByRole("navigation", { name: "Owner navigation" }),
    ).toHaveCount(0);
    await expect(page.locator("article")).toHaveCount(0);
  }
});
