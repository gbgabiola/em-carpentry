"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  adminSections,
  currentAdminSection,
  type IconName,
} from "@/config/admin";

const paths: Record<IconName, string> = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  projects: "M3 5h18v15H3z M3 15l5-5 5 5 3-3 5 5 M16 8h.01",
  reviews: "M4 4h16v12H9l-5 4z M8 8h8 M8 12h5",
  content: "M4 3h12l4 4v14H4z M15 3v5h5 M8 12h8 M8 16h6",
  settings: "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
  account: "M12 3l8 4v5c0 5-8 9-8 9s-8-4-8-9V7z M9 12l2 2 4-4",
};

export function AdminIcon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const section = currentAdminSection(usePathname());
  return (
    <nav aria-label="Owner navigation" className="cms-navigation">
      <p className="cms-nav-label">Workspace</p>
      <ul>
        {adminSections.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={section.href === item.href ? "page" : undefined}
            >
              <AdminIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
