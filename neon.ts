import { defineConfig } from "@neon/config/v1";
export default defineConfig({
  auth: true,
  functions: {
    cms: {
      name: "EM Carpentry content API",
      source: "src/server/content-api/index.ts",
      env: {
        CMS_BUILD_SECRET: {
          value: process.env.CMS_BUILD_SECRET,
          required: true,
        },
        CMS_DATABASE_URL: {
          value: process.env.CMS_DATABASE_URL,
          required: true,
        },
        CMS_OWNER_ID: { value: process.env.CMS_OWNER_ID, required: true },
        CMS_ALLOWED_ORIGIN: {
          value: process.env.CMS_ALLOWED_ORIGIN,
          required: true,
        },
      },
    },
  },
});
