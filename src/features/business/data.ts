import "server-only";
import { cache } from "react";
import { siteConfig } from "@/config/site";
import { getPublication } from "@/features/content/publication";
import type { BusinessSettings } from "@/types/database";
export const getBusiness = cache(async () => {
  const fallback: Omit<BusinessSettings, "id"> = {
    about_text:
      "Neat workmanship, attention to detail and a willingness to go the extra mile guide the business.",
    service_area: siteConfig.serviceArea,
    phone: siteConfig.contact.phone,
    email: siteConfig.contact.email,
    facebook_url: siteConfig.contact.facebookHref,
  };
  const business = (await getPublication()).settings ?? fallback;
  return {
    ...business,
    contact: {
      phone: business.phone,
      phoneHref: `tel:${business.phone.replace(/[ ()-]/g, "")}`,
      email: business.email,
      emailHref: `mailto:${business.email}`,
      facebookHref: business.facebook_url,
    },
  };
});
