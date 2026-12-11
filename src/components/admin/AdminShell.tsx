"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AdminNav } from "./AdminNav";
import { currentAdminSection } from "@/config/admin";

export function AdminShell({
  children,
  signOutControl,
}: {
  children: ReactNode;
  signOutControl: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const section = currentAdminSection(usePathname());

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    if (!element) return;
    const origin = trigger.current;
    const previous = document.body.style.overflow;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    element.showModal();
    document.body.style.overflow = "hidden";
    desktop.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      element.close();
      document.body.style.overflow = previous;
      if (!desktop.matches) origin?.focus();
    };
  }, [open]);

  function brand() {
    return (
      <Link className="cms-brand" href="/admin" onClick={() => setOpen(false)}>
        <Image src="/images/brand/em-logo.webp" alt="" width={48} height={48} />
        <span>
          <strong>EM Carpentry</strong>
          <small>Owner workspace</small>
        </span>
      </Link>
    );
  }
  function account() {
    return (
      <div className="cms-account">
        <p>Website administrator</p>
        <span>Private owner access</span>
        {signOutControl}
      </div>
    );
  }

  return (
    <div className="cms-shell">
      <aside className="cms-sidebar" aria-label="Workspace sidebar">
        {brand()}
        <AdminNav />
        {account()}
      </aside>
      <div className="cms-workspace">
        <header className="cms-toolbar">
          <div className="cms-toolbar-context">
            <button
              ref={trigger}
              className="cms-menu-button"
              type="button"
              aria-label="Open admin navigation"
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <p>
              <span className="cms-breadcrumb">
                Workspace <span aria-hidden="true">/</span>{" "}
              </span>
              <strong>{section.label}</strong>
            </p>
          </div>
          <div className="cms-toolbar-actions">
            <Link href="/">
              View site <span aria-hidden="true">↗</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="cms-main">
          {children}
        </main>
      </div>
      <dialog
        aria-modal="true"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
              "a[href], button:not(:disabled)",
            ),
          ].filter(
            (control) =>
              control.tabIndex >= 0 && control.getClientRects().length > 0,
          );
          const first = controls[0];
          const last = controls.at(-1);
          if (!first || !last) return;
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        ref={dialog}
        aria-label="Admin menu"
        className="cms-drawer"
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      >
        <div className="cms-drawer-content">
          <div className="cms-drawer-header">
            {brand()}
            <button
              type="button"
              aria-label="Close admin navigation"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <AdminNav onNavigate={() => setOpen(false)} />
          {account()}
        </div>
      </dialog>
    </div>
  );
}
