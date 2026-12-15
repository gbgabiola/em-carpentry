import { PortfolioBrowser } from "@/components/projects/PortfolioBrowser";
import { getPublication } from "@/features/content/publication";
import { createPageMetadata } from "@/lib/seo/metadata";
import { PageIntro } from "@/components/sections/PageIntro";
import { ContactCta } from "@/components/sections/ContactCta";
export const metadata = createPageMetadata(
  "/projects",
  "Projects",
  "Browse published carpentry and home maintenance projects from EM Carpentry & Home Maintenance in Geelong and nearby areas.",
);
export default async function ProjectsPage() {
  const publication = await getPublication();
  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="The portfolio"
        title="See the details."
        description="Completed work, the spaces behind it and the details that make a difference."
      />
      <PortfolioBrowser projects={publication.projects} />
      <ContactCta />
    </div>
  );
}
