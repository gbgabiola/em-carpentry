import {
  lockPhotoState,
  validatePhotoReferences,
  PhotoError,
} from "./photo-repository.ts";
import {
  staticPhotoPath,
  staticPhotoPattern,
} from "../../lib/images/publication.ts";
import {
  and,
  desc,
  eq,
  sql,
  isNull,
  gt,
  lte,
  or,
  inArray,
  notInArray,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  entries,
  publications,
  siteDeployment,
  photos,
  type ContentEntry,
} from "./schema.ts";
import {
  publicContent,
  contentSchemas,
  type EntryKind,
  type PublicContent,
} from "./contracts.ts";

export class PublicationUnavailableError extends Error {
  constructor() {
    super("Prepare a new publication before building.");
  }
}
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
  snapshot(revision?: number): Promise<PublicSnapshot>;
  deployment(): Promise<{ revision: number; confirmedAt: string | null }>;
  confirmDeployment(revision: number): Promise<boolean>;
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
  async function eligibleTestimonials(
    database: typeof db,
    content: PublicContent,
  ) {
    const ids = content.testimonials.map((value) => String(value.id));
    if (ids.length) {
      const rows = await database
        .select({ id: entries.id })
        .from(entries)
        .where(
          and(
            eq(entries.kind, "testimonials"),
            inArray(entries.id, ids),
            retained,
            sql`${entries.content}->>'status' = 'published'`,
            sql`${entries.content}->>'consent' = 'true'`,
          ),
        );
      if (rows.length !== new Set(ids).size) return false;
    }
    if (content.projects.length) {
      const rows = await database
        .select()
        .from(entries)
        .where(
          and(
            eq(entries.kind, "projects"),
            inArray(
              entries.id,
              content.projects.map((value) => String(value.id)),
            ),
          ),
        );
      for (const visible of content.projects) {
        const row = rows.find((row) => row.id === visible.id);
        if (!row) return false;
        const current = contentSchemas.projects.parse(row.content);
        if (current.status !== "published") return false;
        const images = visible.images as { id: string; src: string }[];
        if (
          images.some(
            (image) =>
              !current.images.some((existing) => existing.id === image.id),
          )
        )
          return false;
        if (
          images.some((image) => staticPhotoPattern.test(image.src)) &&
          !current.photo_publication_confirmed
        )
          return false;
      }
    }
    return true;
  }
  async function resolvePrivatePhotos(
    database: typeof db,
    rows: ContentEntry[],
  ) {
    const resolved = [];
    for (const row of rows) {
      if (row.kind !== "projects" || row.content.status !== "published") {
        resolved.push(row);
        continue;
      }
      const project = contentSchemas.projects.parse(row.content);
      await validatePhotoReferences(database, project);
      const images = [];
      for (const image of project.images) {
        if (!("private" in image)) {
          images.push(image);
          continue;
        }
        const [photo] = await database
          .select()
          .from(photos)
          .where(and(eq(photos.id, image.id), eq(photos.deleting, false)))
          .limit(1);
        if (!photo)
          throw new PhotoError(422, "A project photo is unavailable.");
        const { private: _private, ...visible } = image;
        images.push({
          ...visible,
          src: staticPhotoPath(photo.id, photo.sha256),
        });
      }
      resolved.push({ ...row, content: { ...project, images } });
    }
    return resolved;
  }
  return {
    async purgeExpired() {
      await db.transaction(async (tx) => {
        const [state] = await tx
          .select()
          .from(siteDeployment)
          .where(eq(siteDeployment.id, 1))
          .for("update");
        const [active] = state?.revision
          ? await tx
              .select()
              .from(publications)
              .where(eq(publications.revision, state.revision))
          : [];
        const ids =
          active?.content.testimonials.map((row) => String(row.id)) ?? [];
        await tx
          .delete(entries)
          .where(
            and(
              lte(entries.expiresAt, sql`now()`),
              ids.length ? notInArray(entries.id, ids) : undefined,
            ),
          );
        await tx
          .delete(publications)
          .where(
            and(
              lte(publications.createdAt, sql`now()-interval '30 days'`),
              state?.revision
                ? sql`${publications.revision} <> ${state.revision}`
                : undefined,
            ),
          );
      });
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
      return db.transaction(async (tx) => {
        if (kind === "projects") {
          await lockPhotoState(tx);
          await validatePhotoReferences(tx, content);
        }
        const [row] = await tx
          .insert(entries)
          .values({
            kind,
            content,
            expiresAt:
              kind === "testimonials" ? sql`now()+interval '30 days'` : null,
          })
          .returning();
        return row;
      });
    },
    async get(kind, id) {
      const [row] = await db
        .select()
        .from(entries)
        .where(and(eq(entries.kind, kind), eq(entries.id, id), retained))
        .limit(1);
      return row ?? null;
    },
    async update(kind, id, revision, content) {
      return db.transaction(async (tx) => {
        if (kind === "projects") {
          await lockPhotoState(tx);
          await validatePhotoReferences(tx, content);
        }
        const [row] = await tx
          .update(entries)
          .set({
            content,
            revision: sql`${entries.revision}+1`,
            updatedAt: sql`now()`,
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
      });
    },
    async snapshot(revision) {
      const [state] = await db
        .select()
        .from(siteDeployment)
        .where(eq(siteDeployment.id, 1));
      const [row] = await db
        .select()
        .from(publications)
        .where(
          and(
            revision === undefined
              ? undefined
              : eq(publications.revision, revision),
            or(
              gt(publications.createdAt, sql`now()-interval '30 days'`),
              state?.revision
                ? eq(publications.revision, state.revision)
                : undefined,
            ),
          ),
        )
        .orderBy(desc(publications.revision))
        .limit(1);
      if (
        row &&
        row.revision !== state?.revision &&
        !(await eligibleTestimonials(db, row.content))
      )
        throw new PublicationUnavailableError();
      return snapshot(row);
    },
    async deployment() {
      const [state] = await db
        .select()
        .from(siteDeployment)
        .where(eq(siteDeployment.id, 1));
      return {
        revision: state?.revision ?? 0,
        confirmedAt: state?.confirmedAt?.toISOString() ?? null,
      };
    },
    async confirmDeployment(revision) {
      return db.transaction(async (tx) => {
        const [state] = await tx
          .select()
          .from(siteDeployment)
          .where(eq(siteDeployment.id, 1))
          .for("update");
        if (!state || (state.revision ?? 0) > revision) return false;
        const [row] = await tx
          .select()
          .from(publications)
          .where(
            and(
              eq(publications.revision, revision),
              or(
                gt(publications.createdAt, sql`now()-interval '30 days'`),
                eq(publications.revision, state.revision ?? 0),
              ),
            ),
          )
          .limit(1);
        if (!row) return false;
        if (state.revision === revision) return true;
        if (!(await eligibleTestimonials(tx, row.content))) return false;
        const ids = row.content.testimonials.map((value) => String(value.id));
        if (ids.length)
          await tx
            .update(entries)
            .set({ expiresAt: null })
            .where(
              and(eq(entries.kind, "testimonials"), inArray(entries.id, ids)),
            );
        await tx
          .update(entries)
          .set({ expiresAt: sql`now()+interval '30 days'` })
          .where(
            and(
              eq(entries.kind, "testimonials"),
              isNull(entries.expiresAt),
              ids.length ? notInArray(entries.id, ids) : undefined,
            ),
          );
        await tx
          .update(siteDeployment)
          .set({ revision, confirmedAt: sql`now()` })
          .where(eq(siteDeployment.id, 1));
        return true;
      });
    },
    async publish() {
      return db.transaction(async (tx) => {
        await lockPhotoState(tx);
        const rows = await tx
          .select()
          .from(entries)
          .where(retained)
          .orderBy(entries.id)
          .limit(2001);
        if (rows.length > 2000)
          throw new Error("Content export limit reached.");
        const content = publicContent(await resolvePrivatePhotos(tx, rows));
        const [row] = await tx
          .insert(publications)
          .values({ content })
          .returning();
        return snapshot(row);
      });
    },
  };
}
