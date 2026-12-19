// Builds the 1200 × 630 link-preview image from the logo. The logo sits at
// full height in the centre, and its plain background continues to the sides
// so the square logo has no visible edge.
// Run with `node scripts/create-preview-image.mjs` after changing the logo.
import sharp from "sharp";

const logo = "public/images/brand/em-logo.webp";
const output = "public/images/brand/em-preview.jpg";
const width = 1200;
const height = 630;
const feather = 90;

// Repeat the logo's outer edge pixels sideways, then blur them, so the sides
// continue its plain background rather than a stretched copy of the letters.
const side = (width - height) / 2;
const background = await sharp(
  await sharp(logo)
    .resize(height, height)
    .extend({ left: side, right: side, extendWith: "copy" })
    .toBuffer(),
)
  .blur(30)
  .toBuffer();

// Fade the logo's left and right edges into the background.
const mask = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${height}" height="${height}">
    <defs><linearGradient id="g">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset="${feather / height}" stop-color="#fff"/>
      <stop offset="${1 - feather / height}" stop-color="#fff"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
  </svg>`,
);
const centred = await sharp(logo)
  .resize(height, height)
  .ensureAlpha()
  .composite([{ input: mask, blend: "dest-in" }])
  .png()
  .toBuffer();

const { size } = await sharp(background)
  .composite([{ input: centred, left: side, top: 0 }])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(output);
console.log(
  `Wrote ${output} (${width} × ${height}, ${Math.round(size / 1024)} KB).`,
);
