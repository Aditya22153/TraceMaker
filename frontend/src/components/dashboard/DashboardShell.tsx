"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Fingerprint,
  LayoutDashboard,
  Moon,
  ScanSearch,
  SendHorizontal,
  Sun,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { API_URL, api } from "../../lib/api";
import { ToastProvider } from "../ui/Toast";

type Theme = "dark" | "light";
type Backend = "checking" | "online" | "offline";

interface DashCtx {
  theme: Theme;
  backend: Backend;
  recheck: () => void;
}

const Ctx = createContext<DashCtx>({ theme: "dark", backend: "checking", recheck: () => {} });
export const useDashboard = () => useContext(Ctx);

const NAV = [
  { href: "/dashboard", label: "Overview", sub: "Master PDFs", icon: LayoutDashboard },
  { href: "/dashboard/issue", label: "Issue & Integrations", sub: "Razorpay · manual", icon: SendHorizontal },
  { href: "/dashboard/scanner", label: "Leak Scanner", sub: "Trace a leaked PDF", icon: ScanSearch },
  { href: "/dashboard/ledger", label: "Buyer Ledger", sub: "Copies & revocation", icon: Users },
];

function AuthControl() {
  return (
    <>
      <SignedOut>
        <SignInButton mode="modal">
          <button className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90">
            Sign in
          </button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <UserButton />
      </SignedIn>
    </>
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<Theme>("dark");
  const [backend, setBackend] = useState<Backend>("checking");

  useEffect(() => {
    const saved = window.localStorage.getItem("tracemark-theme");
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" :
