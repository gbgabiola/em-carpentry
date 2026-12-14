import { z } from "zod";
import {
  contentSchemas,
  publicContent,
  publicImageSchema,
  type EntryKind,
} from "./contracts.ts";

function collection(kind: Exclude<EntryKind, "settings">) {
  const {
    status: _status,
    consent: _consent,
    publication_confirmed: _confirmed,
    photo_publication_confirmed: _photoConfirmed,
    ...shape
  } = contentSchemas[kind].shape as Record<string, z.ZodType>;
  if (kind === "projects")
    shape.images = z.array(publicImageSchema).max(40).default([]);
  return z.array(z.strictObject({ ...shape, id: z.uuid() })).max(2000);
}
const envelope = z.strictObject({
  schemaVersion: z.literal(1),
  revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  generatedAt: z.iso.datetime().nullable(),
  content: z.strictObject({
    projects: collection("projects"),
    services: collection("services"),
    faqs: collection("faqs"),
    testimonials: collection("testimonials"),
    settings: contentSchemas.settings.nullable(),
  }),
});
export function parsePublication(input: unknown) {
  const value = envelope.parse(input);
  const rows: {
    id: string;
    kind: EntryKind;
    content: Record<string, unknown>;
  }[] = [];
  const ids = new Set<string>();
  for (const kind of [
    "projects",
    "services",
    "faqs",
    "testimonials",
  ] as const) {
    const slugs = new Set<string>();
    for (const { id, ...content } of value.content[kind]) {
      if (ids.has(id)) throw new Error("Duplicate publication identity.");
      ids.add(id);
      if ("slug" in content && typeof content.slug === "string") {
        if (slugs.has(content.slug))
          throw new Error("Duplicate publication slug.");
        slugs.add(content.slug);
      }
      rows.push({
        id,
        kind,
        content: {
          ...content,
          status: "published",
          ...(kind === "projects" ? { photo_publication_confirmed: true } : {}),
          ...(kind === "testimonials" ? { consent: true } : {}),
          ...(["services", "faqs"].includes(kind)
            ? { publication_confirmed: true }
            : {}),
        },
      });
    }
  }
  if (value.content.settings)
    rows.push({
      id: "settings",
      kind: "settings",
      content: value.content.settings,
    });
  if (rows.length > 2000) throw new Error("Publication is too large.");
  if (
    (value.revision === 0) !== (value.generatedAt === null) ||
    (value.revision === 0 && rows.length)
  )
    throw new Error("Invalid publication metadata.");
  return { ...value, content: publicContent(rows) };
}
