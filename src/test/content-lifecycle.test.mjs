import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { contentRepository } from "../server/content-api/repository.ts";
import { createContentApi } from "../server/content-api/handler.ts";
import {
  publicationManifest,
  confirmPublishedManifest,
} from "../server/content-api/deployment.ts";
import { publication } from "./publication-fixture.mjs";
const review = {
  display_name: "Grace Wilson",
  body: "The restored timber gate opens smoothly and the replacement boards blend neatly with the fence.",
  source: "direct",
  source_url: null,
  rating: null,
  consent: true,
  status: "published",
};
const config = {
  buildSecret: "a".repeat(64),
  deploymentSecret: "b".repeat(64),
  retentionTriggerEnabled: true,
  ownerId: "owner",
  allowedOrigin: "https://site.example.test",
  authBaseUrl: "https://auth.example.test/auth",
  jwksUrl: "https://auth.example.test/jwks",
};
test("deployment receipts are bound to the exact publication and the configured HTTPS site", async () => {
  const manifest = publicationManifest(publication());
  assert.match(manifest.sha256, /^[a-f0-9]{64}$/);
  const request = async (url, options) => {
    assert.equal(url.origin, config.allowedOrigin);
    assert.equal(url.pathname, "/publication.json");
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    return Response.json(manifest);
  };
  assert.equal(
    await confirmPublishedManifest(config.allowedOrigin, manifest, request),
    true,
  );
  assert.equal(
    await confirmPublishedManifest(
      config.allowedOrigin,
      { ...manifest, revision: 9 },
      request,
    ),
    false,
  );
  const other = publication();
  other.content.testimonials[0].body = "Repaired gate latch and trim.";
  assert.notEqual(publicationManifest(other).sha256, manifest.sha256);
  assert.equal(
    await confirmPublishedManifest(config.allowedOrigin, manifest, async () =>
      Response.json({ ...manifest, sha256: "0".repeat(64) }),
    ),
    false,
  );
});
test("retention follows confirmed deployments and does not extend pending feedback through edits or prepared builds", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec("create role cms_api nologin");
  const db = drizzle(pg);
  await migrate(db, {
    migrationsFolder: "db/migrations",
    migrationsSchema: "cms_migrations",
  });
  const privileges = await pg.query(
    "select has_table_privilege('cms_api','cms.site_deployment','SELECT') as can_read, has_table_privilege('cms_api','cms.site_deployment','UPDATE') as can_confirm, has_table_privilege('cms_api','cms.site_deployment','DELETE') as can_delete",
  );
  assert.deepEqual(privileges.rows, [
    { can_read: true, can_confirm: true, can_delete: false },
  ]);
  const repository = contentRepository(db);
  const created = await repository.create("testimonials", review);
  assert.ok(created.expiresAt);
  const edited = await repository.update("testimonials", created.id, 1, {
    ...review,
    body: "The timber gate now closes evenly and the latch lines up correctly.",
  });
  assert.equal(edited.expiresAt.getTime(), created.expiresAt.getTime());
  const first = await repository.publish();
  assert.equal(
    (await repository.get("testimonials", created.id)).expiresAt.getTime(),
    created.expiresAt.getTime(),
  );
  assert.deepEqual(await repository.deployment(), {
    revision: 0,
    confirmedAt: null,
  });
  const live = publicationManifest(first);
  let siteManifest = live;
  const api = createContentApi(
    config,
    repository,
    async () => "owner",
    async () => Response.json(siteManifest),
  );
  const call = (path, method = "POST", headers = {}, body) =>
    api(
      new Request(`https://cms.example.test${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  assert.equal(
    (
      await call("/ops/deployment", "POST", {
        "X-Deployment-Key": config.buildSecret,
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await call(
        "/ops/deployment",
        "POST",
        { Authorization: "Bearer owner" },
        { revision: first.revision },
      )
    ).status,
    401,
  );
  siteManifest = { ...live, sha256: "0".repeat(64) };
  const keyHeaders = {
    "X-Deployment-Key": config.deploymentSecret,
    "Content-Type": "application/json",
  };
  assert.equal(
    (
      await call("/ops/deployment", "POST", keyHeaders, {
        revision: first.revision,
      })
    ).status,
    409,
  );
  assert.equal((await repository.deployment()).revision, 0);
  siteManifest = live;
  assert.equal(
    (
      await call("/ops/deployment", "POST", keyHeaders, {
        revision: first.revision,
      })
    ).status,
    200,
  );
  assert.equal(
    (await repository.get("testimonials", created.id)).expiresAt,
    null,
  );
  const confirmed = await repository.deployment();
  assert.ok(confirmed.confirmedAt);
  assert.equal(
    (
      await call("/ops/deployment", "POST", keyHeaders, {
        revision: first.revision,
      })
    ).status,
    200,
  );
  assert.deepEqual(await repository.deployment(), confirmed);
  await pg.query(
    "update cms.publications set created_at=now()-interval '31 days' where revision=$1",
    [first.revision],
  );
  await repository.purgeExpired();
  assert.equal((await repository.snapshot()).revision, first.revision);
  assert.equal(
    (await repository.get("testimonials", created.id)).expiresAt,
    null,
  );
  await repository.update("testimonials", created.id, 2, {
    ...review,
    status: "archived",
  });
  assert.equal(
    (await repository.get("testimonials", created.id)).expiresAt,
    null,
  );
  const second = await repository.publish();
  assert.deepEqual(second.content.testimonials, []);
  siteManifest = publicationManifest(second);
  assert.equal(
    (
      await call("/ops/deployment", "POST", keyHeaders, {
        revision: second.revision,
      })
    ).status,
    200,
  );
  const deadline = (await repository.get("testimonials", created.id)).expiresAt;
  assert.ok(deadline.getTime() > Date.now() + 29 * 86400000);
  assert.equal(await repository.confirmDeployment(first.revision), false);
  await pg.query(
    "update cms.publications set created_at=now()-interval '31 days'",
  );
  await pg.query(
    "update cms.entries set expires_at=now()-interval '1 second' where id=$1",
    [created.id],
  );
  await repository.purgeExpired();
  assert.equal(await repository.get("testimonials", created.id), null);
  const rows = (await pg.query("select revision from cms.publications")).rows;
  assert.deepEqual(rows, [{ revision: second.revision }]);
  assert.equal((await repository.snapshot()).revision, second.revision);
  const neverDisplayed = await repository.create("testimonials", {
    ...review,
    display_name: "Olivia Bennett",
  });
  const third = await repository.publish();
  await pg.query(
    "update cms.entries set expires_at=now()-interval '1 second' where id=$1",
    [neverDisplayed.id],
  );
  await assert.rejects(repository.snapshot(), /new publication/);
  assert.equal(await repository.confirmDeployment(third.revision), false);
  await pg.query(
    "update cms.publications set created_at=now()-interval '31 days' where revision=$1",
    [third.revision],
  );
  await repository.purgeExpired();
  assert.equal((await repository.snapshot()).revision, second.revision);
  assert.equal(await repository.get("testimonials", neverDisplayed.id), null);
  await t.test(
    "native hourly cleanup rejects ordinary requests, wrong trigger names and mismatched invocation identifiers",
    async () => {
      const payload = {
        version: 1,
        invocation_id: "invocation-1",
        trigger: { type: "schedule", id: "trigger-1", name: "cms-retention" },
        data: { scheduled_at: new Date().toISOString() },
      };
      const headers = {
        "Content-Type": "application/json",
        "x-neon-trigger-invocation-id": "invocation-1",
      };
      assert.equal(
        (await call("/internal/retention", "POST", {}, payload)).status,
        401,
      );
      assert.equal(
        (
          await call("/internal/retention", "POST", headers, {
            ...payload,
            invocation_id: "other",
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await call("/internal/retention", "POST", headers, {
            ...payload,
            trigger: { ...payload.trigger, name: "unrelated" },
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await call(
            "/internal/retention",
            "POST",
            { ...headers, Origin: config.allowedOrigin },
            payload,
          )
        ).status,
        401,
      );
      assert.equal(
        (await call("/internal/retention", "POST", headers, payload)).status,
        200,
      );
      assert.equal(
        (await call("/internal/retention", "POST", headers, payload)).status,
        200,
      );
      const local = createContentApi(
        { ...config, retentionTriggerEnabled: false },
        repository,
        async () => "owner",
      );
      assert.equal(
        (
          await local(
            new Request("https://cms.example.test/internal/retention", {
              method: "POST",
              headers,
              body: JSON.stringify(payload),
            }),
          )
        ).status,
        404,
      );
    },
  );
});
