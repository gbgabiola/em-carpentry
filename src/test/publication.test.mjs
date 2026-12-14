import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parsePublication } from "../server/content-api/publication.ts";
import { publicationView } from "../server/content-api/publication-view.ts";
import {
  fetchPublication,
  readPublication,
  usesPublication,
  maxPublicationBytes,
} from "../server/content-api/publication-file.ts";
import { publication } from "./publication-fixture.mjs";
const projectId = publication().content.projects[0].id;
const serviceId = publication().content.services[0].id;
const config = {
  CMS_API_URL: "https://cms.example.test",
  CMS_BUILD_SECRET: "a".repeat(64),
};
const response = (value) => Response.json(value);

test("publication validates public-only fields and preserves real Facebook attribution and image dimensions", () => {
  const parsed = parsePublication(publication());
  const view = publicationView(parsed);
  assert.equal(
    view.projects[0].images[0].src,
    publication().content.projects[0].images[0].src,
  );
  assert.equal(view.projects[0].images[0].width, 1200);
  assert.equal(view.projects[0].images[0].project_id, projectId);
  assert.equal(view.reviews[0].rating, null);
  assert.equal(view.reviews[0].source, "facebook");
  assert.equal(view.services[0].publication_confirmed, true);
  assert.equal(view.settings.phone, "+61412345678");
  assert.deepEqual(parsePublication(parsed), parsed);
});
test("publication rejects private fields, unapproved media, invented Facebook ratings and ambiguous identities", () => {
  const mutations = [
    (p) => {
      p.content.projects[0].status = "draft";
    },
    (p) => {
      p.content.testimonials[0].consent = true;
    },
    (p) => {
      p.content.testimonials[0].email = "private@example.test";
    },
    (p) => {
      p.content.testimonials[0].rating = 5;
    },
    (p) => {
      p.content.projects[0].images = [];
    },
    (p) => {
      p.content.projects[0].images[0].src =
        "https://example.test/private/photo.webp";
    },
    (p) => {
      p.content.projects[0].images[0].src += "?token=private";
    },
    (p) => {
      p.content.projects.push({ ...p.content.projects[0] });
    },
    (p) => {
      p.content.projects.push({ ...p.content.projects[0], id: serviceId });
    },
    (p) => {
      p.content.services[0].id = projectId;
    },
    (p) => {
      p.revision = 0;
    },
    (p) => {
      p.generatedAt = null;
    },
    (p) => {
      p.schemaVersion = 2;
    },
  ];
  for (const mutate of mutations) {
    const p = publication();
    mutate(p);
    assert.throws(() => parsePublication(p));
  }
});
test("revision zero is an explicit empty publication rather than seeded sample content", () => {
  const p = publication();
  p.revision = 0;
  p.generatedAt = null;
  p.content = {
    projects: [],
    services: [],
    faqs: [],
    testimonials: [],
    settings: null,
  };
  assert.equal(parsePublication(p).revision, 0);
  assert.deepEqual(publicationView(parsePublication(p)).projects, []);
  assert.equal(usesPublication({}), false);
  assert.equal(usesPublication({ CMS_CONTENT_SOURCE: "snapshot" }), true);
  assert.throws(() => usesPublication({ CMS_CONTENT_SOURCE: "typo" }));
});
test("protected publication fetch uses only the selected HTTPS origin and writes validated content atomically", async () => {
  const dir = await mkdtemp(join(tmpdir(), "carpentry-publication-"));
  const path = join(dir, "published.json");
  try {
    let calls = 0;
    const fetcher = async (url, options) => {
      calls++;
      assert.equal(String(url), "https://cms.example.test/build/snapshot");
      assert.equal(options.headers["X-Build-Key"], config.CMS_BUILD_SECRET);
      assert.equal(options.redirect, "error");
      assert.equal(options.cache, "no-store");
      assert.ok(options.signal);
      return response(publication());
    };
    assert.equal(await fetchPublication(config, fetcher, path), 8);
    assert.equal(calls, 1);
    assert.equal((await readPublication(path)).revision, 8);
    if (process.platform !== "win32")
      assert.equal((await stat(path)).mode & 0o777, 0o600);
    assert.ok(
      !(await readFile(path, "utf8")).includes(config.CMS_BUILD_SECRET),
    );
    const saved = await readFile(path, "utf8");
    for (const bad of [
      async () => new Response("unauthorised", { status: 401 }),
      async () => new Response("redirect", { status: 302 }),
      async () =>
        new Response("html", { headers: { "content-type": "text/html" } }),
      async () => response({ ...publication(), schemaVersion: 2 }),
      async () =>
        new Response("x", {
          headers: {
            "content-type": "application/json",
            "content-length": String(maxPublicationBytes + 1),
          },
        }),
      async () => {
        throw Error("offline");
      },
    ]) {
      await assert.rejects(fetchPublication(config, bad, path));
      assert.equal(await readFile(path, "utf8"), saved);
    }
    const invalidOrigins = [
      "http://cms.example.test",
      "https://name:pass@cms.example.test",
      "https://cms.example.test/other",
      "https://cms.example.test/?token=private",
      "https://cms.example.test/#fragment",
    ];
    for (const origin of invalidOrigins)
      await assert.rejects(
        fetchPublication({ ...config, CMS_API_URL: origin }, fetcher, path),
      );
    await assert.rejects(
      fetchPublication(
        { ...config, CMS_BUILD_SECRET: "invalid" },
        fetcher,
        path,
      ),
    );
    assert.equal(calls, 1);
    let cancelled = false;
    const oversized = async () =>
      new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(new Uint8Array(maxPublicationBytes + 1));
          },
          cancel() {
            cancelled = true;
          },
        }),
        { headers: { "content-type": "application/json" } },
      );
    await assert.rejects(fetchPublication(config, oversized, path));
    assert.equal(cancelled, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
