import { defineConfig } from "drizzle-kit";
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/content-api/schema.ts",
  out: "./db/migrations",
});
