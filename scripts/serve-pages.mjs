import { createServer } from "node:http";
import { readFile, stat, realpath } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const root = await realpath("out");
// Serve the same page policy Cloudflare applies from _headers.
const policy = (await readFile(resolve(root, "_headers"), "utf8")).match(
  /^\/\*\n(?: {2}.+\n)*? {2}Content-Security-Policy: (.+)$/m,
)?.[1];
if (!policy) throw Error("The static output has no Content-Security-Policy.");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};
const server = createServer(async (request, response) => {
  try {
    if (!["GET", "HEAD"].includes(request.method ?? "")) {
      response.writeHead(405);
      response.end();
      return;
    }
    let path = resolve(
      root,
      "." +
        decodeURIComponent(
          new URL(request.url ?? "/", "http://localhost").pathname,
        ),
    );
    if (path !== root && !path.startsWith(root + sep)) throw Error();
    try {
      if ((await stat(path)).isDirectory()) path = resolve(path, "index.html");
    } catch {
      path = resolve(root, "404.html");
      response.statusCode = 404;
    }
    const actual = await realpath(path);
    if (actual !== root && !actual.startsWith(root + sep)) throw Error();
    const data = await readFile(actual);
    response.setHeader(
      "Content-Type",
      types[extname(path)] ?? "application/octet-stream",
    );
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Security-Policy", policy);
    response.setHeader("X-Robots-Tag", "noindex, nofollow");
    response.end(request.method === "HEAD" ? undefined : data);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
});
server.listen(3110, "127.0.0.1", () =>
  console.log("Static preview: http://127.0.0.1:3110"),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close());
