export const adminSections = [
  { href: "/admin", label: "Dashboard", icon: "overview", description: "" },
  {
    href: "/admin/projects",
    label: "Projects & photos",
    icon: "projects",
    description:
      "Create portfolio entries, arrange photos and choose what to publish.",
  },
  {
    href: "/admin/reviews",
    label: "Testimonials",
    icon: "reviews",
    description:
      "Add genuine customer feedback with permission and Facebook attribution.",
  },
  {
    href: "/admin/content",
    label: "Services & FAQs",
    icon: "content",
    description:
      "Keep your offered services and answers to common questions current.",
  },
  {
    href: "/admin/settings",
    label: "Site settings",
    icon: "settings",
    description:
      "Update your business story, service area and contact details.",
  },
  {
    href: "/admin/account",
    label: "Account security",
    icon: "account",
    description: "Manage your password and protect access to your website.",
  },
] as const;

export type IconName = (typeof adminSections)[number]["icon"];
export function currentAdminSection(pathname: string) {
  return (
    adminSections.find(
      (section) =>
        section.href === pathname ||
        (section.href !== "/admin" && pathname.startsWith(`${section.href}/`)),
    ) ?? adminSections[0]
  );
}
