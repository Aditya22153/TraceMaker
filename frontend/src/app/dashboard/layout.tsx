import type { Metadata } from "next";
import type { ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import DashboardShell from "../../components/dashboard/DashboardShell";
import AuthTokenBridge from "../../components/dashboard/AuthTokenBridge";

export const metadata: Metadata = {
  title: "Dashboard · TraceMark",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await auth.protect();
  return (
    <AuthTokenBridge>
      <DashboardShell>{children}</DashboardShell>
    </AuthTokenBridge>
  );
}
