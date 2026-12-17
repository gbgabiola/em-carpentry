import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import type { Page, Route } from "@playwright/test";
import { expect, test } from "./public-fixtures";
import AxeBuilder from "@axe-core/playwright";
const origin = "http://127.0.0.1:3110";
const snapshot = {
  schemaVersion: 1,
  revision: 1,
  generatedAt: "2026-12-13T00:00:00.000Z",
  content: {
    projects: [],
    services: [],
    faqs: [],
    testimonials: [],
    settings: null,
  },
};
async function isolated(page: Page, denied = false) {
  let signedIn = false;
  let revision = 1;
  let conflict = false;
  const entries: {
    id: string;
    kind: string;
    revision: number;
    content: Record<string, unknown>;
  }[] = [];
  const user = {
    id: "owner-fixture",
    name: "Owner",
    email: "owner@example.test",
    emailVerified: true,
    createdAt: "2026-12-13T00:00:00.000Z",
    updatedAt: "2026-12-13T00:00:00.000Z",
  };
  const session = {
    id: "session-fixture",
    token: "session-fixture-token",
    userId: user.id,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    expiresAt: "2030-01-01T00:00:00.000Z",
    ipAddress: null,
    userAgent: null,
  };
  const calls: string[] = [];
  const photoBytes = await readFile(".verification/photo-preview.webp");
  const photo = {
    id: "7a5d01cc-3373-4761-9c9c-d103dbf06845",
    width: 1120,
    height: 1600,
    bytes: photoBytes.length,
    createdAt: "2026-12-13T00:00:00.000Z",
    deleting: false,
  };
  let photoUploaded = false;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (
      !["https://cms.example.test", "https://auth.example.test"].includes(
        url.origin,
      )
    )
      return route.abort("blockedbyclient");
    calls.push(url.pathname);
    const reply = (value: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
          "access-control-allow-headers":
            route.request().headers()["access-control-request-headers"] ??
            "Authorization, Content-Type, If-Match, X-Neon-Client-Info",
        },
        body: JSON.stringify(value),
      });
    if (route.request().method() === "OPTIONS") return reply({});
    if (url.origin === "https://auth.example.test") {
      if (url.pathname.endsWith("/sign-in/email")) {
        signedIn = true;
        return reply({ user, token: session.token, redirect: false });
      }
      if (url.pathname.endsWith("/get-session"))
        return reply(signedIn ? { user, session } : null);
      if (url.pathname.endsWith("/token"))
        return reply({ token: "owner-fixture-jwt" });
      if (url.pathname.endsWith("/sign-out")) {
        signedIn = false;
        return reply({ success: true });
      }
      if (url.pathname.endsWith("/change-password"))
        return reply({ user, token: session.token });
      return reply({ error: "Not available" }, 404);
    }
    if (!signedIn) return reply({ error: "Sign in" }, 401);
    if (denied) return reply({ error: "Owner only" }, 403);
    if (url.pathname === "/admin/photos/status")
      return reply({ enabled: true });
    if (url.pathname === "/admin/photos") {
      if (route.request().method() === "POST") {
        photoUploaded = true;
        return reply({ photo }, 201);
      }
      const used = entries.some(
        (entry) =>
          Array.isArray(entry.content.images) &&
          entry.content.images.some(
            (image: { id: string }) => image.id === photo.id,
          ),
      );
      return reply({
        photos: photoUploaded ? [{ ...photo, used }] : [],
        page: 1,
        hasNext: false,
      });
    }
    if (url.pathname === `/admin/photos/${photo.id}`) {
      if (route.request().method() === "DELETE") {
        if (
          entries.some(
            (entry) =>
              Array.isArray(entry.content.images) &&
              entry.content.images.some(
                (image: { id: string }) => image.id === photo.id,
              ),
          )
        )
          return reply({}, 409);
        photoUploaded = false;
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({
        status: 200,
        contentType: "image/webp",
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
        },
        body: photoBytes,
      });
    }
    if (url.pathname === "/admin/deployment")
      return reply({ revision: 0, confirmedAt: null });
    if (url.pathname === "/admin/publication") return reply(snapshot);
    if (url.pathname === "/admin/publications") {
      const projects = entries
        .filter(
          (entry) =>
            entry.kind === "projects" && entry.content.status === "published",
        )
        .map((entry) => {
          const {
            status: _status,
            photo_publication_confirmed: _consent,
            ...content
          } = entry.content;
          return {
            id: entry.id,
            ...content,
            images: (content.images as { id: string; private?: boolean }[]).map(
              ({ private: _private, ...image }) => ({
                ...image,
                src: `/images/projects/${image.id}-${createHash("sha256").update(photoBytes).digest("hex")}.webp`,
              }),
            ),
          };
        });
      return reply(
        {
          ...snapshot,
          revision: ++revision,
          content: { ...snapshot.content, projects },
        },
        201,
      );
    }
    if (url.pathname.startsWith("/admin/entries/")) {
      const [, , , kind, id] = url.pathname.split("/");
      if (route.request().method() === "GET")
        return reply({
          entries: entries.filter((entry) => entry.kind === kind),
          page: 1,
          hasNext: false,
        });
      const { content } = route.request().postDataJSON();
      if (id) {
        const entry = entries.find((entry) => entry.id === id);
        if (!entry) return reply({}, 404);
        if (
          conflict ||
          route.request().headers()["if-match"] !== `"${entry.revision}"`
        )
          return reply({ error: "Changed" }, 409);
        entry.content = content;
        entry.revision++;
        return reply({ entry });
      }
      const entry = {
        id: "fd73edaa-6125-47f4-aa01-dfca7f678c1a",
        kind,
        content,
        revision: 1,
      };
      entries.push(entry);
      return reply({ entry }, 201);
    }
    return reply({}, 404);
  });
  return {
    calls,
    setConflict() {
      conflict = true;
    },
  };
}
async function login(page: Page) {
  await page.goto("/login/");
  await page.getByLabel("Email", { exact: true }).fill("owner@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Gate-repair-fixture-2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
test("exported public pages and filters browse without an API or auth request", async ({
  page,
}) => {
  const { calls } = await isolated(page);
  await page.goto("/projects/");
  await expect(
    page.getByRole("link", { name: "Belmont timber gate restoration" }),
  ).toBeVisible();
  await page.getByLabel("Search projects").fill("no matching door");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No matching projects" }),
  ).toBeVisible();
  await page.getByLabel("Search projects").fill("Belmont");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByRole("link", { name: "Belmont timber gate restoration" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Belmont timber gate restoration" }),
  ).toBeVisible();
  await page.goto("/reviews/");
  await expect(page.getByText("Grace Wilson", { exact: true })).toBeVisible();
  expect(calls).toEqual([]);
  const manifest = await page.request.get("/publication.json");
  expect(manifest.status()).toBe(200);
  expect(await manifest.json()).toMatchObject({
    schemaVersion: 1,
    revision: 8,
    sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  for (const path of [
    "/api/reviews/",
    "/admin/export/",
    "/media/private-photo/",
  ]) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(404);
  }
});
test("owner login survives reload, saves drafts, retains conflicts and prepares a publication", async ({
  page,
}) => {
  // The longest owner journey takes 20 to 30 seconds on Firefox under load.
  test.slow();
  const fixture = await isolated(page);
  await page.goto("/admin/");
  await expect(page).toHaveURL(/\/login\/?$/);
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("No website deployment has been confirmed yet."),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/content/");
  await expect(
    page.getByRole("heading", { name: "Services & FAQs", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Service name", { exact: true })
    .fill("Timber gate repairs");
  await page
    .getByLabel("Link anchor", { exact: true })
    .fill("timber-gate-repairs");
  await page
    .getByLabel("Description", { exact: true })
    .fill(
      "Repair timber gate boards, hinges and latches following an inspection.",
    );
  await page
    .getByRole("button", { name: "Create draft", exact: true })
    .first()
    .click();
  await expect(
    page.locator("summary").filter({ hasText: "Timber gate repairs" }),
  ).toBeVisible();
  await page
    .locator("summary")
    .filter({ hasText: "Timber gate repairs" })
    .click();
  const editor = page
    .locator("details")
    .filter({ hasText: "Timber gate repairs" });
  await editor
    .getByLabel("Service name", { exact: true })
    .fill("Timber gate and latch repairs");
  fixture.setConflict();
  await editor
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(editor.getByRole("status")).toContainText(
    /your edits are still here/i,
  );
  await expect(editor.getByLabel("Service name", { exact: true })).toHaveValue(
    "Timber gate and latch repairs",
  );
  await page.goto("/admin/");
  await page
    .getByRole("button", { name: "Prepare publication", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "website will update after deployment",
  );
  await page.goto("/admin/account/");
  await page
    .getByLabel("Current password", { exact: true })
    .fill("Gate-repair-fixture-2026");
  await page
    .getByLabel("New password", { exact: true })
    .fill("A-new-gate-passphrase-2026");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("A-new-gate-passphrase-2026");
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Password changed");
  const violations = (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
  ).violations;
  expect(violations.map((v) => v.id)).toEqual([]);
  if (
    (await page
      .getByRole("button", { name: "Open admin navigation" })
      .count()) > 0 &&
    !(await page
      .getByRole("button", { name: "Sign out", exact: true })
      .isVisible())
  )
    await page.getByRole("button", { name: "Open admin navigation" }).click();
  await page
    .getByRole("button", { name: "Sign out", exact: true })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(/\/login\/?$/);
});
test("a signed-in account denied by the API never opens the owner workspace", async ({
  page,
}) => {
  await isolated(page, true);
  await login(page);
  await expect(page.locator("p[role=alert]")).toContainText(
    "does not have owner access",
  );
  await page.goto("/admin/");
  await expect(page.getByRole("status")).toContainText(
    "does not have owner access",
  );
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toHaveCount(0);
});

test("owner uploads a private photo, saves a project and approves it for a static publication", async ({
  page,
}) => {
  await isolated(page);
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/projects/");
  await expect(page.getByLabel("Upload a private project photo")).toBeEnabled();
  await page
    .getByLabel("Project title", { exact: true })
    .fill("Belmont timber gate restoration");
  await page
    .getByLabel("Page address", { exact: true })
    .fill("belmont-timber-gate-restoration");
  await page
    .getByLabel("Short introduction", { exact: true })
    .fill("Replace damaged timber boards and realign the side gate latch.");
  await page
    .getByLabel("Work completed", { exact: true })
    .fill(
      "Replaced the damaged gate boards, adjusted the hinges and aligned the latch with the existing fence post.",
    );
  await page.getByLabel("Upload a private project photo").setInputFiles({
    name: "belmont-timber-gate.jpg",
    mimeType: "image/jpeg",
    buffer: await readFile(".verification/photo-upload.jpg"),
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Uploaded privately" }),
  ).toBeVisible();
  await page
    .getByLabel("Photo description", { exact: true })
    .fill("Restored timber gate with aligned latch and diagonal bracing");
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  const summary = page
    .locator("summary")
    .filter({ hasText: "Belmont timber gate restoration" });
  await expect(summary).toBeVisible();
  await summary.click();
  const editor = page
    .locator("details")
    .filter({ hasText: "Belmont timber gate restoration" });
  await editor.getByLabel("Publication status").selectOption("published");
  await editor
    .getByLabel(
      "I have permission to publish these uploaded photos on the website.",
    )
    .check();
  await editor
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(
    page.getByText("Used by a saved project or the published website"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete unused photo", exact: true }),
  ).toBeDisabled();
  await page.goto("/admin/");
  await page
    .getByRole("button", { name: "Prepare publication", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "website will update after deployment",
  );
});

test("owner recovery requests email and resets without retaining the recovery token", async ({
  page,
}) => {
  let requests = 0;
  let resets = 0;
  // Answer CORS preflights before reading a request body: a preflight has none.
  const reply = (route: Route, body: unknown) =>
    route.fulfill({
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers":
          route.request().headers()["access-control-request-headers"] ??
          "Content-Type, X-Neon-Client-Info",
      },
      body: JSON.stringify(body),
    });
  await page.route("**/auth/request-password-reset", async (route) => {
    if (route.request().method() === "OPTIONS") return reply(route, {});
    requests++;
    expect(route.request().postDataJSON().redirectTo).toBe(
      new URL("/login/recovery/", page.url()).href,
    );
    await reply(route, { status: true });
  });
  await page.route("**/auth/reset-password", async (route) => {
    if (route.request().method() === "OPTIONS") return reply(route, {});
    resets++;
    expect(route.request().postDataJSON().token).toBe("a".repeat(32));
    await reply(route, { status: true });
  });
  await page.goto("/login/recovery/");
  await page.getByLabel("Email", { exact: true }).fill("owner@example.test");
  await page.getByRole("button", { name: "Send recovery email" }).click();
  await expect(page.getByRole("status")).toContainText(
    "If this account is eligible",
  );
  expect(requests).toBe(1);
  await page.goto(`/login/recovery/?token=${"a".repeat(32)}`);
  await expect(page.getByLabel("New password", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/login\/recovery\/$/);
  await page
    .getByLabel("New password", { exact: true })
    .fill("TimberGate-Private-2026");
  await page.getByLabel("Confirm password").fill("TimberGate-Private-2026");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("status")).toContainText("Password saved");
  expect(resets).toBe(1);
  await page.goto("/login/recovery/?error=INVALID_TOKEN");
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "invalid or expired",
  );
  await expect(page.getByRole("button", { name: "Save password" })).toHaveCount(
    0,
  );
});
