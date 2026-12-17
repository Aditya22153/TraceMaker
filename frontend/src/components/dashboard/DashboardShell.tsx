"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Fingerprint,
  LayoutDashboard,
  Moon,
  ScanSearch,
  SendHorizontal,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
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
  { href: "/dashboard/settings", label: "Settings", sub: "Privacy & account", icon: Settings },
];

export default function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const [theme, setTheme] = useState<Theme>("dark");
  const [backend, setBackend] = useState<Backend>("checking");

  useEffect(() => {
    const saved = window.localStorage.getItem("tracemark-theme");
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("tracemark-theme", next);
  };

  const check = useCallback(async () => {
    try {
      await api.health();
      setBackend("online");
    } catch {
      setBackend("offline");
    }
  }, []);

  useEffect(() => {
    check();
    const id = setInterval(check, 12000);
    return () => clearInterval(id);
  }, [check]);

  const value = useMemo(() => ({ theme, backend, recheck: check }), [theme, backend, check]);
  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));

  return (
    <Ctx.Provider value={value}>
      <ToastProvider>
        <div data-theme={theme} className="min-h-screen bg-surface text-fg">
          {/* Sidebar (desktop) */}
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-panel lg:flex">
            <Link href="/" className="flex items-center gap-2.5 px-5 py-5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/15 text-accent ring-1 ring-accent/30">
                <Fingerprint className="h-5 w-5" />
              </span>
              <span className="text-lg font-semibold tracking-tight">TraceMark</span>
            </Link>
            <nav className="flex-1 space-y-1 px-3 py-2">
              {NAV.map(({ href, label, sub, icon: Icon }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                      active ? "bg-accent/12 text-fg ring-1 ring-accent/30" : "text-muted hover:bg-panel2 hover:text-fg"
                    }`}
                  >
                    <Icon className={`h-[18px] w-[18px] ${active ? "text-accent" : ""}`} />
                    <span className="leading-tight">
                      <span className="block text-sm font-medium">{label}</span>
                      <span className="block text-[11px] text-muted">{sub}</span>
                    </span>
                  </Link>
                );
              })}
            </nav>
            <div className="space-y-3 border-t border-line p-4">
              <div className="flex items-center justify-between rounded-lg bg-panel2 px-3 py-2">
                {isSignedIn ? (
                  <div className="flex items-center gap-3">
                    <UserButton />
                    <span className="text-xs text-muted">Account</span>
                  </div>
                ) : (
                  <SignInButton mode="modal">
                    <button className="w-full rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90">
                      Sign in
                    </button>
                  </SignInButton>
                )}
              </div>
              <div className="flex items-center justify-between rounded-lg bg-panel2 px-3 py-2 text-xs">
                <span className="flex items-center gap-2 text-muted">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      backend === "online" ? "bg-emerald-400" : backend === "offline" ? "bg-red-500" : "bg-amber-400"
                    }`}
                  />
                  API {backend === "online" ? "connected" : backend === "offline" ? "offline" : "checking…"}
                </span>
                <button onClick={toggleTheme} className="text-muted hover:text-fg" aria-label="Toggle theme">
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              </div>
              <Link href="/" className="flex items-center gap-2 px-1 text-xs text-muted hover:text-fg">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to website
              </Link>
            </div>
          </aside>

          {/* Top bar (mobile) */}
          <header className="sticky top-0 z-30 border-b border-line bg-panel/95 backdrop-blur lg:hidden">
            <div className="flex items-center justify-between px-4 py-3">
              <Link href="/" className="flex items-center gap-2 font-semibold">
                <Fingerprint className="h-5 w-5 text-accent" /> TraceMark
              </Link>
              <div className="flex items-center gap-3">
                <button onClick={toggleTheme} className="text-muted" aria-label="Toggle theme">
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                {isSignedIn ? (
                  <UserButton />
                ) : (
                  <SignInButton mode="modal">
                    <button className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-white">
                      Sign in
                    </button>
                  </SignInButton>
                )}
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
              {NAV.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                    isActive(href) ? "bg-accent/15 text-accent" : "text-muted"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Link>
              ))}
            </nav>
          </header>

          <main className="px-4 py-6 lg:ml-64 lg:px-10 lg:py-8">
            <div className="mx-auto max-w-6xl">
              {backend === "offline" && (
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <div>
                    <p className="font-medium text-red-500">Backend not reachable at {API_URL}</p>
                    <p className="mt-1 text-muted">
                      Start the API in a second terminal:{" "}
                      <code className="rounded bg-panel2 px-1.5 py-0.5 font-mono text-xs text-fg">
                        cd backend; uvicorn main:app --reload --port 8000
                      </code>
                    </p>
                  </div>
                </div>
              )}
              {children}
            </div>
          </main>
        </div>
      </ToastProvider>
    </Ctx.Provider>
  );
}
