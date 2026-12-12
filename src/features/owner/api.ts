import { z } from "zod";
import {
  parseContent,
  entryKindSchema,
  type EntryKind,
} from "../../server/content-api/contracts.ts";
import { parsePublication } from "../../server/content-api/publication.ts";
export class OwnerApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function httpsEndpoint(value: string, originOnly = false) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (originOnly && url.pathname !== "/")
  )
    throw new Error("Configure secure owner endpoints.");
  return url.href.replace(/\/$/, "");
}
const entrySchema = z.object({
  id: z.uuid(),
  kind: entryKindSchema,
  revision: z.number().int().positive(),
  content: z.record(z.string(), z.unknown()),
});
export type OwnerEntry = z.infer<typeof entrySchema>;
function entry(input: unknown, kind: EntryKind) {
  const value = entrySchema.parse(input);
  if (value.kind !== kind) throw new Error("Unexpected collection.");
  return { ...value, content: parseContent(kind, value.content) };
}
export function ownerApi(
  origin: string,
  token: () => Promise<string>,
  request: typeof fetch = fetch,
) {
  const base = httpsEndpoint(origin, true);
  async function call(
    path: string,
    method = "GET",
    content?: unknown,
    revision?: number,
  ) {
    const jwt = await token();
    if (!jwt || jwt.length > 8192 || /\s/.test(jwt))
      throw new OwnerApiError(401, "Sign in to continue.");
    const headers: Record<string, string> = {
      Authorization: `Bearer ${jwt}`,
      Accept: "application/json",
    };
    if (content !== undefined) headers["Content-Type"] = "application/json";
    if (revision !== undefined) headers["If-Match"] = `"${revision}"`;
    const response = await request(base + path, {
      method,
      headers,
      body: content === undefined ? undefined : JSON.stringify({ content }),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok)
      throw new OwnerApiError(
        response.status,
        response.status === 401
          ? "Your session ended. Sign in again."
          : response.status === 403
            ? "This account does not have owner access."
            : response.status === 409
              ? "This entry changed. Reload it before saving; your edits are still here."
              : response.status === 422
                ? "Check the fields and publication permission."
                : "Content is temporarily unavailable. Your changes have not been confirmed.",
      );
    if (!response.headers.get("content-type")?.startsWith("application/json"))
      throw new Error("Unexpected API response.");
    return response.json();
  }
  return {
    async list(kind: EntryKind, page = 1) {
      if (
        !entryKindSchema.safeParse(kind).success ||
        !Number.isInteger(page) ||
        page < 1 ||
        page > 9999
      )
        throw new Error("Invalid collection page.");
      const result = z
        .object({
          entries: z.array(z.unknown()).max(20),
          hasNext: z.boolean(),
          page: z.number().int(),
        })
        .parse(await call(`/admin/entries/${kind}?page=${page}`));
      return {
        ...result,
        entries: result.entries.map((value) => entry(value, kind)),
      };
    },
    async save(
      kind: EntryKind,
      content: unknown,
      existing?: Pick<OwnerEntry, "id" | "revision">,
    ) {
      entryKindSchema.parse(kind);
      if (existing) {
        z.uuid().parse(existing.id);
        z.number().int().positive().max(999999999).parse(existing.revision);
      }
      const parsed = parseContent(kind, content);
      const result = await call(
        `/admin/entries/${kind}${existing ? `/${existing.id}` : ""}`,
        existing ? "PUT" : "POST",
        parsed,
        existing?.revision,
      );
      return entry(z.object({ entry: z.unknown() }).parse(result).entry, kind);
    },
    async deployment() {
      return z
        .strictObject({
          revision: z.number().int().min(0),
          confirmedAt: z.iso.datetime().nullable(),
        })
        .parse(await call("/admin/deployment"));
    },
    async publication() {
      return parsePublication(await call("/admin/publication"));
    },
    async publish() {
      return parsePublication(await call("/admin/publications", "POST"));
    },
  };
}
