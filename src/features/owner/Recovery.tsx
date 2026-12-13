"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ownerServices } from "./auth";
export function OwnerRecovery() {
  const [token, setToken] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const url = new URL(window.location.href);
    const values = url.searchParams.getAll("token");
    const value = values[0];
    setInvalid(
      url.searchParams.has("error") ||
        values.length > 1 ||
        Boolean(value && !/^[A-Za-z0-9_-]{16,512}$/.test(value)),
    );
    setToken(value ?? null);
    window.history.replaceState(null, "", url.pathname);
    setReady(true);
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setMessage("");
    if (token) {
      const password = String(data.get("password"));
      if (
        password.length < 12 ||
        password.length > 128 ||
        password !== String(data.get("confirm"))
      ) {
        setMessage("Use matching passwords between 12 and 128 characters.");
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
        if (result.error) throw Error();
        setToken(null);
        form.reset();
        setDone(true);
        setMessage("Password saved. Return to sign in with your new password.");
      } else {
        const result = await auth.requestPasswordReset({
          email: String(data.get("email")),
          redirectTo: new URL("/login/recovery/", window.location.origin).href,
        });
        if (result.error) throw Error();
        form.reset();
        setMessage(
          "If this account is eligible, a recovery email will arrive shortly. Check your spam folder too.",
        );
      }
    } catch {
      setMessage(
        token
          ? "This recovery link could not be used. Request a fresh link and try again."
          : "Recovery is temporarily unavailable. Wait a moment and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main-content" tabIndex={-1} className="site-width page-stack">
      <div className="page-intro">
        <p className="eyebrow">Owner access</p>
        <h1>{token ? "Set your password." : "Recover access."}</h1>
        <p>
          Use your existing owner account. This does not create a new account.
        </p>
      </div>
      {!ready ? (
        <p role="status">Loading recovery…</p>
      ) : invalid ? (
        <p role="alert">
          This recovery link is invalid or expired.{" "}
          <a href="/login/recovery/">Request a fresh link</a>.
        </p>
      ) : (
        !done && (
          <form className="action-form" onSubmit={submit}>
            {token ? (
              <>
                <label>
                  New password
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                  />
                </label>
                <label>
                  Confirm password
                  <input
                    name="confirm"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                  />
                </label>
              </>
            ) : (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={320}
                  autoComplete="email"
                />
              </label>
            )}
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
            >
              {busy
                ? "Please wait…"
                : token
                  ? "Save password"
                  : "Send recovery email"}
            </button>
          </form>
        )
      )}
      {message && <p role="status">{message}</p>}
      <a href="/login/">Return to sign in</a>
    </main>
  );
}
