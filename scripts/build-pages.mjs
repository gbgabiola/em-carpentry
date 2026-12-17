import { copyPublicationPhotos } from "./publication-photos.mjs";
import { contentSecurityPolicy } from "./content-security-policy.mjs";
import { publicationManifest } from "../src/server/content-api/deployment.ts";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
  rm,
  rename,
  symlink,
  readdir,
  stat,
} from "node:fs/promises";
import { spawn } from "node:child_process";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parsePublication } from "../src/server/content-api/publication.ts";
import {
  readPublication,
  fetchPublication,
  publicationPath,
} from "../src/server/content-api/publication-file.ts";
import { httpsEndpoint } from "../src/features/owner/api.ts";
const root = fileURLToPath(new URL("../", import.meta.url));
async function command(args, cwd, env) {
  await new Promise((ok, fail) => {
    const child = spawn(process.execPath, args, { cwd, env, stdio: "inherit" });
    child.once("error", fail);
    child.once("exit", (code) =>
      code === 0 ? ok() : fail(new Error("Static build failed.")),
    );
  });
}
let stage;
let phase = "configuration";
try {
  try {
    process.loadEnvFile(join(root, ".env.local"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const args = process.argv.slice(2);
  if (
    args.length > 2 ||
    (args.length && (args.length !== 2 || args[0] !== "--publication"))
  )
    throw Error("Use --publication with a validated offline snapshot path.");
  const authOrigin = new URL(
    httpsEndpoint(process.env.NEXT_PUBLIC_NEON_AUTH_URL || ""),
  ).origin;
  const apiOrigin = httpsEndpoint(
    process.env.NEXT_PUBLIC_CMS_API_URL || "",
    true,
  );
  if (
    !args.length &&
    httpsEndpoint(process.env.CMS_API_URL || "", true) !== apiOrigin
  )
    throw Error("Build and browser API origins must match.");
  let snapshot;
  if (args.length) snapshot = await readPublication(resolve(root, args[1]));
  else {
    await fetchPublication(process.env, fetch, join(root, publicationPath));
    snapshot = await readPublication(join(root, publicationPath));
  }
  parsePublication(snapshot);
  await mkdir(join(root, ".verification"), { recursive: true });
  stage = await mkdtemp(join(root, ".verification/pages-build-"));
  for (const path of [
    "src",
    "public",
    "tsconfig.json",
    "package.json",
    "postcss.config.mjs",
  ])
    await cp(join(root, path), join(stage, path), { recursive: true });
  await copyPublicationPhotos(snapshot, join(stage, "public"));
  await symlink(join(root, "node_modules"), join(stage, "node_modules"), "dir");
  await mkdir(join(stage, ".verification"));
  await writeFile(join(stage, publicationPath), JSON.stringify(snapshot), {
    mode: 0o600,
  });
  await writeFile(
    join(stage, "next.config.ts"),
    `import type {NextConfig} from "next"; const config:NextConfig={output:"export",trailingSlash:true,poweredByHeader:false,images:{unoptimized:true},turbopack:{root:${JSON.stringify(root)}}}; export default config;`,
  );
  const project = join(stage, "src/app/(public)/projects/[slug]/page.tsx");
  // A static export cannot include a dynamic route that has no pages.
  if (!snapshot.content.projects.length)
    await rm(dirname(project), { recursive: true, force: true });
  const env = {
    ...process.env,
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  for (const name of Object.keys(env))
    if (/SECRET|PASSWORD|DATABASE_URL|TOKEN|^CLOUDINARY_/.test(name))
      delete env[name];
  phase = "Next.js export";
  await command(
    [join(root, "node_modules/next/dist/bin/next"), "build"],
    stage,
    env,
  );
  phase = "artifact checks";
  const output = join(stage, "out");
  for (const path of [
    "index.html",
    "404.html",
    "login/index.html",
    "admin/index.html",
  ])
    await stat(join(output, path));
  async function verify(directory) {
    for (const file of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, file.name);
      if (file.isDirectory()) {
        if (
          directory === output &&
          ["api", "media", "functions"].includes(file.name)
        )
          throw Error("Unexpected runtime output.");
        await verify(path);
      } else if (directory === output && file.name === "_worker.js") {
        throw Error("Unexpected runtime worker.");
      } else if (/\.(html|js|json|txt)$/.test(file.name)) {
        const content = await readFile(path, "utf8");
        for (const [name, value] of Object.entries(process.env)) {
          if (
            /SECRET|PASSWORD|DATABASE_URL/.test(name) &&
            value &&
            value.length >= 20 &&
            content.includes(value)
          )
            throw Error("Private configuration in static output.");
        }
      }
    }
  }
  await verify(output);
  await writeFile(
    join(output, "publication.json"),
    JSON.stringify(publicationManifest(snapshot)),
  );
  await writeFile(
    join(output, "_headers"),
    `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Content-Security-Policy: ${contentSecurityPolicy(authOrigin, apiOrigin)}
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
${process.env.SITE_INDEXING_ENABLED === "true" ? "" : "  X-Robots-Tag: noindex, nofollow\n"}
/publication.json
  Cache-Control: no-store
/admin/*
  Cache-Control: no-store
  X-Robots-Tag: noindex, nofollow
/login/*
  Referrer-Policy: no-referrer
  Cache-Control: no-store
  X-Robots-Tag: noindex, nofollow
`,
  );
  // Both deletion targets are fixed children of the checked repository root.
  const target = resolve(root, "out");
  if (dirname(target) !== resolve(root))
    throw Error("Invalid output directory.");
  await rm(target, { recursive: true, force: true });
  await rename(output, target);
  console.log(
    "Static Pages artifact prepared in out/; no deployment was performed.",
  );
} catch {
  console.error(
    `Static Pages preparation failed during ${phase}. Check the publication and build configuration. No deployment was performed.`,
  );
  process.exitCode = 1;
} finally {
  if (stage) {
    const allowed = resolve(root, ".verification");
    if (
      dirname(stage) === allowed &&
      stage.startsWith(join(allowed, "pages-build-"))
    )
      await rm(stage, { recursive: true, force: true });
  }
}
