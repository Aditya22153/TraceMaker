import { CaretDownIcon, CurrencyInrIcon, FileMagnifyingGlassIcon, ProhibitIcon, ScissorsIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { ScrollParticles, ScrollSection } from "../components/particles/ParticleViews";
import UvDesk from "../components/landing/UvDesk";
import StripLab from "../components/landing/StripLab";
import HowSteps from "../components/landing/HowSteps";
import ScannerSandbox from "../components/landing/ScannerSandbox";
import SiteNav from "../components/landing/SiteNav";
import LaunchButton from "../components/landing/LaunchButton";
import Reveal from "../components/landing/Reveal";
import TaglineReveal from "../components/landing/TaglineReveal";
import { FAQ } from "../components/landing/faqData";

const SECTIONS: ScrollSection[] = [
  { id: "hero", shape: "document", side: "center", dispersed: true, dim: 0.6 },
  { id: "tagline", shape: "fingerprint", side: "center", dim: 0.35 },
  { id: "strip", shape: "fingerprint", side: "right", dim: 0.8 },
  { id: "how", shape: "distribution", side: "right", dim: 0.8 },
  { id: "sandbox", shape: "scanner", side: "left", dim: 0.9 },
  { id: "benefits", shape: "match", side: "right", dim: 0.6 },
  { id: "faq", shape: "ledger", side: "left", dim: 0.8 },
  { id: "cta", shape: "shield", side: "center", dim: 0.8 },
];

const BENEFITS = [
  { icon: FileMagnifyingGlassIcon, title: "Name the source from a leaked copy", text: "The scanner lines the leak up against your master and shows the buyer, payment id and download time." },
  { icon: ScissorsIcon, title: "Leave nothing to crop out", text: "The fingerprint lives in the spacing between words, not in a stamp or a watermark." },
  { icon: CurrencyInrIcon, title: "Issue copies as payments arrive", text: "Connect Razorpay and each captured payment creates that buyer’s own PDF." },
  { icon: ProhibitIcon, title: "Cut off access in one click", text: "Revoke a buyer to block their download link. A webhook can also remove them from your community." },
];

const section = "relative z-10 px-6 py-24 sm:px-12";
const wrap = "mx-auto w-full max-w-6xl";

export default async function Landing() {
  const { userId } = await auth();
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
  };

  return (
    <div data-theme="dark" className="relative min-h-screen overflow-x-clip bg-[#131209] text-white">
      <a href="#main" className="button-sm sr-only rounded-lg bg-white px-3 py-2 text-black focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60]">
        Skip to content
      </a>
      <ScrollParticles sections={SECTIONS} />
      <SiteNav signedIn={!!userId} />

      <main id="main">
        <section id="hero" className={`${section} flex min-h-screen items-center pt-24`}>
          <div className={`${wrap} grid items-center gap-12 lg:grid-cols-2`}>
            <div className="tm-fade-up min-w-0 max-w-[680px]">
              <p className="caption-4 inline-block rounded-full border border-[#313131] bg-[#181818] px-3 py-1">
                For coaching institutes and digital publishers
              </p>
              <h1 className="tm-gradient-text heading-4 mt-6 sm:heading-2">
                <span className="block">Every copy looks alike.</span>
                <span className="block">You can tell them apart.</span>
              </h1>
              <p className="body-3 mt-6 max-w-lg text-[#9b9b9b]">
                TraceMark hides a buyer’s code in the spacing of your PDF. If a copy leaks, scan it and see whose it was.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <LaunchButton />
                <a href="#sandbox" className="button-sm rounded-lg py-2 underline underline-offset-4 transition-opacity hover:opacity-70">
                  Try a sample without an account
                </a>
              </div>
              <p className="caption-5 mt-6 text-[#9b9b9b]">24 bit buyer id and an 8 bit check, repeated through the document.</p>
            </div>
            <UvDesk />
          </div>
        </section>

        <section id="tagline" className={`${section} flex min-h-[70vh] items-center justify-center`}>
          <TaglineReveal />
        </section>

        <section id="strip" className={section}>
          <Reveal className={wrap}>
            <h2 className="heading-4 sm:heading-3">Now try to strip it</h2>
            <p className="body-3 mb-8 mt-4 max-w-lg text-[#9b9b9b]">Play the leaker. This is an illustration of what the layout fingerprint survives.</p>
            <StripLab />
          </Reveal>
        </section>

        <section id="how" className={section}>
          <Reveal className={wrap}>
            <h2 className="heading-4 mb-8 sm:heading-3">How it works</h2>
            <HowSteps />
          </Reveal>
        </section>

        <section id="sandbox" className={section}>
          <Reveal className={`${wrap} flex flex-col items-center text-center`}>
            <h2 className="heading-4 sm:heading-3">Catch a leaker</h2>
            <p className="body-3 mb-8 mt-4 text-[#9b9b9b]">The buyers and files here are made up, and nothing is uploaded.</p>
            <div className="flex w-full justify-center text-left">
              <ScannerSandbox />
            </div>
          </Reveal>
        </section>

        <section id="benefits" className={section}>
          <Reveal className={wrap}>
            <h2 className="heading-4 sm:heading-3">What you can do with it</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {BENEFITS.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className={`rounded-3xl border p-8 transition-transform duration-500 hover:-translate-y-1 ${i === 0 ? "border-[#d4ff4f] bg-[#d4ff4f] text-[#131209] md:col-span-2" : i === 3 ? "border-[#313131] bg-[#181818] md:col-span-2" : "border-[#313131] bg-[#181818]"}`}>
                  <Icon className="size-8" />
                  <h3 className="heading-6 mt-6">{title}</h3>
                  <p className={`body-6 mt-2 ${i === 0 ? "" : "text-[#9b9b9b]"}`}>{text}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        <section id="faq" className={`${section} `}>
          <div className={`${wrap} flex justify-center`}>
            <Reveal className="w-full max-w-2xl">
              <h2 className="heading-4 mb-8 sm:heading-3">Questions before you upload</h2>
              <div className="space-y-2">
                {FAQ.map(([q, a]) => (
                  <details key={q} className="group rounded-2xl border border-[#313131] bg-[#181818]/90">
                    <summary className="title-3 flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-4 transition-colors hover:bg-[#1f1f1f] [&::-webkit-details-marker]:hidden">
                      {q}
                      <CaretDownIcon className="size-4 shrink-0 transition-transform duration-500 group-open:rotate-180" />
                    </summary>
                    <p className="body-6 px-4 pb-4 text-[#9b9b9b] group-open:[animation:tm-fade_500ms_var(--ease-base)]">{a}</p>
                  </details>
                ))}
              </div>
            </Reveal>
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
        </section>

        <section id="cta" className={`${section} flex min-h-screen flex-col items-center justify-end text-center`}>
          <Reveal className="flex w-full max-w-2xl flex-col items-center">
            <h2 className="heading-4 sm:heading-2">Make your next copy traceable</h2>
            <p className="body-3 mb-8 mt-4 text-[#9b9b9b]">
              Upload a master, issue a test copy and scan it. You can delete your account and data at any time.
            </p>
            <LaunchButton />
          </Reveal>
        </section>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-6 pb-8 text-[#9b9b9b]">
        <p className="caption-5">© {new Date().getFullYear()} TraceMark</p>
        <Link href="/privacy" className="caption-4 py-2 transition-colors hover:text-white">Privacy policy</Link>
        <Link href="/delete-account" className="caption-4 py-2 transition-colors hover:text-white">Delete account</Link>
      </footer>
    </div>
  );
}
