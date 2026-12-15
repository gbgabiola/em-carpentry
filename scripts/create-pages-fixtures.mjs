import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { publication } from "../src/test/publication-fixture.mjs";
import { photoFixture } from "../src/test/photo-fixture.mjs";
import { syntheticProjects } from "../src/test/portfolio-fixture.mjs";
import { optimiseProjectPhoto } from "../src/lib/images/process.ts";
import { publicationPath } from "../src/server/content-api/publication-file.ts";
await mkdir(".verification", { recursive: true });
const sample = publication();
sample.content.projects.push(...syntheticProjects());
await writeFile(".verification/pages-sample.json", JSON.stringify(sample));
// --local also makes the sample the content that `npm run dev` reads.
if (process.argv.includes("--local"))
  await writeFile(publicationPath, JSON.stringify(sample), { mode: 0o600 });
const input = await photoFixture();
await writeFile(".verification/photo-upload.jpg", input);
await writeFile(
  ".verification/photo-preview.webp",
  await optimiseProjectPhoto(input),
);
for (const [role, background] of [
  ["before", "#6b4c32"],
  ["after", "#c6a466"],
])
  await writeFile(
    `.verification/synthetic-${role}.webp`,
    await sharp({
      create: { width: 800, height: 600, channels: 3, background },
    })
      .webp()
      .toBuffer(),
  );
