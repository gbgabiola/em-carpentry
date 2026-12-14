import type { ReactNode } from "react";

// The sign-in frame provides its own landmark, branding and link back to the website.
export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
