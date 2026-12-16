import { getBusiness } from "@/features/business/data";
import { siteConfig } from "@/config/site";
import { getSeoConfig } from "@/lib/seo/config";

const json = (value: unknown) =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

export async function BusinessStructuredData() {
  const business = await getBusiness();
  const { origin } = getSeoConfig();
  const logo = origin
    ? new URL("/images/brand/em-logo.webp", origin).href
    : undefined;
  const data = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: siteConfig.name,
    description: siteConfig.description,
    telephone: business.contact.phone,
    email: business.contact.email,
    sameAs: [business.contact.facebookHref],
    areaServed: { "@type": "Place", name: business.service_area },
    foundingDate: String(siteConfig.operatingSince),
    ...(origin ? { url: origin, image: logo, logo } : {}),
  };
  // Google reads the site name shown in results from WebSite data on the
  // home page; it needs the canonical origin.
  const website = origin && {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    alternateName: "EM Carpentry",
    url: `${origin}/`,
  };
  return (
    <>
      <script id="business-structured-data" type="application/ld+json">
        {json(data)}
      </script>
      {website ? (
        <script id="website-structured-data" type="application/ld+json">
          {json(website)}
        </script>
      ) : null}
    </>
  );
}
