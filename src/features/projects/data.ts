import "server-only";
import { cache } from "react";
import { getPublication } from "@/features/content/publication";
import type { Project, ProjectImage } from "@/types/database";
export type PortfolioProject = Project & { images: ProjectImage[] };
export async function getFeaturedProjects() {
  return (await getPublication()).projects
    .filter((project) => project.featured)
    .slice(0, 3);
}
export const getProject = cache(
  async (slug: string): Promise<PortfolioProject | null> =>
    (await getPublication()).projects.find(
      (project) => project.slug === slug,
    ) ?? null,
);
export async function getPublishedProjectUrls() {
  return (await getPublication()).projects.map(({ slug, updated_at }) => ({
    slug,
    updated_at,
  }));
}
