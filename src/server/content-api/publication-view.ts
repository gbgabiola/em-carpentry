import { contentSchemas } from "./contracts.ts";
import type { parsePublication } from "./publication.ts";
import type {
  Project,
  ProjectImage,
  Review,
  Service,
  Faq,
} from "../../types/database.ts";
export function publicationView(snapshot: ReturnType<typeof parsePublication>) {
  const date = snapshot.generatedAt ?? "1970-01-01T00:00:00.000Z";
  const projects: (Project & { images: ProjectImage[] })[] =
    snapshot.content.projects.map(({ id: entryId, ...value }) => {
      const { images, ...project } = contentSchemas.projects.parse({
        ...value,
        status: "published",
      });
      const id = String(entryId);
      return {
        ...project,
        id,
        created_at: date,
        updated_at: date,
        images: images.map((image, display_order) => ({
          ...image,
          project_id: id,
          path: image.src,
          display_order,
          created_at: date,
        })),
      };
    });
  const services: Service[] = snapshot.content.services.map(
    ({ id, ...value }) => ({
      ...contentSchemas.services.parse({
        ...value,
        status: "published",
        publication_confirmed: true,
      }),
      id: String(id),
      created_at: date,
    }),
  );
  const faqs: Faq[] = snapshot.content.faqs.map(({ id, ...value }) => ({
    ...contentSchemas.faqs.parse({
      ...value,
      status: "published",
      publication_confirmed: true,
    }),
    id: String(id),
    created_at: date,
  }));
  const reviews: Review[] = snapshot.content.testimonials.map(
    ({ id, ...value }) => {
      const review = contentSchemas.testimonials.parse({
        ...value,
        status: "published",
        consent: true,
      });
      return {
        ...review,
        id: String(id),
        source: review.source === "direct" ? "website" : "facebook",
        status: "approved",
        created_at: date,
        retention_started_at: null,
        retention_expires_at: null,
      };
    },
  );
  const settings = snapshot.content.settings
    ? contentSchemas.settings.parse(snapshot.content.settings)
    : null;
  return { projects, services, faqs, reviews, settings };
}
