import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { z } from "zod";
import { MAX_PROJECT_PHOTO_BYTES } from "../../lib/images/limits.ts";
export interface CloudinarySettings {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}
export interface PrivatePhotoStorage {
  upload(id: string, bytes: Buffer): Promise<number>;
  read(id: string, version: number): Promise<Buffer>;
  remove(id: string): Promise<void>;
}
export function cloudinarySettings(
  env: Record<string, string | undefined>,
): CloudinarySettings | null {
  const values = [
    env.CLOUDINARY_CLOUD_NAME,
    env.CLOUDINARY_API_KEY,
    env.CLOUDINARY_API_SECRET,
  ];
  if (values.every((value) => !value)) return null;
  const result = z
    .strictObject({
      cloudName: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/),
      apiKey: z.string().regex(/^[a-zA-Z0-9_-]{6,128}$/),
      apiSecret: z.string().regex(/^[^\s]{8,256}$/),
    })
    .safeParse({
      cloudName: values[0],
      apiKey: values[1],
      apiSecret: values[2],
    });
  if (!result.success)
    throw Error("Configure all private photo storage values together.");
  return result.data;
}
export function privatePhotoStorage(
  config: CloudinarySettings,
  request: typeof fetch = fetch,
): PrivatePhotoStorage {
  const credentials = {
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true,
    urlAnalytics: false,
    signature_algorithm: "sha256",
  };
  const publicId = (id: string) => `em-carpentry/private/${z.uuid().parse(id)}`;
  return {
    async upload(id, bytes) {
      const expected = publicId(id);
      const result = await new Promise<UploadApiResponse>((ok, fail) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            ...credentials,
            type: "authenticated",
            resource_type: "image",
            public_id: expected,
            overwrite: false,
            timeout: 20000,
          },
          (error, result) =>
            error || !result ? fail(Error("Photo upload failed.")) : ok(result),
        );
        stream.on("error", () => fail(Error("Photo upload failed.")));
        stream.end(bytes);
      });
      if (
        result.public_id !== expected ||
        result.type !== "authenticated" ||
        result.resource_type !== "image" ||
        result.format !== "webp" ||
        !Number.isSafeInteger(result.version) ||
        result.version < 1
      )
        throw Error("Unexpected photo upload result.");
      return result.version;
    },
    async read(id, version) {
      const url = new URL(
        cloudinary.url(publicId(id), {
          ...credentials,
          type: "authenticated",
          resource_type: "image",
          format: "webp",
          version,
          sign_url: true,
        }),
      );
      if (
        url.origin !== "https://res.cloudinary.com" ||
        !url.pathname.startsWith(`/${config.cloudName}/image/authenticated/`)
      )
        throw Error("Unexpected photo delivery endpoint.");
      const response = await request(url, {
        redirect: "error",
        credentials: "omit",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (
        !response.ok ||
        !response.headers.get("content-type")?.startsWith("image/webp") ||
        !response.body
      )
        throw Error("Photo download failed.");
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > MAX_PROJECT_PHOTO_BYTES) {
            await reader.cancel();
            throw Error("Photo is too large.");
          }
          chunks.push(part.value);
        }
      } finally {
        reader.releaseLock();
      }
      return Buffer.concat(chunks);
    },
    async remove(id) {
      const options = {
        ...credentials,
        type: "authenticated" as const,
        resource_type: "image" as const,
        invalidate: true,
        timeout: 15000,
      };
      const result = await cloudinary.uploader.destroy(publicId(id), options);
      if (!["ok", "not found"].includes(result.result))
        throw Error("Photo deletion is not confirmed.");
    },
  };
}
