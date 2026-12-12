import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, dirname, sep } from "node:path";
import { staticPhotoPattern } from "../src/lib/images/publication.ts";
import { MAX_PROJECT_PHOTO_BYTES } from "../src/lib/images/limits.ts";
export async function copyPublicationPhotos(
  snapshot,
  publicDirectory,
  env = process.env,
  request = fetch,
) {
  const assets = new Map();
  for (const project of snapshot.content.projects)
    for (const image of project.images) {
      const match = image.src.match(staticPhotoPattern);
      if (match) {
        if (match[1] !== image.id) throw Error("Photo identity mismatch.");
        const previous = assets.get(image.id);
        if (previous && previous.src !== image.src)
          throw Error("Photo versions conflict.");
        assets.set(image.id, { src: image.src, sha256: match[2] });
      }
    }
  if (!assets.size) return;
  const origin = new URL(env.CMS_API_URL ?? "");
  if (
    origin.protocol !== "https:" ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.pathname !== "/"
  )
    throw Error("Configure the private photo build origin.");
  const key = env.CMS_BUILD_SECRET ?? "";
  if (!/^[a-f0-9]{64}$/.test(key))
    throw Error("Configure the private photo build key.");
  const root = resolve(publicDirectory);
  let total = 0;
  for (const [id, asset] of assets) {
    const url = new URL(`/build/photos/${id}`, origin);
    url.searchParams.set("revision", String(snapshot.revision));
    const response = await request(url, {
      headers: { "X-Build-Key": key },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("image/webp") ||
      !response.body
    )
      throw Error("A published photo could not be obtained.");
    const chunks = [];
    let bytes = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        if (bytes > MAX_PROJECT_PHOTO_BYTES) {
          await reader.cancel();
          throw Error("A published photo exceeds its limit.");
        }
        chunks.push(part.value);
      }
    } finally {
      reader.releaseLock();
    }
    const data = Buffer.concat(chunks);
    total += data.length;
    if (total > 256 * 1024 * 1024)
      throw Error("Static photo output exceeds 256 MiB.");
    if (createHash("sha256").update(data).digest("hex") !== asset.sha256)
      throw Error("Published photo integrity mismatch.");
    const path = resolve(root, `.${asset.src}`);
    if (!path.startsWith(root + sep)) throw Error("Invalid photo output path.");
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  }
}
