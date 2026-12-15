import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { MAX_PROJECT_PHOTO_BYTES } from "../lib/images/limits.ts";
import { optimiseProjectPhoto } from "../lib/images/process.ts";
test("project photos are resized, oriented and stripped of original metadata", async () => {
  const input = await sharp({
    create: { width: 2000, height: 1000, channels: 3, background: "#78551c" },
  })
    .withMetadata({ orientation: 6, density: 300 })
    .jpeg()
    .toBuffer();
  const output = await optimiseProjectPhoto(input);
  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, "webp");
  assert.ok(metadata.width <= 1600 && metadata.height <= 1600);
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.orientation, undefined);
  assert.ok(metadata.height > metadata.width);
});
test("malformed, oversized and unsupported images are rejected", async () => {
  for (const input of [
    Buffer.from("not a photo"),
    Buffer.alloc(MAX_PROJECT_PHOTO_BYTES + 1),
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>',
    ),
  ])
    await assert.rejects(optimiseProjectPhoto(input));
});

test("an image at the upload boundary is processed and the next byte is rejected", async () => {
  const jpeg = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "white" },
  })
    .jpeg()
    .toBuffer();
  const boundaryImage = Buffer.concat([
    jpeg,
    Buffer.alloc(MAX_PROJECT_PHOTO_BYTES - jpeg.length),
  ]);
  assert.equal(
    (await sharp(await optimiseProjectPhoto(boundaryImage)).metadata()).format,
    "webp",
  );
  await assert.rejects(
    optimiseProjectPhoto(Buffer.concat([boundaryImage, Buffer.alloc(1)])),
    /Photo size is invalid/,
  );
});
