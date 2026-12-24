import {
  ArrowRight,
  BadgeCheck,
  Fingerprint,
  Gauge,
  Layers,
  MessageCircle,
  ScanSearch,
  ShieldCheck,
  ShieldX,
  Webhook,
} from "lucide-react";
import Link from "next/link";
import { SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { ScrollParticles, ScrollSection } from "../components/particles/ParticleViews";
import HeroXRay from "../components/landing/HeroXRay";
import ScannerSandbox from "../components/landing/ScannerSandbox";
import WordmarkHeading from "../components/WordmarkHeading";
import ArrowRevealButton from "../components/ArrowRevealButton";
import VaporizeScrollText from "../components/VaporizeScrollText";
import LineCursor from "../components/LineCursor";
import MouseEffects from "../components/MouseEffects";

const SECTIONS: ScrollSection[] = [
  { id: "hero", shape: "document", side: "right" },
  { id: "fingerprint", shape: "fingerprint", side: "left" },
  { id: "issue", shape: "distribution", side: "right" },
  { id: "scanner", shape: "scanner", side: "left" },
  { id: "sandbox", shape: "scanner", side: "left" },
  { id: "match", shape: "match", side: "right" },
  { id: "revoke", shape: "ledger", side: "left" },
  { id: "cta", shape: "shield", side: "center" },
];

const sectionCls = "relative z-10 flex min-h-[125vh] items-center px-6 sm:px-12 lg:px-20";

export default async function Landing() {
  const { userId } = await auth();

  return (
    <div data-theme="dark" className="relative min-h-screen overflow-x-clip bg-[#07080c] text-slate-100">
      <ScrollParticles sections={SECTIONS} />
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(124,131,255,0.14),transparent_60%)]" />
<div className="pointer-events-none fixed inset-0 z-10">
     <LineCursor
          colors={["#00FFFF"]}
          colorShift={1.5}
          opacity={5}
          thickness={2}
          trails={60}
          trailLength={30}
          label={false}
        />
  <LineCursor
          colors={["#00FFFF"]}
          colorShift={1.5}
          opacity={5}
          thickness={2}
          trails={60}
          trailLength={30}
          label={false}
        />
        <MouseEffects
          color="#00FFFF"
          interactionMode="sniper"
          duration={0.3}
          strokeWidth={2}
          effectSize={90}
          showLabel={false}
        />
   </div>
      {/* nav */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/5 bg-[#07080c]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-400/15 text-indigo-300 ring-1 ring-indigo-400/30">
              <Fingerprint className="h-4.5 w-4.5" />
            </span>
            <span className="font-semibold tracking-tight">TraceMark</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-slate-400 md:flex">
            <a href="#fingerprint" className="hover:text-white">How it works</a>
            <a href="#issue" className="hover:text-white">Automation</a>
            <a href="#scanner" className="hover:text-white">Leak scanner</a>
            <a href="#sandbox" className="hover:text-white">Sample check</a>
            <a href="#revoke" className="hover:text-white">Revocation</a>
          </nav>
          <div className="flex items-center gap-3">
            {userId ? (
              <>
            <ArrowRevealButton
            label="Open dashboard"
            link="/dashboard"
            newTab={false}
            padding="8px 20px 8px 8px"
            gap={14}
            rounded={100}
            colors={{ fill: "#6366f1", textColor: "#ffffff" }}
            border={{ borderWidth: 0 }}
            font={{ fontSize: 14, fontWeight: 600 }}
            icon={{
              side: "right",
              type: "icon",
              icon: "arrow",
              size: 16,
              padding: 10,
              rounded: 100,
              background: "#4f46e5",
              color: "#ffffff",
              restAngle: 0,
              hoverAngle: -45,
            }}
          />
                <UserButton />
              </>
            ) : (
              <>
                <SignInButton mode="modal" forceRedirectUrl="/dashboard">
                  <button className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:text-white">
                    Sign in
                  </button>
                </SignInButton>
                <SignUpButton mode="modal" forceRedirectUrl="/dashboard">
                  <button className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-200">
                    Sign up <ArrowRight className="h-4 w-4" />
                  </button>
                </SignUpButton>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 1 — hero */}
      <section id="hero" className={`${sectionCls} min-h-screen`}>
        <HeroXRay />
        <div className="max-w-xl pt-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-400/10 px-3 py-1 text-xs font-medium text-indigo-200">
         <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Invisible forensic fingerprinting for PDFs
       </span>

          <VaporizeScrollText spread={18}>
            <WordmarkHeading
              as="h1"
              className="mt-6 text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl"
              lines={["Every leaked PDF", "carries a name."]}
            />
          </VaporizeScrollText>

          <VaporizeScrollText>
            <p className="mt-6 text-lg leading-relaxed text-slate-400">
              Upload your master once. Every buyer gets a unique copy with a fingerprint woven into the page layout – invisible to the eye, impossible to crop out.
              When it shows up on Telegram, drop it in and see exactly who shared it.
            </p>
          </VaporizeScrollText>

          <div className="mt-8 flex flex-wrap gap-3">
            <ArrowRevealButton
            label="Launch dashboard"
            link="/dashboard"
            newTab={false}
            padding="8px 20px 8px 8px"
            gap={14}
            rounded={100}
            colors={{ fill: "#6366f1", textColor: "#ffffff" }}
            border={{ borderWidth: 0 }}
            font={{ fontSize: 14, fontWeight: 600 }}
            icon={{
              side: "right",
              type: "icon",
              icon: "arrow",
              size: 16,
              padding: 10,
              rounded: 100,
              background: "#4f46e5",
              color: "#ffffff",
              restAngle: 0,
              hoverAngle: -45,
            }}
          />
            <a href="#fingerprint" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-medium transition hover:bg-white/10">
              See how it works
            </a>
          </div>
          <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6">
            {[
              ["< 3 s", "to name a leaker"],
              ["0.35 pt", "invisible shift"],
              ["32 bit", "repeated per page"],
            ].map(([v, k]) => (
              <div key={k}>
                <dt className="text-2xl font-semibold tabular-nums">{v}</dt>
                <dd className="mt-1 text-sm font-medium text-slate-200">{k}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 2 — fingerprint */}
      <section id="fingerprint" className={sectionCls}>
        <div className="max-w-xl">
         <VaporizeScrollText>
            <Eyebrow>01 · The fingerprint</Eyebrow>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Hidden in the geometry, not on the page.</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-400">
              TraceMark nudges selected word gaps by ±0.35 pt – a fraction of a hair&apos;s width. A 24-bit buyer id plus an 8-bit CRC is repeated across every page, so even a single leaked page can be decoded.
            </p>
          </VaporizeScrollText>

          <VaporizeScrollText spread={12}>
            <ul className="mt-7 space-y-3">
              <Bullet icon={Layers}>Words are redrawn in the original font, size and colour – nothing looks different.</Bullet>
              <Bullet icon={ShieldCheck}>A tiny grey footer deters sharing, but never prints the buyer&apos;s name, so there is nothing to crop.</Bullet>
              <Bullet icon={Gauge}>Survives re-saves and “Print to PDF” re-exports because the decoder compares gap ratios, not raw coordinates.</Bullet>
            </ul>
          </VaporizeScrollText>

        </div>
      </section>

      {/* 3 — issue */}
      <section id="issue" className={`${sectionCls} justify-end`}>
        <div className="max-w-xl">
         <VaporizeScrollText>
            <Eyebrow>02 · Delivery</Eyebrow>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">One payment in. One unique copy out.</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-400">
              Connect Razorpay and TraceMark generates the buyer&apos;s personal PDF the moment a payment is captured – or issue copies by hand with a name, email and verified phone number.
            </p>
          </VaporizeScrollText>

          <VaporizeScrollText spread={12}>
            <ul className="mt-7 space-y-3">
              <Bullet icon={Webhook}>Signature-verified Razorpay webhook with idempotent retries.</Bullet>
              <Bullet icon={MessageCircle}>Download links sent over WhatsApp Cloud API or e-mail – drop in your keys and go.</Bullet>
            </ul>
          </VaporizeScrollText>

        </div>
      </section>

      {/* 4 — scanner */}
      <section id="scanner" className={sectionCls}>
        <div className="max-w-xl">
         <VaporizeScrollText>
            <Eyebrow>03 · Leak scanner</Eyebrow>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Drop the leak. Get the name.</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-400">
              Drag the file you found on Telegram or WhatsApp into the scanner. It aligns every line against your master, measures each shifted gap and majority-votes the hidden payload.
            </p>
          </VaporizeScrollText>

          <VaporizeScrollText spread={12}>
            <ul className="mt-7 space-y-3">
              <Bullet icon={ScanSearch}>Auto-matches against all your master documents.</Bullet>
              <Bullet icon={BadgeCheck}>CRC-validated result with a bit-by-bit confidence breakdown.</Bullet>
            </ul>
          </VaporizeScrollText>

        </div>
      </section>

      {/* 4b — sample check */}
      <section id="sandbox" className="relative z-10 flex min-h-screen items-center justify-end px-6 sm:px-12 lg:px-20">
        <div className="flex w-full max-w-2xl flex-col gap-5">
                    <VaporizeScrollText>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Try it. No account needed.</h2>
          </VaporizeScrollText>
          <ScannerSandbox />
        </div>
      </section>

      {/* 5 — match */}
      <section id="match" className={`${sectionCls} justify-end`}>
        <div className="max-w-xl">
         <VaporizeScrollText>
            <Eyebrow>04 · Forensic match</Eyebrow>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">A match you can act on.</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-400">
              Name, verified phone, email, payment id and the exact download timestamp – all in one card.
            </p>
          </VaporizeScrollText>
          <div className="mt-7 overflow-hidden rounded-2xl border border-red-500/30 bg-[#0d0f15]/90 shadow-[0_0_60px_-20px_rgba(239,68,68,0.5)] backdrop-blur">
            <div className="flex items-center justify-between border-b border-red-500/20 bg-red-500/10 px-4 py-2.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-red-400">Example · forensic match</span>
              <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">96.8% Match</span>
            </div>
            <div className="grid grid-cols-2 gap-3 p-4 text-sm">
              <div className="col-span-2 text-xl font-semibold">Asha Verma</div>
              <Mini k="Verified phone" v="+91 98••• ••233" />
              <Mini k="Email" v="asha@••••••.com" />
              <Mini k="Payment ID" v="pay_Q8x2…K1" />
              <Mini k="Downloaded" v="12 Mar 2026 · 21:47:03" />
            </div>
          </div>
        </div>
      </section>

      {/* 6 — revoke */}
      <section id="revoke" className={sectionCls}>
        <div className="max-w-xl">
           <VaporizeScrollText>
            <Eyebrow>05 · Revocation</Eyebrow>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Cut them off in one click.</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-400">
              Revoke a buyer straight from the match card or the searchable ledger. Downloads stop instantly, and an optional outgoing webhook can remove them from your course platform or community.
            </p>
          </VaporizeScrollText>

          <VaporizeScrollText spread={12}>
            <ul className="mt-7 space-y-3">
              <Bullet icon={ShieldX}>Status flips to REVOKED and the buyer&apos;s download link is blocked.</Bullet>
              <Bullet icon={Webhook}>Fire your own webhook to kick them from Telegram, Discord or your LMS.</Bullet>
            </ul>
          </VaporizeScrollText>
        </div>
      </section>

      {/* 7 — cta */}
      <section id="cta" className="relative z-10 flex min-h-[110vh] flex-col items-center justify-end px-6 pb-20 text-center">
       <VaporizeScrollText>
          <h2 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Make piracy traceable.</h2>
          <p className="mt-4 max-w-lg text-slate-400">Upload a master, issue a test copy and trace it back in under a minute.</p>
        </VaporizeScrollText>
        <Link href="/dashboard" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:bg-indigo-400">
          Open the dashboard <ArrowRight className="h-4 w-4" />
        </Link>
        <p className="mt-16 text-xs text-slate-600">© {new Date().getFullYear()} TraceMark · Forensic PDF fingerprinting</p>
    <div className="mt-3 flex justify-center gap-6 text-xs text-slate-500">
      <Link href="/privacy" className="hover:text-slate-300 hover:underline">
        Privacy Policy
      </Link>
      <Link href="/delete-account" className="hover:text-slate-300 hover:underline">
        Delete Account
      </Link>
   </div>
      </section>
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">{children}</span>;
}

function Bullet({ icon: Icon, children }: { icon: typeof Layers; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 text-sm leading-relaxed text-slate-300">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-400/10 text-indigo-300 ring-1 ring-indigo-400/20">
        <Icon className="h-4 w-4" />
      </span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2.5">
      <p className="text-[10px] uppercase tracking-wide text-slate-500">{k}</p>
      <p className="mt-0.5 text-xs font-medium">{v}</p>
    </div>
  );
}
