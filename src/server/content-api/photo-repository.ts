import {
  staticPhotoPattern,
  staticPhotoPath,
} from "../../lib/images/publication.ts";
import { and, eq, count, inArray } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  photos,
  entries,
  publications,
  siteDeployment,
  type StoredPhoto,
} from "./schema.ts";
import { contentSchemas } from "./contracts.ts";
export class PhotoError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function lockPhotoState(db: PgDatabase<PgQueryResultHKT>) {
  await db
    .select()
    .from(siteDeployment)
    .where(eq(siteDeployment.id, 1))
    .for("update");
}
export async function photoUsage(db: PgDatabase<PgQueryResultHKT>) {
  const used = new Set<string>();
  const rows = await db
    .select({ content: entries.content })
    .from(entries)
    .where(eq(entries.kind, "projects"));
  for (const row of rows) {
    const project = contentSchemas.projects.parse(row.content);
    for (const image of project.images) used.add(image.id);
  }
  const [state] = await db
    .select()
    .from(siteDeployment)
    .where(eq(siteDeployment.id, 1));
  if (state?.revision) {
    const [active] = await db
      .select()
      .from(publications)
      .where(eq(publications.revision, state.revision));
    if (active)
      for (const project of active.content.projects) {
        if (!Array.isArray(project.images))
          throw new PhotoError(503, "Photo references are unavailable.");
        for (const image of project.images) used.add(String(image.id));
      }
  }
  return used;
}
export async function validatePhotoReferences(
  db: PgDatabase<PgQueryResultHKT>,
  content: Record<string, unknown>,
) {
  const project = contentSchemas.projects.parse(content);
  const images = project.images.filter(
    (image) =>
      "private" in image ||
      ("src" in image && staticPhotoPattern.test(image.src)),
  );
  if (!images.length) return;
  const rows = await db
    .select()
    .from(photos)
    .where(
      and(
        inArray(
          photos.id,
          images.map((image) => image.id),
        ),
        eq(photos.deleting, false),
      ),
    );
  for (const image of images) {
    const row = rows.find((row) => row.id === image.id);
    if (
      !row ||
      row.width !== image.width ||
      row.height !== image.height ||
      ("src" in image && image.src !== staticPhotoPath(row.id, row.sha256))
    )
      throw new PhotoError(422, "Reload the project photo before saving.");
  }
}
export function photoRepository(db: PgDatabase<PgQueryResultHKT>) {
  return {
    async get(id: string) {
      const [row] = await db
        .select()
        .from(photos)
        .where(eq(photos.id, id))
        .limit(1);
      return row ?? null;
    },
    async create(value: Omit<StoredPhoto, "createdAt" | "deleting">) {
      return db.transaction(async (tx) => {
        await lockPhotoState(tx);
        const [total] = await tx.select({ total: count() }).from(photos);
        if (total.total >= 2000)
          throw new PhotoError(
            409,
            "The photo library is full. Delete unused photos first.",
          );
        const [row] = await tx.insert(photos).values(value).returning();
        return row;
      });
    },
    async list(page: number) {
      const rows = await db
        .select()
        .from(photos)
        .orderBy(photos.createdAt, photos.id)
        .limit(21)
        .offset((page - 1) * 20);
      const used = await photoUsage(db);
      return {
        photos: rows
          .slice(0, 20)
          .map((row) => ({
            id: row.id,
            width: row.width,
            height: row.height,
            bytes: row.bytes,
            createdAt: row.createdAt.toISOString(),
            deleting: row.deleting,
            used: used.has(row.id),
          })),
        hasNext: rows.length > 20,
        page,
      };
    },
    async claimUnused(id: string) {
      return db.transaction(async (tx) => {
        await lockPhotoState(tx);
        const [row] = await tx
          .select()
          .from(photos)
          .where(eq(photos.id, id))
          .limit(1);
        if (!row) return null;
        if ((await photoUsage(tx)).has(id))
          throw new PhotoError(
            409,
            "This photo is still used by a project or the published website.",
          );
        await tx
          .update(photos)
          .set({ deleting: true })
          .where(eq(photos.id, id));
        return { ...row, deleting: true };
      });
    },
    async removeClaimed(id: string) {
      await db
        .delete(photos)
        .where(and(eq(photos.id, id), eq(photos.deleting, true)));
    },
  };
}
