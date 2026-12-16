import { migrationTarget } from "../server/content-api/migration-target.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from "jose";
import { contentApiConfig } from "../server/content-api/config.ts";
import { createTokenVerifier } from "../server/content-api/auth.ts";
import { contentRepository } from "../server/content-api/repository.ts";
import {
  createContentApi,
  maxContentBytes,
} from "../server/content-api/handler.ts";

const config = contentApiConfig({
  CMS_BUILD_SECRET: "a".repeat(64),
  CMS_OWNER_ID: "website-owner",
  CMS_ALLOWED_ORIGIN: "https://em-carpentry.pages.dev",
  NEON_AUTH_BASE_URL: "https://auth.example.test/neondb/auth",
  NEON_AUTH_JWKS_URL:
    "https://auth.example.test/neondb/auth/.well-known/jwks.json",
});
const project = {
  title: "Weatherboard entrance door repair",
  slug: "weatherboard-entrance-door-repair",
  summary: "Repair a sticking timber entrance door and replace damaged trim.",
  description:
    "Adjusted the timber door to clear the existing frame, replaced the damaged lower trim and checked the latch operation.",
  category: "Doors and fittings",
  location: "Geelong",
  completion_date: "2026-10-14",
  status: "draft",
  featured: false,
  comparison_enabled: false,
  images: [],
};
const testimonial = {
  display_name: "Olivia Bennett",
  body: "The back door closes smoothly now, and the new trim blends neatly with the hallway.",
  source: "direct",
  source_url: null,
  rating: null,
  consent: true,
  status: "draft",
};
const service = {
  name: "Timber door repairs",
  slug: "timber-door-repairs",
  description:
    "Repair and adjust timber doors, frames and fittings following an assessment.",
  display_order: 0,
  status: "published",
  publication_confirmed: true,
};

test("content API configuration refuses missing owner identity and unsafe origins or identity endpoints", () => {
  const valid = {
    CMS_BUILD_SECRET: config.buildSecret,
    CMS_OWNER_ID: config.ownerId,
    CMS_ALLOWED_ORIGIN: config.allowedOrigin,
    NEON_AUTH_BASE_URL: config.authBaseUrl,
    NEON_AUTH_JWKS_URL: config.jwksUrl,
  };
  for (const change of [
    { CMS_BUILD_SECRET: "short" },
    { CMS_DEPLOYMENT_SECRET: config.buildSecret },
    { CMS_DEPLOYMENT_SECRET: "short" },
    { CMS_RETENTION_TRIGGER_ENABLED: "yes" },
    { CMS_OWNER_ID: "" },
    { CMS_ALLOWED_ORIGIN: "http://example.test" },
    { CMS_ALLOWED_ORIGIN: "https://example.test/path" },
    { CMS_ALLOWED_ORIGIN: "https://example.test/" },
    { NEON_AUTH_JWKS_URL: "https://other.example.test/jwks" },
    { NEON_AUTH_BASE_URL: "https://user:secret@auth.example.test/auth" },
  ])
    assert.throws(() => contentApiConfig({ ...valid, ...change }));
});

test("schema migrations require the selected direct Neon content database", () => {
  const host = "ep-content.ap-southeast-1.aws.neon.tech";
  const valid = {
    DATABASE_URL_UNPOOLED: `postgresql://owner:private@${host}/em_carpentry?sslmode=require`,
    CMS_MIGRATION_HOST: host,
  };
  assert.equal(migrationTarget(valid), valid.DATABASE_URL_UNPOOLED);
  for (const change of [
    { CMS_MIGRATION_HOST: "" },
    {
      DATABASE_URL_UNPOOLED: valid.DATABASE_URL_UNPOOLED.replace(
        "em_carpentry",
        "caffeinawa",
      ),
    },
    { CMS_MIGRATION_HOST: "ep-other.ap-southeast-1.aws.neon.tech" },
    {
      CMS_MIGRATION_HOST: "ep-content-pooler.ap-southeast-1.aws.neon.tech",
      DATABASE_URL_UNPOOLED: valid.DATABASE_URL_UNPOOLED.replace(
        host,
        "ep-content-pooler.ap-southeast-1.aws.neon.tech",
      ),
    },
  ])
    assert.throws(() => migrationTarget({ ...valid, ...change }));
});

