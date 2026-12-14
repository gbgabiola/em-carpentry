CREATE TABLE "cms"."site_deployment" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"revision" integer,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "one_site_deployment" CHECK ("cms"."site_deployment"."id" = 1),
	CONSTRAINT "deployment_confirmation" CHECK (("cms"."site_deployment"."revision" is null) = ("cms"."site_deployment"."confirmed_at" is null))
);
--> statement-breakpoint
ALTER TABLE "cms"."site_deployment" ADD CONSTRAINT "site_deployment_revision_publications_revision_fk" FOREIGN KEY ("revision") REFERENCES "cms"."publications"("revision") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "cms"."site_deployment" ("id") VALUES (1);
--> statement-breakpoint
UPDATE "cms"."entries" SET "expires_at" = "created_at" + interval '30 days'
WHERE "kind" = 'testimonials' AND "expires_at" IS NULL;
