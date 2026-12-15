import "@/components/admin/admin.css";
import type { ReactNode } from "react";
import { OwnerGate } from "@/features/owner/Access";
export const metadata = {
  title: "Owner dashboard",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: ReactNode }) {
  return <OwnerGate>{children}</OwnerGate>;
}
