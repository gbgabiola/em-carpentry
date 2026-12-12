import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { PassThrough } from "node:stream";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { photoFixture } from "./photo-fixture.mjs";
import {
  cloudinarySettings,
  privatePhotoStorage,
} from "../server/content-api/cloudinary.ts";
import { photoRepository } from "../server/content-api/photo-repository.ts";
import { photoService } from "../server/content-api/photos.ts";
import { contentRepository } from "../server/content-api/repository.ts";
import { createContentApi } from "../server/content-api/handler.ts";
import { parsePublication } from "../server/content-api/publication.ts";
import { staticPhotoPattern } from "../lib/images/publication.ts";
import { copyPublicationPhotos } from "../../scripts/publication-photos.mjs";
const config = {
  buildSecret: "a".repeat(64),
  deploymentSecret: "b".repeat(64),
  ownerId: "owner",
  allowedOrigin: "https://site.example.test",
  authBaseUrl: "https://auth.example.test/auth",
  jwksUrl: "https://auth.example.test/jwks",
};
const settings = {
  cloudName: "gbgabiola",
  apiKey: "123456789012345",
  apiSecret: "private-fixture-secret-only",
};
test("private photo configuration fails closed for partial credentials and unsafe cloud names", () => {
  assert.equal(cloudinarySettings({}), null);
  const valid = {
    CLOUDINARY_CLOUD_NAME: settings.cloudName,
    CLOUDINARY_API_KEY: settings.apiKey,
    CLOUDINARY_API_SECRET: settings.apiSecret,
  };
  assert.deepEqual(cloudinarySettings(valid), settings);
  for (const change of [
    { CLOUDINARY_API_SECRET: "" },
    { CLOUDINARY_CLOUD_NAME: "../other" },
    { CLOUDINARY_CLOUD_NAME: "https://example.test" },
  ])
    assert.throws(() => cloudinarySettings({ ...valid, ...change }));
});
test("storage SDK uses authenticated assets, a fixed project prefix and server-side signed delivery", async () => {
  const originalUpload = cloudinary.uploader.upload_stream;
  const originalRemove = cloudinary.uploader.destroy;
  let removed = false;
  let sent;
  cloudinary.uploader.upload_stream = (options, callback) => {
    sent = options;
    const stream = new PassThrough();
    stream.resume();
    stream.on("finish", () =>
      callback(null, {
        public_id: options.public_id,
        resource_type: "image",
        type: "authenticated",
        format: "webp",
        version: 42,
      }),
    );
    return stream;
  };
  cloudinary.uploader.destroy = async (id, options) => {
    assert.equal(
      id,
      "em-carpentry/private/ad43a195-98f1-46ab-88f1-2cc653bedca9",
    );
    assert.equal(options.type, "authenticated");
    removed = true;
    return { result: "ok" };
  };
  try {
    const storage = privatePhotoStorage(settings, async (url, options) => {
      assert.equal(url.origin, "https://res.cloudinary.com");
      assert.match(url.pathname, /^\/gbgabiola\/image\/authenticated\/s--/);
      assert.equal(url.search, "");
      assert.ok(!String(url).includes(settings.apiSecret));
      assert.equal(options.redirect, "error");
      assert.equal(options.credentials, "omit");
      return new Response(new Uint8Array([1, 2, 3]), {
        headers: { "Content-Type": "image/webp" },
      });
    });
    const id = "ad43a195-98f1-46ab-88f1-2cc653bedca9";
    assert.equal(await storage.upload(id, Buffer.from("fixture")), 42);
    assert.equal(sent.type, "authenticated");
    assert.equal(sent.overwrite, false);
    assert.equal(sent.api_secret, settings.apiSecret);
    assert.deepEqual(await storage.read(id, 42), Buffer.from([1, 2, 3]));
    await storage.remove(id);
    assert.equal(removed, true);
  } finally {
    cloudinary.uploader.upload_stream = originalUpload;
    cloudinary.uploader.destroy = originalRemove;
  }
});
test("private uploads stay private through drafts and enter the static build only after approval", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  const db = drizzle(pg);
  await migrate(db, {
    migrationsFolder: "db/migrations",
    migrationsSchema: "cms_migrations",
  });
  const repository = contentRepository(db);
  const records = photoRepository(db);
  const objects = new Map();
  let uploadCalls = 0;
  let readCalls = 0;
  let failRemoval = false;
  const storage = {
    async upload(id, bytes) {
      uploadCalls++;
      objects.set(id, Buffer.from(bytes));
      return 42;
    },
    async read(id) {
      readCalls++;
      return Buffer.from(objects.get(id) ?? []);
    },
    async remove(id) {
      if (failRemoval) throw Error("private-fixture-secret-only");
      objects.delete(id);
    },
  };
  const library = photoService(records, storage);
  const api = createContentApi(
    config,
    repository,
    async (token) => (token === "owner-token" ? "owner" : "other"),
    undefined,
    library,
  );
  const call = (path, method = "GET", body, headers = {}) =>
    api(
      new Request(`https://cms.example.test${path}`, {
        method,
        headers: { Authorization: "Bearer owner-token", ...headers },
        body,
        ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
      }),
    );
  const save = (path, method, content, revision) =>
    call(path, method, JSON.stringify({ content }), {
      "Content-Type": "application/json",
      ...(revision ? { "If-Match": `"${revision}"` } : {}),
    });
  const jpeg = await photoFixture();
  let photo;
  let project;
  let published;
  await t.test(
    "authentication and upload limits reject requests before storage",
    async () => {
      assert.equal(
        (
          await call("/admin/photos", "POST", jpeg, {
            Authorization: "",
            "Content-Type": "image/jpeg",
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await call("/admin/photos", "POST", jpeg, {
            Authorization: "Bearer outsider",
            "Content-Type": "image/jpeg",
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await call("/admin/photos", "POST", jpeg, {
            "Content-Type": "image/svg+xml",
          })
        ).status,
        415,
      );
      assert.equal(
        (
          await call("/admin/photos", "POST", "not a photo", {
            "Content-Type": "image/jpeg",
          })
        ).status,
        422,
      );
      assert.equal(
        (
          await call("/admin/photos", "POST", jpeg, {
            "Content-Type": "image/jpeg",
            "Content-Length": "4194305",
          })
        ).status,
        413,
      );
      assert.equal(uploadCalls, 0);
    },
  );
  await t.test(
    "normalisation removes metadata and the API returns no private delivery URLs",
    async () => {
      const response = await call("/admin/photos", "POST", jpeg, {
        "Content-Type": "image/jpeg",
      });
      assert.equal(response.status, 201);
      const result = await response.json();
      photo = result.photo;
      assert.ok(photo.id);
      assert.ok(photo.width <= 1600 && photo.height <= 1600);
      assert.ok(photo.height > photo.width);
      assert.doesNotMatch(
        JSON.stringify(result),
        /api_key|api_secret|signature|sha256|authenticated/,
      );
      const metadata = await sharp(objects.get(photo.id)).metadata();
      assert.equal(metadata.format, "webp");
      assert.equal(metadata.exif, undefined);
      assert.equal(metadata.orientation, undefined);
      const preview = await call(`/admin/photos/${photo.id}`);
      assert.equal(preview.status, 200);
      assert.equal(preview.headers.get("content-type"), "image/webp");
      assert.match(preview.headers.get("cache-control"), /no-store/);
    },
  );
  const draft = {
    title: "Belmont timber gate restoration",
    slug: "belmont-timber-gate-restoration",
    summary:
      "Replace damaged boards and realign the latch on a timber side gate.",
    description:
      "Replaced deteriorated boards, adjusted the hinges and refitted the latch to align with the existing fence post.",
    category: "Gates and fencing",
    location: "Belmont, Geelong",
    completion_date: "2026-11-28",
    featured: true,
    comparison_enabled: false,
    status: "draft",
    photo_publication_confirmed: false,
    images: [],
  };
  await t.test(
    "draft references cannot bypass permission or expose photos through the build key",
    async () => {
      draft.images = [
        {
          id: photo.id,
          private: true,
          width: photo.width,
          height: photo.height,
          alt: "Restored timber gate with aligned latch and diagonal bracing",
          role: "gallery",
        },
      ];
      const created = await save("/admin/entries/projects", "POST", draft);
      assert.equal(created.status, 201);
      project = (await created.json()).entry;
      const snapshot = await call("/build/snapshot", "GET", undefined, {
        "X-Build-Key": config.buildSecret,
      });
      assert.doesNotMatch(await snapshot.text(), new RegExp(photo.id));
      assert.equal(
        (await call(`/build/photos/${photo.id}?revision=1`)).status,
        401,
      );
      assert.equal(
        (
          await call(`/build/photos/${photo.id}?revision=1`, "GET", undefined, {
            "X-Build-Key": config.buildSecret,
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await save(
            `/admin/entries/projects/${project.id}`,
            "PUT",
            { ...draft, status: "published" },
            project.revision,
          )
        ).status,
        422,
      );
      const updated = await save(
        `/admin/entries/projects/${project.id}`,
        "PUT",
        { ...draft, status: "published", photo_publication_confirmed: true },
        project.revision,
      );
      assert.equal(updated.status, 200);
      project = (await updated.json()).entry;
      const reads = readCalls;
      const response = await call("/admin/publications", "POST");
      assert.equal(response.status, 201);
      published = parsePublication(await response.json());
      assert.equal(readCalls, reads);
      assert.match(
        published.content.projects[0].images[0].src,
        staticPhotoPattern,
      );
      assert.doesNotMatch(
        JSON.stringify(published),
        /photo_publication_confirmed|"private"|authenticated/,
      );
    },
  );
  await t.test(
    "approved bytes are copied into static assets with a verified content hash",
    async () => {
      const dir = await mkdtemp(join(tmpdir(), "carpentry-photo-build-"));
      try {
        await copyPublicationPhotos(
          published,
          dir,
          {
            CMS_API_URL: "https://cms.example.test",
            CMS_BUILD_SECRET: config.buildSecret,
          },
          (url, options) => api(new Request(url, options)),
        );
        const image = published.content.projects[0].images[0];
        assert.deepEqual(
          await readFile(join(dir, image.src)),
          objects.get(photo.id),
        );
        const expected = createHash("sha256")
          .update(objects.get(photo.id))
          .digest("hex");
        assert.ok(image.src.includes(expected));
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  );
  await t.test(
    "deletion is blocked by saved projects and by the confirmed live publication",
    async () => {
      assert.equal(
        (await call(`/admin/photos/${photo.id}`, "DELETE")).status,
        409,
      );
      assert.equal(
        await repository.confirmDeployment(published.revision),
        true,
      );
      const changed = await save(
        `/admin/entries/projects/${project.id}`,
        "PUT",
        { ...draft, status: "archived", images: [] },
        project.revision,
      );
      assert.equal(changed.status, 200);
      assert.equal(
        (await call(`/admin/photos/${photo.id}`, "DELETE")).status,
        409,
      );
      const next = await repository.publish();
      assert.equal(await repository.confirmDeployment(next.revision), true);
      failRemoval = true;
      assert.equal(
        (await call(`/admin/photos/${photo.id}`, "DELETE")).status,
        503,
      );
      assert.equal((await call(`/admin/photos/${photo.id}`)).status, 404);
      assert.equal(
        (
          await save("/admin/entries/projects", "POST", {
            ...draft,
            slug: "second-gate-restoration",
          })
        ).status,
        422,
      );
      failRemoval = false;
      assert.equal(
        (await call(`/admin/photos/${photo.id}`, "DELETE")).status,
        204,
      );
      assert.equal(await records.get(photo.id), null);
      assert.equal(
        (await call(`/admin/photos/${photo.id}`, "DELETE")).status,
        204,
      );
    },
  );
});
test("static photo downloads fail closed for altered bytes and credentials never reach output", async () => {
  const dir = await mkdtemp(join(tmpdir(), "carpentry-photo-check-"));
  try {
    const bytes = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#78551c" },
    })
      .webp()
      .toBuffer();
    const id = "ad43a195-98f1-46ab-88f1-2cc653bedca9";
    const sha = createHash("sha256").update(bytes).digest("hex");
    const snapshot = {
      revision: 1,
      content: {
        projects: [
          { images: [{ id, src: `/images/projects/${id}-${sha}.webp` }] },
        ],
      },
    };
    const env = {
      CMS_API_URL: "https://cms.example.test",
      CMS_BUILD_SECRET: config.buildSecret,
    };
    await assert.rejects(
      copyPublicationPhotos(
        snapshot,
        dir,
        env,
        async () =>
          new Response("tampered", {
            headers: { "Content-Type": "image/webp" },
          }),
      ),
      /integrity/,
    );
    await assert.rejects(
      copyPublicationPhotos(
        snapshot,
        dir,
        { ...env, CMS_API_URL: "http://cms.example.test" },
        async () => {
          throw Error("Must not send credentials");
        },
      ),
      /origin/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
