import { CaretDownIcon, CurrencyInrIcon, FileMagnifyingGlassIcon, ProhibitIcon, ScissorsIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { ScrollParticles, ScrollSection } from "../components/particles/ParticleViews";
import HeroXRay from "../components/landing/HeroXRay";
import ScannerSandbox from "../components/landing/ScannerSandbox";
import SiteNav from "../components/landing/SiteNav";
import LaunchButton from "../components/landing/LaunchButton";
import Reveal from "../components/landing/Reveal";
import TaglineReveal from "../components/landing/TaglineReveal";
import { FAQ } from "../components/landing/faqData";
import WordmarkHeading from "../components/WordmarkHeading";
import LineCursor from "../components/LineCursor";
import MouseEffects from "../components/MouseEffects";

const SECTIONS: ScrollSection[] = [
  { id: "hero", shape: "document", side: "right" },
  { id: "tagline", shape: "fingerprint", side: "center", dim: 0.25 },
  { id: "problem", shape: "fingerprint", side: "right" },
  { id: "benefits", shape: "match", side: "center", dim: 0.15 },
  { id: "how", shape: "distribution", side: "right", dim: 0.6 },
  { id: "sandbox", shape: "scanner", side: "left", dim: 0.3 },
  { id: "faq", shape: "ledger", side: "left", dim: 0.25 },
  { id: "cta", shape: "shield", side: "center", dim: 0.8 },
];

const BENEFITS = [
  { icon: FileMagnifyingGlassIcon, title: "Name the source from a leaked copy", text: "The scanner lines the leak up against your master and shows the buyer, payment id and download time." },
  { icon: ScissorsIcon, title: "Leave nothing to crop out", text: "The fingerprint lives in the spacing between words, not in a stamp or a watermark." },
  { icon: CurrencyInrIcon, title: "Issue copies as payments arrive", text: "Connect Razorpay and each captured payment creates that buyer’s own PDF." },
  { icon: ProhibitIcon, title: "Cut off access in one click", text: "Revoke a buyer to block their download link. A webhook can also remove them from your community." },
];

const STEPS = [
  ["Upload your master", "Add the original PDF once. TraceMark records where each word sits."],
  ["Send each buyer a copy", "Every copy gets its own 32 bit code, repeated through the pages."],
  ["Scan a leak", "Drop in the file you found. The scanner reads the gaps and returns a match with a confidence score."],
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
    <div data-theme="dark" className="relative min-h-screen overflow-x-clip bg-black text-white">
      <a href="#main" className="button-sm sr-only rounded-lg bg-white px-3 py-2 text-black focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60]">
        Skip to content
      </a>
      <ScrollParticles sections={SECTIONS} />
      <div aria-hidden className="pointer-events-none fixed inset-0 z-20">
        <LineCursor colors={["#00FFFF"]} colorShift={1.5} opacity={5} thickness={2} trails={60} trailLength={30} label={false} />
        <MouseEffects color="#00FFFF" interactionMode="sniper" duration={0.3} strokeWidth={2} effectSize={90} showLabel={false} />
      </div>
      <SiteNav signedIn={!!userId} />

      <main id="main">
        <section id="hero" className={`${section} flex min-h-screen items-center`}>
          <div className={`${wrap} grid items-center gap-16 lg:grid-cols-[minmax(0,680px)_1fr]`}>
            <div className="tm-fade-up max-w-[680px]">
              <p className="caption-4 inline-block rounded-full border border-[#313131] bg-[#181818] px-3 py-1">
                For coaching institutes and digital publishers
              </p>
              <h1 className="tm-gradient-text heading-3 mt-6 sm:heading-1">
                <span className="block">Trace a leaked PDF</span>
                <span className="block">back to its buyer</span>
              </h1>
              <p className="body-3 mt-6 max-w-[560px] text-[#9b9b9b]">
                Each buyer gets a copy with an invisible fingerprint in the page layout. If it turns up on Telegram, scan it and see whose copy it was.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <LaunchButton />
                <a href="#sandbox" className="button-sm rounded-lg py-2 underline underline-offset-4 transition-opacity hover:opacity-70">
                  Try a sample without an account
                </a>
              </div>
              <dl className="mt-12 grid max-w-md grid-cols-3 gap-6">
                {[
                  ["< 3 s", "to name a leaker"],
                  ["0.35 pt", "word gap shift"],
                  ["32 bit", "code per copy"],
                ].map(([v, k]) => (
                  <div key={k}>
                    <dt className="heading-5 tabular-nums">{v}</dt>
                    <dd className="caption-5 mt-1 text-[#9b9b9b]">{k}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <HeroXRay />
          </div>
        </section>

        <section id="tagline" className={`${section} flex min-h-[70vh] items-center justify-center`}>
          <TaglineReveal />
        </section>

        <section id="problem" className={`${section} flex min-h-screen items-center`}>
          <div className={wrap}>
            <Reveal className="max-w-lg">
              <WordmarkHeading as="h2" className="heading-4 sm:heading-2" lines={["A watermark can", "be cropped."]} />
              <p className="body-3 mt-6 text-[#9b9b9b]">
                A stamped name is easy to spot and easy to remove. TraceMark moves selected word gaps by 0.35 pt instead, so the page reads the same and still says which copy it is.
              </p>
            </Reveal>
          </div>
        </section>

        <section id="benefits" className={`${section} flex min-h-screen items-center`}>
          <div className={wrap}>
            <Reveal>
              <h2 className="heading-4 text-center sm:heading-3">What you can do with it</h2>
              <ul className="mt-12 grid gap-4 md:grid-cols-2">
                {BENEFITS.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="rounded-2xl border border-[#313131] bg-[#181818]/90 p-6 transition-transform duration-500 hover:-translate-y-1">
                    <Icon className="size-8 text-[#7c83ff]" />
                    <h3 className="title-2 mt-4">{title}</h3>
                    <p className="body-6 mt-2 text-[#9b9b9b]">{text}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>

        <section id="how" className={`${section} flex min-h-screen items-center`}>
          <div className={wrap}>
            <Reveal className="max-w-lg">
              <h2 className="heading-4 sm:heading-3">How it works</h2>
              <ol className="mt-8 space-y-4">
                {STEPS.map(([title, text], i) => (
                  <li key={title} className="flex gap-4 rounded-2xl border border-[#313131] bg-[#181818]/90 p-4">
                    <span className="title-4 grid size-8 shrink-0 place-items-center rounded-full bg-[#272727] font-mono">{i + 1}</span>
                    <div>
                      <h3 className="title-3">{title}</h3>
                      <p className="body-6 mt-1 text-[#9b9b9b]">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </section>

        <section id="sandbox" className={`${section} flex min-h-screen items-center`}>
          <div className={`${wrap} flex justify-end`}>
            <Reveal className="w-full max-w-2xl">
              <h2 className="heading-4 sm:heading-3">See a match for yourself</h2>
              <p className="body-3 mb-8 mt-4 text-[#9b9b9b]">The buyers and files here are made up, and nothing is uploaded.</p>
              <ScannerSandbox />
            </Reveal>
          </div>
        </section>

        <section id="faq" className={`${section} flex min-h-screen items-center`}>
          <div className={`${wrap} flex justify-end`}>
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
            <WordmarkHeading as="h2" align="center" className="heading-4 sm:heading-2" lines={["Make your next copy", "traceable."]} />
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
