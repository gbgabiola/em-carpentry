import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { optimiseProjectPhoto } from "../../lib/images/process.ts";
import { MAX_PROJECT_PHOTO_BYTES } from "../../lib/images/limits.ts";
import { PhotoError, type photoRepository } from "./photo-repository.ts";
import type { PrivatePhotoStorage } from "./cloudinary.ts";
export function photoService(
  records: ReturnType<typeof photoRepository>,
  storage: PrivatePhotoStorage,
) {
  async function read(id: string) {
    const row = await records.get(id);
    if (!row || row.deleting)
      throw new PhotoError(404, "Photo is unavailable.");
    let bytes: Buffer;
    try {
      bytes = await storage.read(id, row.version);
    } catch {
      throw new PhotoError(503, "Photo storage is temporarily unavailable.");
    }
    if (
      bytes.length !== row.bytes ||
      createHash("sha256").update(bytes).digest("hex") !== row.sha256
    )
      throw new PhotoError(503, "Photo integrity could not be verified.");
    return { row, bytes };
  }
  return {
    read,
    async list(page: number) {
      return records.list(page);
    },
    async upload(request: Request) {
      if (
        !/^image\/(jpeg|png|webp)$/i.test(
          request.headers.get("content-type") ?? "",
        )
      )
        throw new PhotoError(415, "Use a JPEG, PNG or WebP photo.");
      const length = request.headers.get("content-length");
      if (
        length &&
        (!/^\d+$/.test(length) || Number(length) > MAX_PROJECT_PHOTO_BYTES)
      )
        throw new PhotoError(413, "Choose a photo no larger than 4 MiB.");
      const reader = request.body?.getReader();
      if (!reader) throw new PhotoError(400, "Choose a photo.");
      let size = 0;
      const chunks: Uint8Array[] = [];
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > MAX_PROJECT_PHOTO_BYTES) {
            await reader.cancel();
            throw new PhotoError(413, "Choose a photo no larger than 4 MiB.");
          }
          chunks.push(part.value);
        }
      } finally {
        reader.releaseLock();
      }
      let normalized: Buffer;
      try {
        normalized = await optimiseProjectPhoto(Buffer.concat(chunks));
      } catch {
        throw new PhotoError(
          422,
          "Use a valid, non-animated JPEG, PNG or WebP photo up to 4 MiB.",
        );
      }
      const id = randomUUID();
      let uploaded = false;
      try {
        const version = await storage.upload(id, normalized);
        uploaded = true;
        const bytes = await storage.read(id, version);
        const metadata = await sharp(bytes, {
          limitInputPixels: 24000000,
        }).metadata();
        if (
          bytes.length < 1 ||
          bytes.length > MAX_PROJECT_PHOTO_BYTES ||
          metadata.format !== "webp" ||
          !metadata.width ||
          !metadata.height ||
          metadata.width > 1600 ||
          metadata.height > 1600 ||
          (metadata.pages ?? 1) > 1 ||
          metadata.exif?.length ||
          metadata.xmp?.length ||
          metadata.iptc?.length
        )
          throw Error("Unexpected stored photo.");
        const row = await records.create({
          id,
          version,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          bytes: bytes.length,
          width: metadata.width,
          height: metadata.height,
        });
        return {
          id: row.id,
          width: row.width,
          height: row.height,
          bytes: row.bytes,
          createdAt: row.createdAt.toISOString(),
          deleting: false,
        };
      } catch (error) {
        if (uploaded) await storage.remove(id).catch(() => {});
        if (error instanceof PhotoError) throw error;
        throw new PhotoError(503, "Photo upload was not confirmed. Try again.");
      }
    },
    async remove(id: string) {
      const row = await records.claimUnused(id);
      if (!row) return;
      try {
        await storage.remove(id);
        await records.removeClaimed(id);
      } catch {
        throw new PhotoError(
          503,
          "Photo deletion was not confirmed. Retry deletion before using this photo.",
        );
      }
    },
  };
}
export type PhotoService = ReturnType<typeof photoService>;
