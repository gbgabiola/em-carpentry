"use client";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ownerServices } from "./auth";
import { OwnerApiError } from "./api";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  AuthFrame,
  AuthMessage,
  AuthSpinner,
  PasswordField,
  type AuthNotice,
} from "./AuthFrame";
const checkingMessage = "Checking owner access…";
export function OwnerGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState(checkingMessage);
  const [allowed, setAllowed] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const { auth, api } = ownerServices();
        const result = await auth.getSession();
        if (result.error || !result.data?.user) {
          if (active) router.replace("/login");
          return;
        }
        await api.deployment();
        if (active) setAllowed(true);
      } catch (error) {
        if (active) {
          setAllowed(false);
          setState(
            error instanceof OwnerApiError && error.status === 403
              ? "This account does not have owner access."
              : "Owner access is unavailable. Return to sign in and try again.",
          );
        }
      }
    }
    void check();
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void check();
      }
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  const [signOutError, setSignOutError] = useState("");
  async function signOut() {
    try {
      const { auth } = ownerServices();
      const result = await auth.signOut();
      if (result.error) throw Error();
      setAllowed(false);
      router.replace("/login");
    } catch {
      setSignOutError("Sign out failed. Try again.");
    }
  }
  if (!allowed) {
    const checking = state === checkingMessage;
    return (
      <AuthFrame
        eyebrow="Owner workspace"
        title={checking ? "Opening your workspace" : "Owner access unavailable"}
        step={checking ? "checking" : "blocked"}
        links={checking ? undefined : <a href="/login/">Return to sign in</a>}
      >
        <p
          className={
            checking ? "auth-loading" : "auth-message auth-message-error"
          }
          role="status"
        >
          {checking && <AuthSpinner />}
          {state}
        </p>
      </AuthFrame>
    );
  }
  return (
    <AdminShell
      signOutControl={
        <>
          <button type="button" className="text-link" onClick={signOut}>
            Sign out
          </button>
          {signOutError && <p role="alert">{signOutError}</p>}
        </>
      }
    >
      {children}
    </AdminShell>
  );
}
export function OwnerLogin() {
  const [notice, setNotice] = useState<AuthNotice>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setNotice(null);
    try {
      const { auth, api } = ownerServices();
      const result = await auth.signIn.email({
        email: String(data.get("email")),
        password: String(data.get("password")),
      });
      if (result.error) throw Error();
      await api.deployment();
      form.reset();
      router.replace("/admin");
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof OwnerApiError && error.status === 403
            ? "This account does not have owner access."
            : "Could not sign in. Check your email, password and connection, then try again.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthFrame
      eyebrow="Owner sign-in"
      title="Welcome back"
      description="Sign in with your owner account to manage your website. Public registration is not available."
      links={
        <a href="/login/recovery/">Forgot your password or setting it up?</a>
      }
    >
      <form className="auth-form" onSubmit={submit} aria-busy={busy}>
        <div className="auth-field">
          <label htmlFor="owner-email">Email</label>
          <input
            id="owner-email"
            name="email"
            type="email"
            required
            maxLength={320}
            autoComplete="username"
            autoCapitalize="off"
            spellCheck={false}
            inputMode="email"
            aria-describedby={notice ? "login-message" : undefined}
          />
        </div>
        <PasswordField
          id="owner-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          maxLength={256}
          invalid={Boolean(notice)}
          errorId="login-message"
        />
        <AuthMessage notice={notice} id="login-message" />
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy && <AuthSpinner />}
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </AuthFrame>
  );
}
