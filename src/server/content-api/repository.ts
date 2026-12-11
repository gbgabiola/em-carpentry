import { and, desc, eq, sql, isNull, gt, lte, or } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { entries, publications, type ContentEntry } from "./schema.ts";
import {
  publicContent,
  type EntryKind,
  type PublicContent,
} from "./contracts.ts";

export interface PublicSnapshot {
  schemaVersion: 1;
  revision: number;
  generatedAt: string | null;
  content: PublicContent;
}
export interface ContentRepository {
  list(kind: EntryKind, page: number): Promise<ContentEntry[]>;
  create(
    kind: EntryKind,
    content: Record<string, unknown>,
  ): Promise<ContentEntry>;
  update(
    kind: EntryKind,
    id: string,
    revision: number,
    content: Record<string, unknown>,
  ): Promise<ContentEntry | null>;
  get(kind: EntryKind, id: string): Promise<ContentEntry | null>;
  purgeExpired(): Promise<void>;
  snapshot(): Promise<PublicSnapshot>;
  publish(): Promise<PublicSnapshot>;
}
function snapshot(row?: typeof publications.$inferSelect): PublicSnapshot {
  return {
    schemaVersion: 1,
    revision: row?.revision ?? 0,
    generatedAt: row?.createdAt.toISOString() ?? null,
    content: row?.content ?? {
      projects: [],
      services: [],
      faqs: [],
      testimonials: [],
      settings: null,
    },
  };
}
export function contentRepository(
  db: PgDatabase<PgQueryResultHKT>,
): ContentRepository {
  const retained = or(
    isNull(entries.expiresAt),
    gt(entries.expiresAt, sql`now()`),
  );
  return {
    async purgeExpired() {
      await db.delete(entries).where(lte(entries.expiresAt, sql`now()`));
    },
    async list(kind, page) {
      return db
        .select()
        .from(entries)
        .where(and(eq(entries.kind, kind), retained))
        .orderBy(desc(entries.updatedAt), desc(entries.id))
        .limit(21)
        .offset((page - 1) * 20);
    },
    async create(kind, content) {
      const [row] = await db
        .insert(entries)
        .values({
          kind,
          content,
          expiresAt:
            kind === "testimonials" && content.status !== "published"
              ? sql`now() + interval '30 days'`
              : null,
        })
        .returning();
      return row;
    },
    async get(kind, id) {
      const [row] = await db
        .select()
        .from(entries)
        .where(and(eq(entries.kind, kind), eq(entries.id, id)))
        .limit(1);
      return row ?? null;
    },
    async update(kind, id, revision, content) {
      const [row] = await db
        .update(entries)
        .set({
          content,
          revision: sql`${entries.revision}+1`,
          updatedAt: sql`now()`,
          expiresAt:
            kind === "testimonials"
              ? sql`case when ${content.status} = 'published' then null when ${entries.expiresAt} is not null then ${entries.expiresAt} else now() + interval '30 days' end`
              : null,
        })
        .where(
          and(
            eq(entries.kind, kind),
            eq(entries.id, id),
            eq(entries.revision, revision),
            retained,
          ),
        )
        .returning();
      return row ?? null;
    },
    async snapshot() {
      const [row] = await db
        .select()
        .from(publications)
        .orderBy(desc(publications.revision))
        .limit(1);
      return snapshot(row);
    },
    async publish() {
      return db.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(entries)
          .where(retained)
          .orderBy(entries.id)
          .limit(2001);
        if (rows.length > 2000)
          throw new Error("Content export limit reached.");
        const content = publicContent(rows);
        const [row] = await tx
          .insert(publications)
          .values({ content })
          .returning();
        return snapshot(row);
      });
    },
  };
}
