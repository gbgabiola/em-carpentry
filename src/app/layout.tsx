import { getSeoConfig } from "@/lib/seo/config";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { siteConfig } from "@/config/site";
import "./globals.css";

const seo = getSeoConfig();

export const metadata: Metadata = {
  metadataBase: seo.origin ? new URL(seo.origin) : undefined,
  title: {
    default: siteConfig.name,
    template: "%s | EM Carpentry & Home Maintenance",
  },
  description: siteConfig.description,
  robots: { index: seo.indexingEnabled, follow: seo.indexingEnabled },
  // Search Console ownership. A tag rather than an HTML file, because Pages
  // redirects .html URLs and Search Console does not follow redirects for files.
  verification: { google: "8BzCu1m1C1iFw9vXDEj_wVDnw_YOmcn7II27slsQewA" },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#201b17" },
  ],
};

// Fixed script with no untrusted input. Follow the system theme unless the
// visitor chose light or dark, and apply it before the first paint.
const themeScript = `(()=>{let t='system';try{t=localStorage.getItem('em-theme')||'system'}catch{}const d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches),r=document.documentElement;r.dataset.theme=d?'dark':'light';r.style.colorScheme=d?'dark':'light'})()`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={siteConfig.locale} suppressHydrationWarning>
      <body>
        <Script id="theme-init" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
