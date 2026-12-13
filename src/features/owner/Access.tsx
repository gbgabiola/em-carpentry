"use client";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ownerServices } from "./auth";
import { OwnerApiError } from "./api";
import { AdminShell } from "@/components/admin/AdminShell";
export function OwnerGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState("Checking owner access…");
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
  if (!allowed)
    return (
      <main id="main-content" tabIndex={-1} className="site-width page-stack">
        <h1>Owner access</h1>
        <p role="status">{state}</p>
        <a href="/login">Return to sign in</a>
      </main>
    );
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
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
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
      setMessage(
        error instanceof OwnerApiError && error.status === 403
          ? "This account does not have owner access."
          : "Could not sign in. Check your account details and connection.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main-content" tabIndex={-1} className="site-width page-stack">
      <div className="page-intro">
        <p className="eyebrow">Owner access</p>
        <h1>Sign in.</h1>
        <p>
          Use your privately provisioned owner account. Public registration is
          not available.
        </p>
      </div>
      <form className="action-form" onSubmit={submit}>
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={320}
            autoComplete="username"
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            maxLength={256}
            autoComplete="current-password"
          />
        </label>
        {message && <p role="alert">{message}</p>}
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p>
        <a href="/login/recovery/">
          Forgot password or setting up your password?
        </a>
      </p>
    </main>
  );
}
