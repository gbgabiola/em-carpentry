import "server-only";
import { getPublication } from "@/features/content/publication";
export async function getServices() {
  return { services: (await getPublication()).services };
}
export async function getFaqs() {
  return { faqs: (await getPublication()).faqs };
}
