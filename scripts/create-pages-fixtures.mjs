import { mkdir, writeFile } from "node:fs/promises";
import { publication } from "../src/test/publication-fixture.mjs";
import { photoFixture } from "../src/test/photo-fixture.mjs";
import { optimiseProjectPhoto } from "../src/lib/images/process.ts";
await mkdir(".verification", { recursive: true });
await writeFile(
  ".verification/pages-sample.json",
  JSON.stringify(publication()),
);
const input = await photoFixture();
await writeFile(".verification/photo-upload.jpg", input);
await writeFile(
  ".verification/photo-preview.webp",
  await optimiseProjectPhoto(input),
);
