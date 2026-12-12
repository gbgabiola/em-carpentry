import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ownerApi,
  OwnerApiError,
  httpsEndpoint,
} from "../features/owner/api.ts";
const service = {
  name: "Timber gate repairs",
  slug: "timber-gate-repairs",
  description:
    "Repair timber gate boards, hinges and latches following an inspection.",
  display_order: 1,
  status: "draft",
  publication_confirmed: false,
};
const id = "fd73edaa-6125-47f4-aa01-dfca7f678c1a";
test("owner client restricts endpoint origins and validates identity and collection paths before sending", async () => {
  for (const value of [
    "http://cms.example.test",
    "https://name:password@cms.example.test",
    "https://cms.example.test/?secret=x",
    "https://cms.example.test/#key",
  ])
    assert.throws(() => httpsEndpoint(value, true));
  assert.throws(() => httpsEndpoint("https://cms.example.test/other", true));
  let calls = 0;
  const request = async () => {
    calls++;
    return Response.json({});
  };
  const client = ownerApi("https://cms.example.test", async () => "", request);
  await assert.rejects(
    client.list("projects"),
    (error) => error instanceof OwnerApiError && error.status === 401,
  );
  await assert.rejects(client.list("../settings"));
  await assert.rejects(client.list("services", 0));
  assert.equal(calls, 0);
});
test("owner client sends short-lived bearer credentials, omits cookies and preserves revision checks", async () => {
  let calls = 0;
  const client = ownerApi(
    "https://cms.example.test",
    async () => "owner-jwt",
    async (url, options) => {
      calls++;
      assert.equal(options.headers.Authorization, "Bearer owner-jwt");
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.equal(options.cache, "no-store");
      assert.equal(
        url,
        `https://cms.example.test/admin/entries/services/${id}`,
      );
      assert.equal(options.method, "PUT");
      assert.equal(options.headers["If-Match"], '"3"');
      assert.deepEqual(JSON.parse(options.body), { content: service });
      return Response.json({
        entry: { id, kind: "services", revision: 4, content: service },
      });
    },
  );
  assert.equal(
    (await client.save("services", service, { id, revision: 3 })).revision,
    4,
  );
  assert.equal(calls, 1);
  await assert.rejects(
    client.save(
      "services",
      { ...service, status: "published" },
      { id, revision: 4 },
    ),
  );
  assert.equal(calls, 1);
});
test("owner client reports session loss, denied access and conflicting saves without returning provider diagnostics", async () => {
  for (const status of [401, 403, 409, 503]) {
    const client = ownerApi(
      "https://cms.example.test",
      async () => "owner-jwt",
      async () =>
        Response.json({ error: "private-database-diagnostic" }, { status }),
    );
    await assert.rejects(
      client.save("services", service, { id, revision: 1 }),
      (error) =>
        error instanceof OwnerApiError &&
        error.status === status &&
        !error.message.includes("private-database"),
    );
  }
});
test("owner client rejects cross-collection responses and private publication fields", async () => {
  const client = ownerApi(
    "https://cms.example.test",
    async () => "owner-jwt",
    async () =>
      Response.json({
        entries: [{ id, kind: "settings", revision: 1, content: service }],
        page: 1,
        hasNext: false,
      }),
  );
  await assert.rejects(client.list("services"));
  const publication = ownerApi(
    "https://cms.example.test",
    async () => "owner-jwt",
    async () =>
      Response.json({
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
        secret: "private",
      }),
  );
  await assert.rejects(publication.publication());
});
