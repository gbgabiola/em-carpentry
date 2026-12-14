import { getPublishedProjectUrls } from "@/features/projects/data";
import type { MetadataRoute } from "next";
import { publicRoutes } from "@/config/public-routes";
import { getSeoConfig, pageUrl } from "@/lib/seo/config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { origin, indexingEnabled } = getSeoConfig();
  if (!origin || !indexingEnabled) return [];
  const projects = await getPublishedProjectUrls();
  const staticOutput = process.env.SITE_OUTPUT === "static";
  return [
    ...publicRoutes.map((path) => ({
      url: pageUrl(path, origin, staticOutput),
    })),
    ...projects.map((project) => ({
      url: pageUrl(`/projects/${project.slug}`, origin, staticOutput),
      lastModified: project.updated_at,
    })),
  ];
}
