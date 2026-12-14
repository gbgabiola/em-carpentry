import { staticPhotoPattern } from "../../lib/images/publication.ts";
import { z } from "zod";
import {
  projectSchema,
  serviceSchema,
  faqSchema,
  businessSchema,
  facebookUrl,
} from "../../lib/validation/schemas.ts";

export const entryKinds = [
  "projects",
  "services",
  "faqs",
  "testimonials",
  "settings",
] as const;
export const entryKindSchema = z.enum(entryKinds);
export type EntryKind = z.infer<typeof entryKindSchema>;
const text = (max: number) => z.string().trim().min(1).max(max);
const imageFields = {
  id: z.uuid(),
  alt: text(250),
  width: z.number().int().min(1).max(1600),
  height: z.number().int().min(1).max(1600),
  role: z.enum(["gallery", "before", "after"]),
};
export const publicImageSchema = z
  .strictObject({
    ...imageFields,
    src: z.string().refine((value) => {
      if (staticPhotoPattern.test(value)) return true;
      try {
        const url = new URL(value);
        return (
          url.protocol === "https:" &&
          url.hostname === "res.cloudinary.com" &&
          !url.username &&
          !url.password &&
          !url.port &&
          !url.search &&
          !url.hash &&
          /^\/[a-z0-9_-]+\/image\/upload\//i.test(url.pathname)
        );
      } catch {
        return false;
      }
    }, "Use an approved project photo URL."),
  })
  .refine((value) => {
    const match = value.src.match(staticPhotoPattern);
    return !match || match[1] === value.id;
  }, "The project photo identity does not match its file.");
export const privateImageSchema = z.strictObject({
  ...imageFields,
  private: z.literal(true),
});
const portfolioSchema = projectSchema
  .extend({
    completion_date: z
      .union([z.literal(""), z.null(), z.iso.date()])
      .transform((value) => value || null),
    images: z
      .array(z.union([publicImageSchema, privateImageSchema]))
      .max(40)
      .default([]),
    photo_publication_confirmed: z.boolean().default(false),
  })
  .strict()
  .refine((value) => value.status !== "published" || value.images.length > 0, {
    path: ["images"],
    message: "Add an approved public photo before publishing.",
  })
  .refine(
    (value) =>
      new Set(value.images.map((image) => image.id)).size ===
      value.images.length,
    { path: ["images"], message: "Use each photo only once in a project." },
  )
  .refine(
    (value) =>
      value.status !== "published" ||
      !value.images.some(
        (image) =>
          "private" in image ||
          ("src" in image && staticPhotoPattern.test(image.src)),
      ) ||
      value.photo_publication_confirmed,
    {
      path: ["photo_publication_confirmed"],
      message: "Confirm permission before publishing uploaded photos.",
    },
  );
const testimonialSchema = z
  .strictObject({
    display_name: text(100),
    body: text(3000),
    source: z.enum(["facebook", "direct"]),
    source_url: z.union([facebookUrl.max(2048), z.null()]),
    rating: z.number().int().min(1).max(5).nullable(),
    consent: z.boolean(),
    status: z.enum(["draft", "published", "archived"]),
  })
  .superRefine((value, context) => {
    if (value.status === "published" && !value.consent)
      context.addIssue({
        code: "custom",
        path: ["consent"],
        message: "Publication permission is required.",
      });
    if (
      value.source === "facebook" &&
      (!value.source_url || value.rating !== null)
    )
      context.addIssue({
        code: "custom",
        path: ["source_url"],
        message:
          "Keep Facebook attribution without converting recommendations into ratings.",
      });
    if (value.source === "direct" && value.source_url !== null)
      context.addIssue({
        code: "custom",
        path: ["source_url"],
        message: "Private feedback does not have a public source link.",
      });
  });
export const contentSchemas = {
  projects: portfolioSchema,
  services: serviceSchema.strict(),
  faqs: faqSchema.strict(),
  testimonials: testimonialSchema,
  settings: businessSchema.strict(),
};
export function parseContent(
  kind: EntryKind,
  input: unknown,
): Record<string, unknown> {
  const schema = contentSchemas[kind];
  return schema.parse(input);
}
export interface PublicContent {
  projects: Record<string, unknown>[];
  services: Record<string, unknown>[];
  faqs: Record<string, unknown>[];
  testimonials: Record<string, unknown>[];
  settings: Record<string, unknown> | null;
}
export function publicContent(
  entries: { id: string; kind: EntryKind; content: Record<string, unknown> }[],
): PublicContent {
  const result: PublicContent = {
    projects: [],
    services: [],
    faqs: [],
    testimonials: [],
    settings: null,
  };
  for (const entry of entries) {
    const value = parseContent(entry.kind, entry.content);
    if (entry.kind === "settings") {
      result.settings = value;
      continue;
    }
    if (value.status !== "published") continue;
    if (entry.kind === "projects")
      z.array(publicImageSchema).parse(value.images);
    const {
      status: _status,
      consent: _consent,
      publication_confirmed: _confirmed,
      photo_publication_confirmed: _photoConfirmed,
      ...visible
    } = value;
    result[entry.kind].push({ id: entry.id, ...visible });
  }
  for (const collection of [result.services, result.faqs])
    collection.sort(
      (a, b) => Number(a.display_order) - Number(b.display_order),
    );
  return result;
}
