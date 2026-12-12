import {
  fetchPublication,
  usesPublication,
} from "../src/server/content-api/publication-file.ts";
try {
  try {
    process.loadEnvFile(".env.local");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (usesPublication()) {
    const revision = await fetchPublication();
    console.log(`Prepared publication revision ${revision}.`);
  }
} catch {
  console.error(
    "Publication preparation failed. Check the private API build configuration and published content; the build has stopped.",
  );
  process.exitCode = 1;
}
