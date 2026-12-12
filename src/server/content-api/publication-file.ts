import { open, mkdir, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname } from "node:path";
import { parsePublication } from "./publication.ts";
export const publicationPath = ".verification/published-content.json";
export const maxPublicationBytes = 8 * 1024 * 1024;
export function usesPublication(
  env: Record<string, string | undefined> = process.env,
) {
  const source = env.CMS_CONTENT_SOURCE || "supabase";
  if (!["snapshot", "supabase"].includes(source))
    throw new Error("Invalid content source.");
  return source === "snapshot";
}
export async function readPublication(path = publicationPath) {
  const file = await open(/* turbopackIgnore: true */ path, "r");
  try {
    if ((await file.stat()).size > maxPublicationBytes)
      throw new Error("Publication is too large.");
    const buffer = Buffer.alloc(maxPublicationBytes + 1);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    if (bytesRead > maxPublicationBytes)
      throw new Error("Publication is too large.");
    return parsePublication(
      JSON.parse(buffer.subarray(0, bytesRead).toString("utf8")),
    );
  } finally {
    await file.close();
  }
}
export async function fetchPublication(
  env: Record<string, string | undefined> = process.env,
  request: typeof fetch = fetch,
  path = publicationPath,
) {
  // Only explicitly configured HTTPS API endpoints receive the build credential.
  const url = new URL(env.CMS_API_URL || "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname !== "/" && url.pathname !== "")
  )
    throw new Error("Use an HTTPS API origin.");
  const key = env.CMS_BUILD_SECRET || "";
  if (!/^[a-f0-9]{64}$/.test(key))
    throw new Error("Configure the private build key.");
  url.pathname = "/build/snapshot";
  const response = await request(url, {
    headers: { "X-Build-Key": key, Accept: "application/json" },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (
    !response.ok ||
    !/^application\/json(?:\s*;|$)/i.test(
      response.headers.get("content-type") || "",
    )
  )
    throw new Error("Could not obtain the publication.");
  const length = response.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > maxPublicationBytes))
    throw new Error("Publication is too large.");
  if (!response.body) throw new Error("Missing publication.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > maxPublicationBytes) {
        await reader.cancel();
        throw new Error("Publication is too large.");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const snapshot = parsePublication(
    JSON.parse(Buffer.concat(chunks).toString("utf8")),
  );
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    const file = await open(temporary, "wx", 0o600);
    try {
      await file.writeFile(JSON.stringify(snapshot));
    } finally {
      await file.close();
    }
    await rename(temporary, path);
  } finally {
    await unlink(temporary).catch(() => {});
  }
  return snapshot.revision;
}
