import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { httpsEndpoint } from "../src/features/owner/api.ts";
import {
  manifestSchema,
  readSmallJson,
} from "../src/server/content-api/deployment.ts";
try {
  const api = httpsEndpoint(process.env.CMS_API_URL ?? "", true);
  const key = process.env.CMS_DEPLOYMENT_SECRET ?? "";
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Missing deployment key.");
  const manifest = manifestSchema.parse(
    JSON.parse(await readFile(resolve("out/publication.json"), "utf8")),
  );
  if (!manifest.revision)
    throw Error("Prepare a publication before confirming a deployment.");
  const response = await fetch(`${api}/ops/deployment`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Deployment-Key": key },
    body: JSON.stringify({ revision: manifest.revision }),
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error("Deployment is not confirmed.");
  const result = await readSmallJson(response);
  if (result.revision !== manifest.revision || !result.confirmedAt)
    throw Error("Unexpected deployment confirmation.");
  console.log(`Confirmed website publication ${manifest.revision}.`);
} catch {
  console.error(
    "Website deployment was not confirmed. Check the deployed publication and private deployment configuration.",
  );
  process.exitCode = 1;
}
