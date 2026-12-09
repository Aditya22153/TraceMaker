import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "TraceMark — Invisible forensic fingerprints for PDFs",
  description:
    "Stop PDF piracy. TraceMark embeds an invisible fingerprint in every buyer's copy and names the leaker from a single leaked page.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="bg-[#07080c] text-slate-100 antialiased">{children}</body>
      </html>
    </ClerkProvider>
  );
}
