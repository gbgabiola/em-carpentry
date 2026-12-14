import { defineConfig } from "@neon/config/v1";
export default defineConfig({
  auth: true,
  triggers: {
    "cms-retention": {
      type: "schedule",
      function: "cms",
      cron: "17 * * * *",
      functionPath: "/internal/retention",
      enabled: process.env.CMS_RETENTION_TRIGGER_ENABLED === "true",
    },
  },
  functions: {
    cms: {
      name: "EM Carpentry content API",
      source: "src/server/content-api/index.ts",
      externalPackages: ["sharp"],
      env: {
        CLOUDINARY_CLOUD_NAME: {
          value: process.env.CLOUDINARY_CLOUD_NAME,
          required: false,
          onUndefined: "skip",
        },
        CLOUDINARY_API_KEY: {
          value: process.env.CLOUDINARY_API_KEY,
          required: false,
          onUndefined: "skip",
        },
        CLOUDINARY_API_SECRET: {
          value: process.env.CLOUDINARY_API_SECRET,
          required: false,
          onUndefined: "skip",
        },
        CMS_DEPLOYMENT_SECRET: {
          value: process.env.CMS_DEPLOYMENT_SECRET,
          required: true,
        },
        CMS_RETENTION_TRIGGER_ENABLED: {
          required: true,
          value:
            process.env.CMS_RETENTION_TRIGGER_ENABLED === "true"
              ? "true"
              : "false",
        },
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
