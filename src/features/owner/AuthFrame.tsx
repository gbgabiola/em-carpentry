"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type AuthNotice = { tone: "error" | "success"; text: string } | null;

// Shared frame for owner sign-in, recovery and access checks.
export function AuthFrame({
  eyebrow,
  title,
  description,
  step,
  children,
  links,
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  // Changing step moves focus to the heading so screen readers announce the new state.
  step?: string;
  children?: ReactNode;
  links?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    // Only move focus between real steps, not on the first render or after loading.
    if (previous.current && step && previous.current !== step)
      heading.current?.focus();
    previous.current = step;
  }, [step]);
  return (
    <main id="main-content" tabIndex={-1} className="auth-page">
      <div className="auth-shell">
        <aside className="auth-brand-panel" aria-label="EM Carpentry">
          <a className="auth-brand" href="/">
            <Image
              src="/images/brand/em-logo.webp"
              alt=""
              width={56}
              height={56}
            />
            <span>
              EM Carpentry
              <small>&amp; Home Maintenance</small>
            </span>
          </a>
          <div className="auth-brand-copy">
            <p className="auth-brand-label">Owner workspace</p>
            <p>
              Update projects, photos, services, FAQs and testimonials for your
              website.
            </p>
          </div>
          <a className="auth-site-link" href="/">
            <span aria-hidden="true">←</span> Back to website
          </a>
        </aside>
        <section className="auth-panel" aria-labelledby="auth-title">
          <div className="auth-panel-inner">
            <p className="auth-eyebrow">{eyebrow}</p>
            <h1 id="auth-title" ref={heading} tabIndex={-1}>
              {title}
            </h1>
            {description && <p className="auth-description">{description}</p>}
            {children}
            {links && (
              <nav className="auth-links" aria-label="Sign-in help">
                {links}
              </nav>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export function AuthMessage({
  notice,
  id,
}: {
  notice: AuthNotice;
  id?: string;
}) {
  if (!notice) return null;
  return notice.tone === "error" ? (
    <p id={id} className="auth-message auth-message-error" role="alert">
      {notice.text}
    </p>
  ) : (
    <p id={id} className="auth-message auth-message-success" role="status">
      {notice.text}
    </p>
  );
}

export function AuthSpinner() {
  return <span className="auth-spinner" aria-hidden="true" />;
}

export function PasswordField({
  id,
  name,
  label,
  revealLabel = "password",
  autoComplete,
  minLength,
  maxLength,
  hint,
  invalid,
  errorId,
  className,
}: {
  id: string;
  name: string;
  label: string;
  // Spoken after Show/Hide; keep distinct when a form has several password fields.
  revealLabel?: string;
  autoComplete: string;
  minLength?: number;
  maxLength: number;
  hint?: string;
  invalid?: boolean;
  errorId?: string;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy =
    [hintId, invalid ? errorId : undefined].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div className={className ?? "auth-field"}>
      <label htmlFor={id}>{label}</label>
      <div className="password-input">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          maxLength={maxLength}
          autoComplete={autoComplete}
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="password-reveal"
          aria-controls={id}
          aria-label={`${visible ? "Hide" : "Show"} ${revealLabel}`}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="auth-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
