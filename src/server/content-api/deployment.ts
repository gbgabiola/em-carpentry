import { createHash } from "node:crypto";
import { z } from "zod";
import { parsePublication } from "./publication.ts";
export const manifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  revision: z.number().int().min(0).max(2147483647),
  generatedAt: z.iso.datetime().nullable(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
export function publicationManifest(input: unknown) {
  const snapshot = parsePublication(input);
  return {
    schemaVersion: 1 as const,
    revision: snapshot.revision,
    generatedAt: snapshot.generatedAt,
    sha256: createHash("sha256").update(JSON.stringify(snapshot)).digest("hex"),
  };
}
export async function confirmPublishedManifest(
  origin: string,
  expected: ReturnType<typeof publicationManifest>,
  request: typeof fetch = fetch,
) {
  const url = new URL("/publication.json", origin);
  url.searchParams.set("revision", String(expected.revision));
  const response = await request(url, {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.startsWith("application/json")
  )
    return false;
  const body = await readSmallJson(response, 4096);
  const parsed = manifestSchema.safeParse(body);
  return (
    parsed.success &&
    parsed.data.revision === expected.revision &&
    parsed.data.generatedAt === expected.generatedAt &&
    parsed.data.sha256 === expected.sha256
  );
}
export async function readSmallJson(message: Request | Response, limit = 4096) {
  const reader = message.body?.getReader();
  if (!reader) throw Error("Missing JSON.");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw Error("Body exceeds limit.");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
