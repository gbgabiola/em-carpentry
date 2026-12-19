import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { getSeoConfig } from "./config";

export function createPageMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  const { origin, indexingEnabled } = getSeoConfig();
  const url = origin ? new URL(path, origin).href : undefined;
  // A wide JPEG rather than the square WebP logo: link previews expect about
  // 1.91:1, and some apps show WebP poorly or not at all.
  const image = origin
    ? new URL("/images/brand/em-preview.jpg", origin).href
    : undefined;
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    robots: { index: indexingEnabled, follow: indexingEnabled },
    ...(url && image
      ? {
          alternates: { canonical: url },
          openGraph: {
            type: "website",
            url,
            title,
            description,
            siteName: siteConfig.name,
            locale: "en_AU",
            images: [
              {
                url: image,
                width: 1200,
                height: 630,
                type: "image/jpeg",
                alt: siteConfig.name,
              },
            ],
          },
          twitter: {
            card: "summary_large_image",
            title,
            description,
            images: [image],
          },
        }
      : {}),
  };
}
