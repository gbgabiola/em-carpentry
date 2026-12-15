import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

function luminance(hex) {
  const channels = hex
    .match(/[a-f\d]{2}/gi)
    .map((channel) => Number.parseInt(channel, 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}
function contrast(first, second) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}
test("both themes meet AA contrast for normal text and focus indicators", async () => {
  const css = await readFile(
    new URL("../app/globals.css", import.meta.url),
    "utf8",
  );
  for (const theme of [":root", ':root[data-theme="dark"]']) {
    const start = css.indexOf(`${theme} {`);
    assert.ok(start >= 0, theme);
    const block = css.slice(start, css.indexOf("}", start));
    const tokens = Object.fromEntries(
      [...block.matchAll(/--([a-z-]+):\s*(#[a-f\d]{6})/gi)].map((match) => [
        match[1],
        match[2],
      ]),
    );
    for (const background of ["background", "surface"]) {
      for (const text of ["foreground", "muted", "accent"]) {
        assert.ok(
          contrast(tokens[text], tokens[background]) >= 4.5,
          `${theme}: ${text} on ${background}`,
        );
      }
      assert.ok(
        contrast(tokens.accent, tokens[background]) >= 3,
        `${theme} focus indicator`,
      );
    }
    assert.ok(
      contrast(tokens["button-text"], tokens.button) >= 4.5,
      `${theme} button text`,
    );
  }
});
