CREATE SCHEMA "cms";
--> statement-breakpoint
CREATE TABLE "cms"."entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"content" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entry_kind" CHECK ("cms"."entries"."kind" in ('projects','services','faqs','testimonials','settings')),
	CONSTRAINT "entry_object" CHECK (jsonb_typeof("cms"."entries"."content") = 'object'),
	CONSTRAINT "entry_revision" CHECK ("cms"."entries"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "cms"."publications" (
	"revision" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "cms"."publications_revision_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "entry_kind_updated" ON "cms"."entries" USING btree ("kind","updated_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "one_settings_entry" ON "cms"."entries" USING btree ("kind") WHERE "cms"."entries"."kind" = 'settings';--> statement-breakpoint
CREATE UNIQUE INDEX "entry_slug" ON "cms"."entries" USING btree ("kind",("content"->>'slug')) WHERE "cms"."entries"."kind" in ('projects','services');