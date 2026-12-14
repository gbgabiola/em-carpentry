import type { Metadata } from "next";
import { getSupabaseConfig } from "@/lib/db/config";
import { ActionForm } from "@/components/forms/ActionForm";
import { AuthFrame, PasswordField } from "@/features/owner/AuthFrame";
import { signIn } from "./actions";
export const metadata: Metadata = {
  title: "Owner sign-in",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const enabled = !!getSupabaseConfig();
  return (
    <AuthFrame
      eyebrow="Owner sign-in"
      title="Welcome back"
      description="Sign in with your owner account to manage your website. Public registration is not available."
    >
      {notice === "denied" && (
        <p className="auth-message auth-message-error" role="alert">
          This account does not have owner access.
        </p>
      )}
      {enabled ? (
        <ActionForm action={signIn} label="Sign in">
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
            />
          </div>
          <PasswordField
            id="owner-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            maxLength={256}
          />
        </ActionForm>
      ) : (
        <p className="auth-message auth-message-error" role="status">
          Owner sign-in is not configured. Contact the developer before using
          this page.
        </p>
      )}
      <p className="auth-hint auth-footnote">
        Forgot your password? Contact the developer who manages the hosting
        account. No automated reset email is sent from this version of the
        website.
      </p>
    </AuthFrame>
  );
}
