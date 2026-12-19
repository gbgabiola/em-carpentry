import { readdir, readFile } from "node:fs/promises";
import { expect, routes, test } from "./public-fixtures";

// These checks read the exported files over HTTP, so one browser is enough.
test.skip(
  () => test.info().project.name !== "desktop",
  "Output checks run once.",
);
const indexing = process.env.SITE_INDEXING_ENABLED === "true";
const siteOrigin = process.env.SITE_URL?.replace(/\/$/, "");

for (const route of routes) {
  test(`exported page ${route} has its landmarks and indexing policy`, async ({
    request,
  }) => {
    const response = await request.get(route);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toMatch(/<html[^>]*lang="en-AU"/);
    expect(html.match(/<h1[ >]/g) ?? []).toHaveLength(1);
    expect(html).toMatch(/<main[^>]*id="main-content"/);
    expect(html).toMatch(/href="#main-content"/);
    expect(html).toMatch(
      indexing
        ? /name="robots" content="index, follow"/
        : /name="robots" content="noindex, nofollow"/,
    );
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/name="description"/);
    if (siteOrigin) {
      const canonical = new URL(route, siteOrigin).href;
      expect(html.match(/rel="canonical" href="([^"]+)"/)?.[1]).toBe(canonical);
      expect(html.match(/property="og:url" content="([^"]+)"/)?.[1]).toBe(
        canonical,
      );
      expect(html).toMatch(/property="og:locale" content="en_AU"/);
      expect(html).toMatch(/name="twitter:card" content="summary_large_image"/);
      const preview = `${siteOrigin}/images/brand/em-preview.jpg`;
      expect(html.match(/property="og:image" content="([^"]+)"/)?.[1]).toBe(
        preview,
      );
      expect(html).toMatch(/property="og:image:width" content="1200"/);
      expect(html).toMatch(/property="og:image:height" content="630"/);
      expect(html).toMatch(/property="og:image:type" content="image\/jpeg"/);
      expect(html.match(/name="twitter:image" content="([^"]+)"/)?.[1]).toBe(
        preview,
      );
    } else expect(html).not.toMatch(/rel="canonical"|property="og:url"/);
  });
}

test("every internal link on the exported pages resolves", async ({
  request,
}) => {
  const links = new Set<string>();
  for (const route of routes)
    for (const match of (await (await request.get(route)).text()).matchAll(
      /<a[^>]*href="(\/[^"#?]*)/g,
    ))
      links.add(match[1]);
  expect(links).toContain("/contact/");
  expect(links).toContain("/projects/synthetic-project-01/");
  for (const link of links)
    expect((await request.get(link)).status(), link).toBe(200);
});

test("contact page links only the published direct channels", async ({
  request,
}) => {
  const html = await (await request.get("/contact/")).text();
  expect(html).toMatch(/href="tel:\+61412345678"/);
  expect(html).toMatch(/href="mailto:owner@example.test"/);
  expect(html).toMatch(/href="https:\/\/www.facebook.com\/emcarpentryexample"/);
  expect(html).not.toMatch(/<form[ >]|<input[ >]|<textarea[ >]|type="file"/);
});

test("removed submission, media and export endpoints are not exported", async ({
  request,
}) => {
  for (const path of [
    "/api/enquiries/",
    "/api/reviews/",
    "/api/intake/token/",
    "/admin/export/",
    "/media/55555555-5555-4555-8555-555555555555/",
    "/projects/unpublished-example/",
  ])
    expect((await request.get(path)).status(), path).toBe(404);
});

test("the home page carries the Search Console verification tag", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain(
    '<meta name="google-site-verification" content="8BzCu1m1C1iFw9vXDEj_wVDnw_YOmcn7II27slsQewA"/>',
  );
});

