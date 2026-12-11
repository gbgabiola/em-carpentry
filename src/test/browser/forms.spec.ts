import { test, expect } from "./fixtures";

test("contact offers direct channels without collecting visitor details", async ({
  page,
}) => {
  const intakeRequests: string[] = [];
  page.on("request", (request) => {
    if (
      /\/api\/(enquiries|reviews|intake)/.test(new URL(request.url()).pathname)
    )
      intakeRequests.push(request.url());
  });
  await page.goto("/contact");
  const contacts = page.getByRole("region", { name: "Get in touch" });
  await expect(contacts.locator('a[href="tel:+61497175163"]')).toBeVisible();
  await expect(
    contacts.locator('a[href="mailto:emcarpentry.maintenance@gmail.com"]'),
  ).toBeVisible();
  await expect(
    contacts.locator('a[href="https://www.facebook.com/EMscarpentryworks"]'),
  ).toBeVisible();
  await expect(page.locator("form, input, textarea")).toHaveCount(0);
  expect(intakeRequests).toEqual([]);
});

test("feedback is shared through Facebook and never collected on the website", async ({
  page,
}) => {
  await page.goto("/reviews");
  await expect(page.locator("form, input, textarea")).toHaveCount(0);
  await expect(
    page.getByText("This website does not accept review submissions.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "business Facebook page", exact: true }),
  ).toHaveAttribute("href", "https://www.facebook.com/EMscarpentryworks");
});

test("retired submission APIs stay closed even when old intake settings are enabled", async ({
  request,
}) => {
  for (const path of ["/api/enquiries", "/api/reviews"]) {
    const response = await request.post(path, {
      data: {
        name: "Alex Morgan",
        description: "Replace a damaged back door and adjust the frame.",
      },
    });
    expect(response.status()).toBe(410);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).not.toHaveProperty("success");
  }
  expect((await request.get("/api/intake/token?kind=enquiry")).status()).toBe(
    410,
  );
});
