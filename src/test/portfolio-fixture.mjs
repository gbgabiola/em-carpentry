// Deliberately synthetic portfolio entries for the static site's browser checks.
// They are not business work; photos are generated locally by the tests.
export const syntheticPhotoOrigin = "https://res.cloudinary.com";
export function syntheticProjects() {
  return Array.from({ length: 13 }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    const id = `10000000-0000-4000-8000-0000000000${number}`;
    const title = `Synthetic project ${number}`;
    // The last project deliberately has no complete comparison pair.
    const roles = index === 12 ? ["before"] : ["before", "after"];
    return {
      id,
      title,
      slug: `synthetic-project-${number}`,
      summary:
        "Synthetic portfolio entry for browser checks; not business work.",
      description:
        "An isolated browser fixture. No customer data or real project photographs.",
      category: index < 8 ? "Synthetic interior" : "Synthetic outdoor",
      location: "Synthetic location",
      completion_date: "2026-01-15",
      featured: false,
      comparison_enabled: true,
      images: roles.map((role, imageIndex) => ({
        id: `20000000-0000-4000-8000-${String(index * 2 + imageIndex + 1).padStart(12, "0")}`,
        src: `${syntheticPhotoOrigin}/em-carpentry/image/upload/v1/synthetic/${number}-${role}.webp`,
        alt: `Synthetic ${role} image for ${title}`,
        width: 800,
        height: 600,
        role,
      })),
    };
  });
}