test("logo and preview image are exported and robots follows the indexing setting", async ({
  request,
}) => {
  const logo = await request.get("/images/brand/em-logo.webp");
  expect(logo.status()).toBe(200);
  expect(logo.headers()["content-type"]).toMatch(/image\/webp/);
  const preview = await request.get("/images/brand/em-preview.jpg");
  expect(preview.status()).toBe(200);
  expect(preview.headers()["content-type"]).toMatch(/image\/jpeg/);
  const bytes = await preview.body();
  expect(bytes.length).toBeLessThan(300 * 1024);
  const robots = await (await request.get("/robots.txt")).text();
  if (indexing) {
    expect(robots).toMatch(/Allow: \//);
    for (const path of ["/admin", "/login", "/api/"])
      expect(robots).toContain(`Disallow: ${path}`);
  } else expect(robots).toMatch(/Disallow: \/$/m);
});

test("pages carry the exported Content-Security-Policy", async ({
  request,
}) => {
  const headers = await readFile("out/_headers", "utf8");
  const policy = headers.match(/^ {2}Content-Security-Policy: (.+)$/m)?.[1];
  expect(policy).toContain(
    "connect-src 'self' https://auth.example.test https://cms.example.test",
  );
  expect(policy).toContain("frame-ancestors 'none'");
  for (const route of ["/", "/login/", "/admin/"])
    expect(
      (await request.get(route)).headers()["content-security-policy"],
      route,
    ).toBe(policy);
});

test("favicons and the web manifest are linked and exported", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  const links = [
    ...html.matchAll(/<link[^>]*rel="(icon|apple-touch-icon|manifest)"[^>]*>/g),
  ].map((match) => ({
    rel: match[1],
    href: match[0].match(/href="([^"]+)"/)?.[1] ?? "",
    sizes: match[0].match(/sizes="([^"]+)"/)?.[1],
  }));
  expect(links).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ rel: "icon", sizes: "48x48" }),
      // Google shows a square icon whose size is a multiple of 48 pixels.
      expect.objectContaining({ rel: "icon", sizes: "192x192" }),
      expect.objectContaining({ rel: "apple-touch-icon", sizes: "180x180" }),
      expect.objectContaining({ rel: "manifest" }),
    ]),
  );
  for (const { href } of links) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
  }
  const manifestHref = links.find((link) => link.rel === "manifest")?.href;
  const manifest = await (await request.get(manifestHref ?? "")).json();
  expect(manifest).toMatchObject({
    name: "EM Carpentry & Home Maintenance",
    short_name: "EM Carpentry",
    start_url: "/",
  });
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.status(), icon.src).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/image\/png/);
  }
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual([
    "192x192",
    "512x512",
  ]);
});

test("business structured data uses the published details without invented claims", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  const match = html.match(
    /<script[^>]*id="business-structured-data"[^>]*>([\s\S]*?)<\/script>/,
  );
  expect(match, "JSON-LD script is rendered").toBeTruthy();
  expect(html).toMatch(/<title>EM Carpentry &amp; Home Maintenance<\/title>/);
  const business = JSON.parse(match?.[1] ?? "{}");
  expect(business).toMatchObject({
    "@type": "HomeAndConstructionBusiness",
    name: "EM Carpentry & Home Maintenance",
    telephone: "+61412345678",
    email: "owner@example.test",
    sameAs: ["https://www.facebook.com/emcarpentryexample"],
    foundingDate: "2018",
    areaServed: { name: "Geelong and nearby suburbs" },
  });
  const website = html.match(
    /<script[^>]*id="website-structured-data"[^>]*>([\s\S]*?)<\/script>/,
  );
  if (siteOrigin) {
    const logo = `${siteOrigin}/images/brand/em-logo.webp`;
    expect(business).toMatchObject({ url: siteOrigin, image: logo, logo });
    expect(JSON.parse(website?.[1] ?? "{}")).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "EM Carpentry & Home Maintenance",
      alternateName: "EM Carpentry",
      url: `${siteOrigin}/`,
    });
  } else {
    expect(business.logo).toBeUndefined();
    expect(website).toBeNull();
  }
  for (const key of [
    "address",
    "aggregateRating",
    "review",
    "priceRange",
    "openingHours",
  ])
    expect(business[key], key).toBeUndefined();
});

test("sitemap lists exactly the canonical public pages and projects", async ({
  request,
}) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).not.toMatch(/\/admin|\/login|\/api\//);
  const entries = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1],
  );
  if (!indexing || !siteOrigin) {
    expect(entries).toEqual([]);
    return;
  }
  const projects = (await readdir("out/projects", { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => `/projects/${entry.name}/`);
  expect(projects.length).toBeGreaterThan(0);
  expect(new Set(entries)).toEqual(
    new Set(
      [...routes, ...projects].map((path) => new URL(path, siteOrigin).href),
    ),
  );
});
