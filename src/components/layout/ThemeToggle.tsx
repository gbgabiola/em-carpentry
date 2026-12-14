"use client";

import { useEffect, useState } from "react";

function setTheme(theme: "light" | "dark") {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  // Switch colours instantly; hover transitions would otherwise fade the whole page.
  const pause = document.createElement("style");
  pause.textContent =
    "*,*::after,*:not(.theme-toggle)::before{transition:none!important}";
  document.head.appendChild(pause);
  root.dataset.theme = theme;
  void getComputedStyle(document.body).backgroundColor;
  requestAnimationFrame(() => requestAnimationFrame(() => pause.remove()));
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    // Restore after hydration too: a streamed document can replace early attributes.
    try {
      setTheme(localStorage.getItem("em-theme") === "dark" ? "dark" : "light");
    } catch {
      if (!document.documentElement.dataset.theme)
        document.documentElement.dataset.theme = "light";
    }
    const sync = () =>
      setDark(document.documentElement.dataset.theme === "dark");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === "em-theme" || event.key === null) {
        setTheme(event.newValue === "dark" ? "dark" : "light");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggle() {
    const next =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    setTheme(next);
    setDark(next === "dark");
    try {
      localStorage.setItem("em-theme", next);
    } catch {
      /* Theme remains usable when storage is blocked. */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="theme-toggle"
    >
      <svg
        className="theme-sun"
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg
        className="theme-moon"
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.5 13.3A8.5 8.5 0 0 1 10.7 3.5a8.5 8.5 0 1 0 9.8 9.8Z" />
      </svg>
    </button>
  );
}
