const projectId = "ad43a195-98f1-46ab-88f1-2cc653bedca9";
const serviceId = "fd73edaa-6125-47f4-aa01-dfca7f678c1a";
const imageId = "eefac53d-f953-4a94-ad18-8a48dff1bc35";
const testimonialId = "b73b28c9-986a-4dd1-9d55-030151a033f1";
export function publication() {
  return {
    schemaVersion: 1,
    revision: 8,
    generatedAt: "2026-12-12T01:00:00.000Z",
    content: {
      projects: [
        {
          id: projectId,
          title: "Belmont timber gate restoration",
          slug: "belmont-timber-gate-restoration",
          summary:
            "Restore the side gate and adjust its latch for reliable access.",
          description:
            "Replaced damaged gate boards, adjusted the hinges and refitted the latch to align with the existing fence post.",
          category: "Gates and fencing",
          location: "Belmont, Geelong",
          completion_date: "2026-11-28",
          featured: true,
          comparison_enabled: false,
          images: [
            {
              id: imageId,
              src: "https://res.cloudinary.com/em-carpentry/image/upload/v1/portfolio/belmont-gate.webp",
              alt: "Restored timber side gate with aligned latch",
              width: 1200,
              height: 900,
              role: "gallery",
            },
          ],
        },
      ],
      services: [
        {
          id: serviceId,
          name: "Timber gate repairs",
          slug: "timber-gate-repairs",
          description:
            "Repair timber boards, hinges and latches after inspecting the existing gate.",
          display_order: 1,
        },
      ],
      faqs: [],
      testimonials: [
        {
          id: testimonialId,
          display_name: "Grace Wilson",
          body: "The gate now opens smoothly and the replacement boards match the fence neatly.",
          source: "facebook",
          source_url: "https://www.facebook.com/reviews/123456",
          rating: null,
        },
      ],
      settings: {
        about_text:
          "Practical carpentry repairs with tidy finishes and attention to detail.",
        service_area: "Geelong and nearby suburbs",
        phone: "+61412345678",
        email: "owner@example.test",
        facebook_url: "https://www.facebook.com/emcarpentryexample",
      },
    },
  };
}
