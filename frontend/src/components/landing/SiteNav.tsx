"use client";

import { SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { FingerprintIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";

const LINKS = [
  ["How it works", "#how"],
  ["Try to strip it", "#strip"],
  ["FAQ", "#faq"],
] as const;

const linkCls = "title-4 rounded-lg px-3 py-2 text-[#9b9b9b] transition-colors hover:text-white active:scale-[0.98]";

export default function SiteNav({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const auth = signedIn ? (
    <UserButton />
  ) : (
    <>
      <SignInButton mode="modal" forceRedirectUrl="/dashboard">
        <button className={linkCls}>Sign in</button>
      </SignInButton>
      <SignUpButton mode="modal" forceRedirectUrl="/dashboard">
        <button className="button-sm rounded-lg border border-[#313131] bg-[#1f1f1f] px-3 py-2 transition-[transform,background-color] hover:bg-[#272727] active:scale-[0.98]">
          Sign up
        </button>
      </SignUpButton>
    </>
  );

  return (
    <>
      <header className="fixed inset-x-0 top-3 z-50 flex justify-center px-3">
        <nav aria-label="Main" className="flex w-full items-center justify-between gap-6 rounded-2xl border border-[#313131] bg-[#181818]/80 p-2 backdrop-blur-md md:w-auto">
          <Link href="/" aria-current="page" className="title-3 flex items-center gap-2 px-2">
            <FingerprintIcon className="size-6 text-[#d4ff4f]" /> TraceMark
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {LINKS.map(([text, href]) => (
              <a key={href} href={href} className={linkCls}>{text}</a>
            ))}
          </div>
          <div className="hidden items-center gap-2 md:flex">{auth}</div>
          <button
            type="button"
            className="relative size-10 rounded-lg md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {[-1, 1].map((dir) => (
              <span
                key={dir}
                className="absolute left-2 top-1/2 h-0.5 w-6 bg-white transition-transform duration-500"
                style={{ transform: open ? `rotate(${dir * 45}deg)` : `translateY(${dir * 4}px)` }}
              />
            ))}
          </button>
        </nav>
      </header>

      <div
        id="mobile-menu"
        inert={!open}
        className={`fixed inset-0 z-40 flex flex-col gap-2 bg-[#131209]/95 px-6 pt-24 backdrop-blur-xl transition-opacity duration-500 md:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        {LINKS.map(([text, href], i) => (
          <a
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={`heading-5 py-3 transition-[opacity,transform] duration-500 motion-reduce:translate-y-0 ${open ? "opacity-100" : "translate-y-6 opacity-0"}`}
            style={{ transitionDelay: open ? `${i * 60}ms` : "0ms" }}
          >
            {text}
          </a>
        ))}
        <div className="mt-6 flex items-center gap-3">{auth}</div>
      </div>
    </>
  );
}
