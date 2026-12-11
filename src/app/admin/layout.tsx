import "@/components/admin/admin.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdmin } from "@/lib/auth/admin";
import { signOut } from "@/app/login/actions";

export const metadata: Metadata = {
  title: "Owner dashboard",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdmin();
  return (
    <AdminShell
      signOutControl={
        <form action={signOut}>
          <button type="submit" className="text-link">
            Sign out
          </button>
        </form>
      }
    >
      {children}
    </AdminShell>
  );
}
