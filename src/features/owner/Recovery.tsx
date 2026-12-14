"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ownerServices } from "./auth";
import {
  AuthFrame,
  AuthMessage,
  AuthSpinner,
  PasswordField,
  type AuthNotice,
} from "./AuthFrame";

type Step = "loading" | "request" | "sent" | "reset" | "done" | "invalid";

const sentMessage =
  "If this account is eligible, a recovery email will arrive shortly. Check your spam folder too.";

// Client errors (4xx) mean the token was refused; network and server errors may be retried.
function rejectedLink(error: unknown) {
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number(error.status)
      : 0;
  return status >= 400 && status < 500 && status !== 429;
}

export function OwnerRecovery() {
  const [token, setToken] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("loading");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<AuthNotice>(null);
  const [mismatch, setMismatch] = useState(false);
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const url = new URL(window.location.href);
    const values = url.searchParams.getAll("token");
    const value = values[0];
    const invalid =
      url.searchParams.has("error") ||
      values.length > 1 ||
      Boolean(value && !/^[A-Za-z0-9_-]{16,512}$/.test(value));
    setToken(invalid ? null : (value ?? null));
    // Remove the token from the address bar and history before any request is made.
    window.history.replaceState(null, "", url.pathname);
    setStep(invalid ? "invalid" : value ? "reset" : "request");
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setNotice(null);
    setMismatch(false);
    if (token) {
      const password = String(data.get("password"));
      if (password.length < 12 || password.length > 128) {
        setNotice({
          tone: "error",
          text: "Use a password between 12 and 128 characters.",
        });
        return;
      }
      if (password !== String(data.get("confirm"))) {
        setMismatch(true);
        setNotice({
          tone: "error",
          text: "The passwords do not match. Enter the same password in both fields.",
        });
        return;
      }
    }
    setBusy(true);
    try {
      const { auth } = ownerServices();
      if (token) {
        const result = await auth.resetPassword({
          token,
          newPassword: String(data.get("password")),
        });
        if (result.error) throw result.error;
        setToken(null);
        form.reset();
        setStep("done");
      } else {
        const result = await auth.requestPasswordReset({
          email: String(data.get("email")),
          redirectTo: new URL("/login/recovery/", window.location.origin).href,
        });
        if (result.error) throw Error();
        form.reset();
        setStep("sent");
      }
    } catch (error) {
      if (token && rejectedLink(error)) {
        // The provider refused the link itself; retrying cannot succeed.
        setToken(null);
        setStep("invalid");
        return;
      }
      setNotice({
        tone: "error",
        text: token
          ? "Your password could not be saved right now. Check your connection and try again."
          : "Recovery is temporarily unavailable. Wait a moment and try again.",
      });
    } finally {
      setBusy(false);
    }
  }
  const backToSignIn = <a href="/login/">Back to sign in</a>;
  if (step === "loading")
    return (
      <AuthFrame eyebrow="Password recovery" title="Preparing secure form">
        <p className="auth-loading" role="status">
          <AuthSpinner />
          Loading recovery…
        </p>
      </AuthFrame>
    );
  if (step === "invalid")
    return (
      <AuthFrame
        eyebrow="Password recovery"
        title="This link can’t be used"
        step={step}
        links={backToSignIn}
      >
        <p className="auth-message auth-message-error" role="alert">
          This recovery link is invalid or expired. Links work once and only for
          a limited time. Request a fresh link to continue.
        </p>
        <a className="auth-submit" href="/login/recovery/">
          Request a new link
        </a>
      </AuthFrame>
    );
  if (step === "sent")
    return (
      <AuthFrame
        eyebrow="Password recovery"
        title="Check your email"
        step={step}
        links={backToSignIn}
      >
        <p className="auth-message auth-message-success" role="status">
          {sentMessage}
        </p>
        <p className="auth-hint">
          The link opens this page so you can choose a new password. Nothing
          arrived after a few minutes? Request another link.
        </p>
        <button
          type="button"
          className="auth-secondary"
          onClick={() => setStep("request")}
        >
          Send another link
        </button>
      </AuthFrame>
    );
  if (step === "done")
    return (
      <AuthFrame
        eyebrow="Password recovery"
        title="Password updated"
        step={step}
      >
        <p className="auth-message auth-message-success" role="status">
          Password saved. Sign in with your new password.
        </p>
        <a className="auth-submit" href="/login/">
          Sign in
        </a>
      </AuthFrame>
    );
  return (
    <AuthFrame
      eyebrow="Password recovery"
      title={step === "reset" ? "Choose a new password" : "Reset your password"}
      step={step}
      description={
        step === "reset"
          ? "Choose a long, unique password for your owner account. This link can only be used once."
          : "Enter the email for your owner account. If it is eligible, we’ll email a link to choose a new password. The same steps set up a password for the first time."
      }
      links={backToSignIn}
    >
      <form className="auth-form" onSubmit={submit} aria-busy={busy}>
        {step === "reset" ? (
          <>
            <PasswordField
              id="recovery-password"
              name="password"
              label="New password"
              revealLabel="new password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              hint="Use 12 to 128 characters. A short phrase of unrelated words works well."
            />
            <PasswordField
              id="recovery-confirm"
              name="confirm"
              label="Confirm password"
              revealLabel="confirmation"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              invalid={mismatch}
              errorId="recovery-message"
            />
          </>
        ) : (
          <div className="auth-field">
            <label htmlFor="recovery-email">Email</label>
            <input
              id="recovery-email"
              name="email"
              type="email"
              required
              maxLength={320}
              autoComplete="email"
              autoCapitalize="off"
              spellCheck={false}
              inputMode="email"
              aria-describedby={notice ? "recovery-message" : undefined}
            />
          </div>
        )}
        <AuthMessage notice={notice} id="recovery-message" />
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy && <AuthSpinner />}
          {busy
            ? "Please wait…"
            : step === "reset"
              ? "Save password"
              : "Send recovery email"}
        </button>
      </form>
    </AuthFrame>
  );
}
