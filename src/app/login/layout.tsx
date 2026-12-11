import type { ReactNode } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="site-width header-top">
        <Link className="text-link" href="/">
          ← Back to website
        </Link>
        <ThemeToggle />
      </header>
      <main id="main-content" className="site-width page-main" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
