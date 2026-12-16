import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export const dynamic = "force-static";

// Names and icons for home-screen shortcuts and browser surfaces.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: "EM Carpentry",
    description: siteConfig.description,
    lang: siteConfig.locale,
    start_url: "/",
    scope: "/",
    display: "browser",
    background_color: "#201b17",
    theme_color: "#201b17",
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/em-mark.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
