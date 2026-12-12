import sharp from "sharp";
export async function photoFixture() {
  const boards = Array.from(
    { length: 9 },
    (_, i) =>
      `<rect x="${140 + i * 185}" y="130" width="165" height="1090" fill="${i % 2 ? "#9b723e" : "#ad824a"}"/><path d="M${170 + i * 185} 180v950" stroke="#74512c" stroke-width="5"/>`,
  ).join("");
  const gate = `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1400"><rect width="2000" height="1400" fill="#d0c4b0"/>${boards}<path d="M120 350H1810M120 1060H1810" stroke="#694c2e" stroke-width="115"/><path d="M260 1100L1630 290" stroke="#694c2e" stroke-width="100"/><rect x="1630" y="620" width="220" height="55" rx="8" fill="#34322f"/></svg>`;
  return sharp(Buffer.from(gate))
    .withMetadata({ orientation: 6, density: 300 })
    .jpeg()
    .toBuffer();
}
