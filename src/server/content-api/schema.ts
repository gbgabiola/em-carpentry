import { sql } from "drizzle-orm";
import {
  pgSchema,
  uuid,
  text,
  jsonb,
  integer,
  timestamp,
  check,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { EntryKind, PublicContent } from "./contracts.ts";

export const cms = pgSchema("cms");
export const entries = cms.table(
  "entries",
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: text().$type<EntryKind>().notNull(),
    content: jsonb().$type<Record<string, unknown>>().notNull(),
    revision: integer().notNull().default(1),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "entry_kind",
      sql`${table.kind} in ('projects','services','faqs','testimonials','settings')`,
    ),
    check("entry_object", sql`jsonb_typeof(${table.content}) = 'object'`),
    check("entry_revision", sql`${table.revision} > 0`),
    index("entry_kind_updated").on(table.kind, table.updatedAt, table.id),
    uniqueIndex("one_settings_entry")
      .on(table.kind)
      .where(sql`${table.kind} = 'settings'`),
    uniqueIndex("entry_slug")
      .on(table.kind, sql`(${table.content}->>'slug')`)
      .where(sql`${table.kind} in ('projects','services')`),
  ],
);
export const publications = cms.table("publications", {
  revision: integer().primaryKey().generatedAlwaysAsIdentity(),
  content: jsonb().$type<PublicContent>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
export type ContentEntry = typeof entries.$inferSelect;
