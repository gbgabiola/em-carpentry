import assert from "node:assert/strict";
import test from "node:test";
import { contentSecurityPolicy } from "../../scripts/content-security-policy.mjs";

test("the page policy allows only the site and its configured API origins", () => {
  const policy = contentSecurityPolicy(
    "https://auth.example.test",
    "https://cms.example.test",
  );
  const directives = new Map(
    policy.split("; ").map((value) => {
      const [name, ...sources] = value.split(" ");
      return [name, sources.join(" ")];
    }),
  );
  assert.equal(directives.get("default-src"), "'self'");
  assert.equal(
    directives.get("connect-src"),
    "'self' https://auth.example.test https://cms.example.test",
  );
  for (const [name, value] of [
    ["object-src", "'none'"],
    ["base-uri", "'none'"],
    ["frame-ancestors", "'none'"],
    ["form-action", "'self'"],
  ])
    assert.equal(directives.get(name), value, name);
  assert.doesNotMatch(policy, /\*|https?:(?:;|$)|'unsafe-eval'/);
});

test("the page policy refuses sources that are not exact origins", () => {
  for (const [auth, api] of [
    ["https://auth.example.test/em_carpentry/auth", "https://cms.example.test"],
    ["https://auth.example.test", "https://cms.example.test; script-src *"],
  ])
    assert.throws(() => contentSecurityPolicy(auth, api), /exact origins/);
});
