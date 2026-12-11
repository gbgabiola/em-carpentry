import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { attachDatabasePool } from "@neon/functions";
import { contentApiConfig } from "./config.ts";
import { createTokenVerifier } from "./auth.ts";
import { contentRepository } from "./repository.ts";
import { createContentApi } from "./handler.ts";

const config = contentApiConfig(process.env);
if (!process.env.CMS_DATABASE_URL)
  throw new Error("CMS_DATABASE_URL is required.");
const pool = new Pool({
  connectionString: process.env.CMS_DATABASE_URL,
  max: 3,
  connectionTimeoutMillis: 5000,
  statement_timeout: 8000,
});
attachDatabasePool(pool, {
  onUnexpectedError: () =>
    console.error("Content database connection unavailable."),
});
const repository = contentRepository(drizzle(pool));
export default {
  fetch: createContentApi(config, repository, createTokenVerifier(config)),
};
