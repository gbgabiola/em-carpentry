CREATE TABLE "cms"."photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"version" bigint NOT NULL,
	"sha256" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"deleting" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photo_size" CHECK ("cms"."photos"."bytes">0 and "cms"."photos"."bytes"<=4194304 and "cms"."photos"."width">0 and "cms"."photos"."width"<=1600 and "cms"."photos"."height">0 and "cms"."photos"."height"<=1600),
	CONSTRAINT "photo_digest" CHECK ("cms"."photos"."sha256" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "photo_version" CHECK ("cms"."photos"."version">0)
);

--> statement-breakpoint
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cms_api') THEN
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON cms.photos FROM cms_api;
  GRANT SELECT, INSERT, UPDATE, DELETE ON cms.photos TO cms_api;
 END IF;
END $$;
