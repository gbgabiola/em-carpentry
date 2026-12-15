import "server-only";
import { getPublication } from "@/features/content/publication";
export async function getReviews() {
  return { reviews: (await getPublication()).reviews };
}
