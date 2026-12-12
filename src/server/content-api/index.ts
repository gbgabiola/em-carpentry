import { cloudinarySettings, privatePhotoStorage } from "./cloudinary.ts";
import { photoRepository } from "./photo-repository.ts";
import { photoService } from "./photos.ts";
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
const db = drizzle(pool);
const repository = contentRepository(db);
const mediaConfig = cloudinarySettings(process.env);
const library = mediaConfig
  ? photoService(photoRepository(db), privatePhotoStorage(mediaConfig))
  : undefined;
export default {
  fetch: createContentApi(
    config,
    repository,
    createTokenVerifier(config),
    fetch,
    library,
  ),
};
