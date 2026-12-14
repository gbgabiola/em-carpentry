"use client";

import { useEffect, useState } from "react";

type Choice = "light" | "dark" | "system";
const storageKey = "em-theme";
const darkQuery = "(prefers-color-scheme: dark)";
// Kept in memory so the toggle still works when browser storage is blocked.
let memoryChoice: Choice = "system";

function readChoice(): Choice {
  try {
    const value = localStorage.getItem(storageKey);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return memoryChoice;
  }
}

function applyTheme() {
  const choice = readChoice();
  const dark =
    choice === "system" ? matchMedia(darkQuery).matches : choice === "dark";
  const root = document.documentElement;
  const theme = dark ? "dark" : "light";
  if (root.dataset.theme !== theme) {
    // Switch colours instantly; hover transitions would otherwise fade the whole page.
    const pause = document.createElement("style");
    pause.textContent =
      "*,*::after,*:not(.theme-toggle)::before{transition:none!important}";
    document.head.appendChild(pause);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    void getComputedStyle(document.body).backgroundColor;
    requestAnimationFrame(() => requestAnimationFrame(() => pause.remove()));
  }
  root.style.colorScheme = theme;
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const media = matchMedia(darkQuery);
    // Restore after hydration too: a streamed document can replace early attributes.
    applyTheme();
    const sync = () => {
      if (!root.dataset.theme) applyTheme();
      setDark(root.dataset.theme === "dark");
    };
    sync();
    setHydrated(true);
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) applyTheme();
    };
    media.addEventListener("change", applyTheme);
    window.addEventListener("storage", onStorage);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", applyTheme);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggle() {
    const next: Choice =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    memoryChoice = next;
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* The in-memory choice keeps the theme usable when storage is blocked. */
    }
    applyTheme();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label="Dark mode"
      disabled={!hydrated}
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
        strokeWidth="1.75"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      </svg>
      <svg
        className="theme-moon"
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      >
        <path d="M20.5 15A8.5 8.5 0 0 1 9 3.5 8.5 8.5 0 1 0 20.5 15Z" />
      </svg>
    </button>
  );
}