test("secure content API works against the generated PostgreSQL migrations", async (t) => {
  const db = new PGlite();
  t.after(async () => {
    await db.close();
  });
  await migrate(drizzle(db), { migrationsFolder: "db/migrations" });
  const repository = contentRepository(drizzle(db));
  const key = await generateKeyPair("EdDSA");
  const jwk = await exportJWK(key.publicKey);
  jwk.kid = "owner-auth-key";
  const verifier = createTokenVerifier(
    config,
    createLocalJWKSet({ keys: [jwk] }),
  );
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "EdDSA", kid: jwk.kid })
    .setIssuer(new URL(config.authBaseUrl).origin)
    .setSubject(config.ownerId)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key.privateKey);
  const outsider = await new SignJWT({
    role: "admin",
    email: "owner@example.test",
    user_metadata: { role: "admin" },
  })
    .setProtectedHeader({ alg: "EdDSA", kid: jwk.kid })
    .setIssuer(new URL(config.authBaseUrl).origin)
    .setSubject("different-account")
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key.privateKey);
  const api = createContentApi(config, repository, verifier);
  const call = (
    path,
    method = "GET",
    content,
    extra = {},
    credential = token,
  ) =>
    api(
      new Request(`https://api.example.test${path}`, {
        method,
        headers: {
          Origin: config.allowedOrigin,
          Authorization: `Bearer ${credential}`,
          ...(content !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
          ...extra,
        },
        ...(content !== undefined ? { body: JSON.stringify({ content }) } : {}),
      }),
    );
  let entry;

  await t.test(
    "only a server-side build key can read the build snapshot",
    async () => {
      for (const key of [undefined, "b".repeat(64), token]) {
        const response = await api(
          new Request("https://api.example.test/build/snapshot", {
            headers: key ? { "X-Build-Key": key } : {},
          }),
        );
        assert.equal(response.status, 401);
        assert.doesNotMatch(
          await response.text(),
          /website-owner|display_name|CMS_BUILD_SECRET/,
        );
      }
      const response = await api(
        new Request("https://api.example.test/build/snapshot", {
          headers: { "X-Build-Key": config.buildSecret },
        }),
      );
      assert.equal(response.status, 200);
      assert.equal((await response.json()).revision, 0);
      assert.equal(response.headers.get("access-control-allow-origin"), null);
      assert.equal(
        (
          await call(
            "/admin/entries/projects",
            "GET",
            undefined,
            {},
            config.buildSecret,
          )
        ).status,
        401,
      );
    },
  );

  await t.test(
    "anonymous and non-owner calls fail before bodies or storage are accessed",
    async () => {
      let touches = 0;
      const blocked = new Proxy(repository, {
        get() {
          return async () => {
            touches++;
            throw new Error("Unexpected storage access.");
          };
        },
      });
      const guarded = createContentApi(config, blocked, verifier);
      const request = new Request(
        "https://api.example.test/admin/entries/projects",
        { method: "POST" },
      );
      Object.defineProperty(request, "body", {
        get() {
          throw new Error("Body was inspected before authentication.");
        },
      });
      assert.equal((await guarded(request)).status, 401);
      assert.equal(
        (
          await guarded(
            new Request("https://api.example.test/admin/entries/projects", {
              headers: { Authorization: `Bearer ${outsider}` },
            }),
          )
        ).status,
        403,
      );
      const forged = new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer(new URL(config.authBaseUrl).origin)
        .setSubject(config.ownerId)
        .setIssuedAt()
        .setExpirationTime("10m");
      const badToken = await forged.sign(
        new TextEncoder().encode("untrusted-browser-signing-key"),
      );
      assert.equal(
        (
          await guarded(
            new Request("https://api.example.test/admin/entries/projects", {
              headers: { Authorization: `Bearer ${badToken}` },
            }),
          )
        ).status,
        401,
      );
      assert.equal(touches, 0);
    },
  );

  await t.test(
    "expired tokens and tokens for a different issuer are rejected",
    async () => {
      for (const change of ["expired", "issuer"]) {
        const jwt = await new SignJWT({})
          .setProtectedHeader({ alg: "EdDSA", kid: jwk.kid })
          .setIssuer(
            change === "issuer"
              ? "https://different-auth.example.test"
              : new URL(config.authBaseUrl).origin,
          )
          .setSubject(config.ownerId)
          .setIssuedAt(Math.floor(Date.now() / 1000) - 1000)
          .setExpirationTime(
            change === "expired" ? Math.floor(Date.now() / 1000) - 10 : "10m",
          )
          .sign(key.privateKey);
        assert.equal(
          (await call("/admin/entries/projects", "GET", undefined, {}, jwt))
            .status,
          401,
        );
      }
    },
  );

  await t.test(
    "cross-origin access is limited to the configured site",
    async () => {
      const denied = await call("/admin/entries/projects", "GET", undefined, {
        Origin: "https://untrusted.example.test",
      });
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get("access-control-allow-origin"), null);
      const preflight = await api(
        new Request("https://api.example.test/admin/entries/projects", {
          method: "OPTIONS",
          headers: {
            Origin: config.allowedOrigin,
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers":
              "authorization, content-type, if-match",
          },
        }),
      );
      assert.equal(preflight.status, 204);
      assert.equal(
        preflight.headers.get("access-control-allow-origin"),
        config.allowedOrigin,
      );
      assert.equal(
        preflight.headers.get("access-control-allow-credentials"),
        null,
      );
      const invalid = await api(
        new Request("https://api.example.test/admin/entries/projects", {
          method: "OPTIONS",
          headers: {
            Origin: config.allowedOrigin,
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "x-admin-role",
          },
        }),
      );
      assert.equal(invalid.status, 403);
    },
  );

  await t.test(
    "content envelopes enforce bounds and reject privileged or unknown fields",
    async () => {
      assert.equal(
        (
          await call("/admin/entries/projects", "POST", {
            ...project,
            ownerId: config.ownerId,
          })
        ).status,
        422,
      );
      assert.equal(
        (
          await call("/admin/entries/projects", "POST", {
            ...project,
            status: "published",
          })
        ).status,
        422,
      );
      assert.equal(
        (
          await call("/admin/entries/services", "POST", {
            ...service,
            publication_confirmed: false,
          })
        ).status,
        422,
      );
      const oversized = await api(
        new Request("https://api.example.test/admin/entries/projects", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: "x".repeat(maxContentBytes + 1),
        }),
      );
      assert.equal(oversized.status, 413);
      const wrongType = await api(
        new Request("https://api.example.test/admin/entries/projects", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "text/plain",
          },
          body: "{}",
        }),
      );
      assert.equal(wrongType.status, 415);
      const malformed = await api(
        new Request("https://api.example.test/admin/entries/projects", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: "{",
        }),
      );
      assert.equal(malformed.status, 400);
    },
  );

  await t.test(
    "owner creates a private project without exposing it in the public snapshot",
    async () => {
      const response = await call("/admin/entries/projects", "POST", project);
      assert.equal(response.status, 201);
      assert.equal(response.headers.get("etag"), '"1"');
      entry = (await response.json()).entry;
      assert.equal(entry.kind, "projects");
      assert.equal(entry.content.title, project.title);
      assert.equal(
        (await (await call("/admin/publication")).json()).content.projects
          .length,
        0,
      );
      const ownerEntry = await call(`/admin/entries/projects/${entry.id}`);
      assert.equal(ownerEntry.status, 200);
      assert.match(ownerEntry.headers.get("cache-control"), /no-store/);
    },
  );

  await t.test(
    "saving requires a matching revision and concurrent edits cannot silently overwrite",
    async () => {
      assert.equal(
        (await call(`/admin/entries/projects/${entry.id}`, "PUT", project))
          .status,
        428,
      );
      const results = await Promise.all([
        call(
          `/admin/entries/projects/${entry.id}`,
          "PUT",
          {
            ...project,
            summary: "Adjust the latch and replace the split lower trim.",
          },
          { "If-Match": '"1"' },
        ),
        call(
          `/admin/entries/projects/${entry.id}`,
          "PUT",
          {
            ...project,
            summary: "Alternative estimate awaiting owner review.",
          },
          { "If-Match": '"1"' },
        ),
      ]);
      assert.deepEqual(
        results.map((result) => result.status).sort(),
        [200, 409],
      );
      entry = (await (await call(`/admin/entries/projects/${entry.id}`)).json())
        .entry;
      assert.equal(entry.revision, 2);
    },
  );

  await t.test(
    "publication exposes approved content and keeps draft services and private feedback out",
    async () => {
      await call("/admin/entries/services", "POST", service);
      await call("/admin/entries/services", "POST", {
        ...service,
        slug: "pending-decking-assessment",
        name: "Decking assessment",
        status: "draft",
        publication_confirmed: false,
      });
      await call("/admin/entries/testimonials", "POST", testimonial);
      assert.equal(
        (
          await call("/admin/entries/testimonials", "POST", {
            ...testimonial,
            status: "published",
            consent: false,
          })
        ).status,
        422,
      );
      assert.equal(
        (
          await call("/admin/entries/testimonials", "POST", {
            ...testimonial,
            source: "facebook",
            source_url: "https://www.facebook.com/EMscarpentryworks",
            rating: 5,
          })
        ).status,
        422,
      );
      await call("/admin/entries/testimonials", "POST", {
        ...testimonial,
        status: "published",
        source: "facebook",
        source_url: "https://www.facebook.com/EMscarpentryworks",
      });
      const response = await call("/admin/publications", "POST");
      assert.equal(response.status, 201);
      const visible = (await response.json()).content;
      assert.equal(visible.projects.length, 0);
      assert.equal(visible.services.length, 1);
      assert.equal(visible.testimonials.length, 1);
      assert.equal(visible.testimonials[0].source, "facebook");
      assert.equal(visible.testimonials[0].rating, null);
      assert.equal(visible.testimonials[0].consent, undefined);
      assert.equal(visible.services[0].publication_confirmed, undefined);
    },
  );

  await t.test(
    "published project snapshots remain stable until the owner publishes again",
    async () => {
      const image = {
        id: "80000000-0000-4000-8000-000000000001",
        src: "https://res.cloudinary.com/em-carpentry-test/image/upload/v1/projects/entrance.webp",
        alt: "Repaired lower timber trim beside the entrance door.",
        width: 1200,
        height: 900,
        role: "gallery",
      };
      const published = { ...project, status: "published", images: [image] };
      assert.equal(
        (
          await call(`/admin/entries/projects/${entry.id}`, "PUT", published, {
            "If-Match": '"2"',
          })
        ).status,
        200,
      );
      assert.equal((await call("/admin/publications", "POST")).status, 201);
      const snapshot = await (await call("/admin/publication")).json();
      assert.equal(snapshot.content.projects[0].title, project.title);
      assert.equal(
        (
          await call(
            `/admin/entries/projects/${entry.id}`,
            "PUT",
            { ...published, title: "Entrance door and trim repair" },
            { "If-Match": '"3"' },
          )
        ).status,
        200,
      );
      assert.equal(
        (await (await call("/admin/publication")).json()).content.projects[0]
          .title,
        project.title,
      );
      await call("/admin/publications", "POST");
      assert.equal(
        (await (await call("/admin/publication")).json()).content.projects[0]
          .title,
        "Entrance door and trim repair",
      );
    },
  );

  await t.test(
    "publication validation rolls back rather than exposing malformed stored content",
    async () => {
      const before = await repository.snapshot();
      await db.query(
        "insert into cms.entries(kind,content) values ('services',$1)",
        [
          {
            ...service,
            slug: "corrupt-service",
            private_note: "Do not publish this note.",
          },
        ],
      );
      assert.equal((await call("/admin/publications", "POST")).status, 422);
      assert.equal((await repository.snapshot()).revision, before.revision);
      await db.exec(
        "delete from cms.entries where content->>'slug'='corrupt-service'",
      );
    },
  );

  await t.test(
    "unpublished feedback keeps its retention clock through edits and is purged after expiry",
    async () => {
      const created = await call("/admin/entries/testimonials", "POST", {
        ...testimonial,
        display_name: "Daniel Hart",
      });
      const original = (await created.json()).entry;
      assert.ok(Date.parse(original.expiresAt) > Date.now() + 29 * 86400000);
      const changed = await call(
        `/admin/entries/testimonials/${original.id}`,
        "PUT",
        {
          ...testimonial,
          display_name: "Daniel Hart",
          body: "The repaired garden gate opens freely and lines up with the existing latch.",
        },
        { "If-Match": '"1"' },
      );
      assert.equal(changed.status, 200);
      assert.equal((await changed.json()).entry.expiresAt, original.expiresAt);
      await db.query(
        "update cms.entries set expires_at=now()-interval '1 second' where id=$1",
        [original.id],
      );
      assert.equal(
        (await call(`/admin/entries/testimonials/${original.id}`)).status,
        404,
      );
      const listed = await (await call("/admin/entries/testimonials")).json();
      assert.ok(listed.entries.every((entry) => entry.id !== original.id));
      // Admin requests hide expired feedback; the hourly schedule deletes it.
      const stored = "select count(*)::int as n from cms.entries where id=$1";
      assert.equal((await db.query(stored, [original.id])).rows[0].n, 1);
      await repository.purgeExpired();
      assert.equal((await db.query(stored, [original.id])).rows[0].n, 0);
    },
  );

  await t.test(
    "pagination is bounded and unknown collections or duplicate slugs are rejected",
    async () => {
      assert.equal((await call("/admin/entries/enquiries")).status, 404);
      assert.equal((await call("/admin/entries/projects?page=0")).status, 400);
      assert.equal(
        (await call("/admin/entries/projects?page=1&page=2")).status,
        400,
      );
      assert.equal(
        (await call("/admin/entries/projects", "POST", project)).status,
        409,
      );
      for (let i = 0; i < 22; i++)
        await repository.create("faqs", {
          question: `Can the existing timber fitting be repaired? ${i}`,
          answer:
            "The owner will assess its condition before recommending repair or replacement.",
          status: "draft",
          publication_confirmed: false,
          display_order: i,
        });
      const page = await (await call("/admin/entries/faqs")).json();
      assert.equal(page.entries.length, 20);
      assert.equal(page.hasNext, true);
    },
  );

  await t.test(
    "PostgreSQL grants do not expose the CMS schema to an unrelated role",
    async () => {
      await db.exec("create role portfolio_visitor nologin");
      await db.exec("set role portfolio_visitor");
      try {
        await assert.rejects(
          db.query("select * from cms.entries"),
          /permission denied/,
        );
        await assert.rejects(
          db.query("select * from cms.site_deployment"),
          /permission denied/,
        );
      } finally {
        await db.exec("reset role");
      }
    },
  );

  await t.test(
    "database failures return generic responses without customer values or secrets",
    async (t) => {
      const broken = {
        ...repository,
        snapshot: async () => {
          throw new Error("postgres://private-password customer@example.test", {
            cause: { code: "57P01" },
          });
        },
      };
      const logged = [];
      t.mock.method(console, "error", (...values) => logged.push(values));
      const response = await createContentApi(
        config,
        broken,
        verifier,
      )(
        new Request("https://api.example.test/build/snapshot", {
          headers: { "X-Build-Key": config.buildSecret },
        }),
      );
      assert.equal(response.status, 503);
      assert.doesNotMatch(
        await response.text(),
        /private-password|customer@example/,
      );
      // The failure is logged with fixed fields only, never its message.
      assert.equal(logged.length, 1);
      assert.doesNotMatch(
        JSON.stringify(logged),
        /private-password|customer@example|[a-f0-9]{64}/,
      );
      assert.deepEqual(JSON.parse(logged[0][1]), {
        method: "GET",
        route: "/build/snapshot",
        error: "Error",
        code: "57P01",
      });
    },
  );
});
