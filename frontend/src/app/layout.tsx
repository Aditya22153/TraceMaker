import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const title = "TraceMark | Trace leaked PDFs to the buyer";
const description =
  "TraceMark gives every buyer a PDF with an invisible layout fingerprint. Scan a leaked copy and see whose it was. Built for coaching institutes and digital publishers.";

export const metadata: Metadata = {
  metadataBase: new URL("https://tracemark-one.vercel.app"),
  title,
  description,
  openGraph: { title, description, url: "/", siteName: "TraceMark", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
        <body className="bg-[#131209] text-white antialiased">{children}</body>
      </html>
    </ClerkProvider>
  );
}
