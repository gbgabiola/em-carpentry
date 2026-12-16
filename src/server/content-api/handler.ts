import { PhotoError } from "./photo-repository.ts";
import type { PhotoService } from "./photos.ts";
import { staticPhotoPath } from "../../lib/images/publication.ts";
import { parseTriggerDelivery } from "@neon/functions/triggers";
import {
  readSmallJson,
  publicationManifest,
  confirmPublishedManifest,
} from "./deployment.ts";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { entryKindSchema, parseContent } from "./contracts.ts";
import type { ContentApiConfig } from "./config.ts";
import {
  PublicationUnavailableError,
  type ContentRepository,
} from "./repository.ts";

export const maxContentBytes = 65536;
class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
async function readContent(request: Request) {
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") ?? "",
    )
  )
    throw new RequestError(415, "Use a JSON request.");
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > maxContentBytes))
    throw new RequestError(413, "Content is too large.");
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, "A JSON body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > maxContentBytes) {
        await reader.cancel();
        throw new RequestError(413, "Content is too large.");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return z
      .strictObject({ content: z.record(z.string(), z.unknown()) })
      .parse(JSON.parse(Buffer.concat(chunks).toString("utf8"))).content;
  } catch {
    throw new RequestError(400, "Use a valid content envelope.");
  }
}
function revision(request: Request) {
  const value = request.headers.get("if-match");
  if (!value) throw new RequestError(428, "Reload the entry before saving.");
  if (!/^"[1-9]\d{0,8}"$/.test(value))
    throw new RequestError(400, "Invalid content revision.");
  return Number(value.slice(1, -1));
}
export function createContentApi(
  config: ContentApiConfig,
  repository: ContentRepository,
  verifyToken: (token: string) => Promise<string>,
  siteRequest: typeof fetch = fetch,
  photoLibrary?: PhotoService,
) {
  return async (request: Request): Promise<Response> => {
    const headers = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Origin",
    });
    const origin = request.headers.get("origin");
    const json = (value: unknown, status = 200) =>
      Response.json(value, { status, headers });
    if (origin && origin !== config.allowedOrigin)
      return json({ error: "Origin is not allowed." }, 403);
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    if (request.method === "OPTIONS") {
      if (!origin) return json({ error: "Origin is required." }, 403);
      const method = request.headers.get("access-control-request-method");
      const allowed = ["authorization", "content-type", "if-match"];
      const requested = (
        request.headers.get("access-control-request-headers") ?? ""
      )
        .toLowerCase()
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      if (
        !["GET", "POST", "PUT", "DELETE"].includes(method ?? "") ||
        requested.some((name) => !allowed.includes(name))
      )
        return json({ error: "Preflight is not allowed." }, 403);
      headers.set(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS",
      );
      headers.set("Access-Control-Allow-Headers", allowed.join(", "));
      headers.set("Access-Control-Expose-Headers", "ETag");
      return new Response(null, { status: 204, headers });
    }
    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, "");
      if (path === "/health" && request.method === "GET")
        return json({ status: "ok" });
      if (path === "/build/snapshot" && request.method === "GET") {
        const provided = request.headers.get("x-build-key");
        if (
          !provided ||
          !/^[a-f0-9]{64}$/.test(provided) ||
          !timingSafeEqual(
            Buffer.from(provided),
            Buffer.from(config.buildSecret),
          )
        )
          return json({ error: "Build access is required." }, 401);
        return json(await repository.snapshot());
      }
      const buildPhoto = path.match(/^\/build\/photos\/([^/]+)$/);
      if (buildPhoto && request.method === "GET") {
        const key = request.headers.get("x-build-key");
        if (
          !key ||
          !/^[a-f0-9]{64}$/.test(key) ||
          !timingSafeEqual(Buffer.from(key), Buffer.from(config.buildSecret))
        )
          return json({ error: "Build access is required." }, 401);
        if (!photoLibrary)
          return json({ error: "Photo library is not configured." }, 503);
        const id = z.uuid().safeParse(buildPhoto[1]);
        const values = url.searchParams.getAll("revision");
        const raw = values[0] ?? "";
        if (
          !id.success ||
          values.length !== 1 ||
          !/^[1-9]\d{0,9}$/.test(raw) ||
          Number(raw) > 2147483647
        )
          return json({ error: "Invalid photo publication." }, 400);
        const publication = await repository.snapshot(Number(raw));
        if (publication.revision !== Number(raw))
          return json({ error: "Photo publication is unavailable." }, 404);
        const found = publication.content.projects
          .flatMap((project) => project.images as { id: string; src: string }[])
          .find((image) => image.id === id.data);
        if (!found)
          return json({ error: "Photo is not in this publication." }, 404);
        const { row, bytes } = await photoLibrary.read(id.data);
        if (found.src !== staticPhotoPath(row.id, row.sha256))
          return json({ error: "Photo does not match this publication." }, 409);
        headers.set("Content-Type", "image/webp");
        return new Response(new Uint8Array(bytes), { headers });
      }
      if (path === "/internal/retention") {
        if (!config.retentionTriggerEnabled)
          return json({ error: "Not found." }, 404);
        if (request.method !== "POST")
          return json({ error: "Method is not available." }, 405);
        if (origin || !request.headers.get("x-neon-trigger-invocation-id"))
          return json({ error: "Trusted trigger delivery is required." }, 401);
        let body: unknown;
        try {
          body = await readSmallJson(request);
        } catch {
          return json({ error: "Invalid trigger delivery." }, 400);
        }
        const parsed = parseTriggerDelivery({ headers: request.headers, body });
        if (
          !parsed.ok ||
          parsed.invocation.type !== "schedule" ||
          parsed.invocation.trigger.name !== "cms-retention"
        )
          return json(
            { error: "Trusted retention schedule is required." },
            401,
          );
        await repository.purgeExpired();
        return json({ ok: true });
      }
      if (path === "/ops/deployment") {
        const key = request.headers.get("x-deployment-key");
        if (
          !config.deploymentSecret ||
          !key ||
          !/^[a-f0-9]{64}$/.test(key) ||
          !timingSafeEqual(
            Buffer.from(key),
            Buffer.from(config.deploymentSecret),
          )
        )
          return json(
            { error: "Deployment confirmation requires its private key." },
            401,
          );
        if (request.method !== "POST")
          return json({ error: "Method is not available." }, 405);
        if (
          !request.headers.get("content-type")?.startsWith("application/json")
        )
          return json({ error: "Use a JSON request." }, 415);
        let input: unknown;
        try {
          input = await readSmallJson(request);
        } catch {
          return json({ error: "Invalid deployment confirmation." }, 400);
        }
        const { revision } = z
          .strictObject({
            revision: z.number().int().positive().max(2147483647),
          })
          .parse(input);
        const publication = await repository.snapshot(revision);
        if (publication.revision !== revision)
          return json({ error: "Publication is not available." }, 404);
        if (
          !(await confirmPublishedManifest(
            config.allowedOrigin,
            publicationManifest(publication),
            siteRequest,
          ))
        )
          return json(
            { error: "The published website does not match this publication." },
            409,
          );
        if (!(await repository.confirmDeployment(revision)))
          return json(
            {
              error:
                "This publication is no longer eligible for deployment confirmation.",
            },
            409,
          );
        return json(await repository.deployment());
      }
      if (!path.startsWith("/admin/"))
        return json({ error: "Not found." }, 404);
      const authorization = request.headers.get("authorization");
      if (!authorization || !/^Bearer [^\s]{1,8192}$/i.test(authorization))
        return json({ error: "Sign in to continue." }, 401);
      let subject: string;
      try {
        subject = await verifyToken(authorization.slice(7));
      } catch {
        return json({ error: "Sign in to continue." }, 401);
      }
      if (subject !== config.ownerId)
        return json({ error: "Owner access is required." }, 403);
      await repository.purgeExpired();
      if (path === "/admin/photos/status" && request.method === "GET")
        return json({ enabled: !!photoLibrary });
      if (path === "/admin/photos") {
        if (!photoLibrary)
          return json({ error: "Photo library is not configured." }, 503);
        if (request.method === "POST")
          return json({ photo: await photoLibrary.upload(request) }, 201);
        if (request.method === "GET") {
          const values = url.searchParams.getAll("page");
          const page = values[0] ?? "1";
          if (values.length > 1 || !/^[1-9]\d{0,3}$/.test(page))
            return json({ error: "Invalid photo page." }, 400);
          return json(await photoLibrary.list(Number(page)));
        }
        return json({ error: "Method is not available." }, 405);
      }
      const photoMatch = path.match(/^\/admin\/photos\/([^/]+)$/);
      if (photoMatch) {
        if (!photoLibrary)
          return json({ error: "Photo library is not configured." }, 503);
        const id = z.uuid().safeParse(photoMatch[1]);
        if (!id.success) return json({ error: "Photo is unavailable." }, 404);
        if (request.method === "GET") {
          const { bytes } = await photoLibrary.read(id.data);
          headers.set("Content-Type", "image/webp");
          return new Response(new Uint8Array(bytes), { headers });
        }
        if (request.method === "DELETE") {
          await photoLibrary.remove(id.data);
          return new Response(null, { status: 204, headers });
        }
        return json({ error: "Method is not available." }, 405);
      }
      if (path === "/admin/deployment" && request.method === "GET")
        return json(await repository.deployment());
      if (path === "/admin/publication" && request.method === "GET")
        return json(await repository.snapshot());
      if (path === "/admin/publications" && request.method === "POST")
        return json(await repository.publish(), 201);
      const match = path.match(/^\/admin\/entries\/([^/]+)(?:\/([^/]+))?$/);
      if (!match) return json({ error: "Not found." }, 404);
      const kind = entryKindSchema.safeParse(match[1]);
      const id = match[2];
      if (!kind.success || (id && !z.uuid().safeParse(id).success))
        return json({ error: "Not found." }, 404);
      if (request.method === "GET") {
        if (id) {
          const entry = await repository.get(kind.data, id);
          if (!entry) return json({ error: "Not found." }, 404);
          headers.set("ETag", `"${entry.revision}"`);
          headers.set("Access-Control-Expose-Headers", "ETag");
          return json({ entry });
        }
        const query = url.searchParams.getAll("page");
        const raw = query[0] ?? "1";
        if (query.length > 1 || !/^[1-9]\d{0,3}$/.test(raw))
          return json({ error: "Invalid page." }, 400);
        const rows = await repository.list(kind.data, Number(raw));
        return json({
          entries: rows.slice(0, 20),
          page: Number(raw),
          hasNext: rows.length > 20,
        });
      }
      if (request.method === "POST" && !id) {
        const content = parseContent(kind.data, await readContent(request));
        const entry = await repository.create(kind.data, content);
        headers.set("ETag", `"${entry.revision}"`);
        headers.set("Access-Control-Expose-Headers", "ETag");
        return json({ entry }, 201);
      }
      if (request.method === "PUT" && id) {
        const expected = revision(request);
        const content = parseContent(kind.data, await readContent(request));
        const entry = await repository.update(kind.data, id, expected, content);
        if (!entry)
          return (await repository.get(kind.data, id))
            ? json({ error: "This entry changed. Reload before saving." }, 409)
            : json({ error: "Not found." }, 404);
        headers.set("ETag", `"${entry.revision}"`);
        headers.set("Access-Control-Expose-Headers", "ETag");
        return json({ entry });
      }
      return json({ error: "Method is not available." }, 405);
    } catch (error) {
      if (error instanceof PhotoError)
        return json({ error: error.message }, error.status);
      if (error instanceof PublicationUnavailableError)
        return json({ error: error.message }, 409);
      if (error instanceof RequestError)
        return json({ error: error.message }, error.status);
      if (error instanceof z.ZodError)
        return json(
          {
            error: "Check the content fields.",
            fields: [
              ...new Set(
                error.issues
                  .map((issue) => issue.path[0])
                  .filter((value) => typeof value === "string"),
              ),
            ],
          },
          422,
        );
      // Never return SQL diagnostics, content, connection strings or tokens.
      const databaseError =
        error instanceof Error && "cause" in error ? error.cause : error;
      const code =
        databaseError &&
        typeof databaseError === "object" &&
        "code" in databaseError
          ? databaseError.code
          : null;
      if (code === "23505")
        return json(
          { error: "An entry with that identity already exists." },
          409,
        );
      // Log only fixed fields: messages can carry SQL, content or secrets.
      console.error(
        "Content API request failed.",
        JSON.stringify({
          method: request.method,
          route: new URL(request.url).pathname.replace(
            /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
            ":id",
          ),
          error: error instanceof Error ? error.name : typeof error,
          code:
            typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)
              ? code
              : null,
        }),
      );
      return json({ error: "Content is temporarily unavailable." }, 503);
    }
  };
}
