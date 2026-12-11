import { createServer } from "node:http";
import { Readable } from "node:stream";
import handler from "../src/server/content-api/index.ts";

const server = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method ?? "GET";
    const headers = new Headers();
    for (let index = 0; index < incoming.rawHeaders.length; index += 2)
      headers.append(
        incoming.rawHeaders[index],
        incoming.rawHeaders[index + 1],
      );
    const request = new Request(
      new URL(incoming.url ?? "/", "http://127.0.0.1:3121"),
      {
        method,
        headers,
        ...(["GET", "HEAD"].includes(method)
          ? {}
          : { body: Readable.toWeb(incoming), duplex: "half" }),
      },
    );
    const response = await handler.fetch(request);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body)
      for await (const chunk of response.body) outgoing.write(chunk);
    outgoing.end();
  } catch {
    if (!outgoing.headersSent)
      outgoing.writeHead(503, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
    outgoing.end(
      JSON.stringify({ error: "Content is temporarily unavailable." }),
    );
  }
});
server.listen(3121, "127.0.0.1", () =>
  console.log("Content API: http://127.0.0.1:3121"),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close(() => process.exit(0)));
