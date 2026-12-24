"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon as ArrowRight, SealCheckIcon as BadgeCheck, FileMagnifyingGlassIcon as FileSearch, DotsThreeIcon as Loader2, ArrowCounterClockwiseIcon as RotateCcw, ShieldWarningIcon as ShieldAlert } from "@phosphor-icons/react";
import { hexToBits, SAMPLES, SCAN_STEPS, type Sample } from "./demoData";

type Phase = "idle" | "scanning" | "done";

export default function ScannerSandbox() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [sample, setSample] = useState<Sample | null>(null);
  const [step, setStep] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (ticker.current) clearInterval(ticker.current);
    ticker.current = null;
  };
  useEffect(() => clearAll, []);

  const run = (s: Sample) => {
    clearAll();
    setSample(s);
    setStep(0);
    setPhase("scanning");
    ticker.current = setInterval(() => setStep((i) => (i + 1) % SCAN_STEPS.length), 380);
    timers.current.push(
      setTimeout(() => {
        clearAll();
        setPhase("done");
      }, s.ms),
    );
  };

  const reset = () => {
    clearAll();
    setPhase("idle");
    setSample(null);
  };

  const res = sample?.result;

  return (
    <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-panel/90 backdrop-blur">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="caption-3 text-indigo-300">Try Sample Check</span>
        <span className="caption-5 rounded-full border border-white/10 px-2 py-0.5 text-slate-300">Demo data · no upload</span>
      </div>

      {phase === "idle" && (
        <div className="p-4">
          <p className="body-6 text-slate-300">Pick a sample file to check. No account needed.</p>
          <ul className="mt-4 space-y-2">
            {SAMPLES.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => run(s)}
                  className="group flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-indigo-400/50 hover:bg-indigo-400/5"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-indigo-400/10 text-indigo-300 ring-1 ring-indigo-400/20">
                    <FileSearch className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="body-6 block truncate font-mono text-slate-100">{s.file}</span>
                    <span className="caption-5 block text-slate-400">{s.detail}</span>
                  </span>
                  <span className="caption-4 text-indigo-300 group-hover:text-indigo-200">Check →</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {phase === "scanning" && sample && (
        <div className="relative flex min-h-[240px] flex-col items-center justify-center overflow-hidden px-6 text-center">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-amber-400/10"
            style={{ animation: "tm-scan 1.4s cubic-bezier(0.22,1,0.36,1) infinite alternate" }}
          />
          <Loader2 className="relative h-9 w-9 animate-pulse text-amber-400" />
          <p className="relative mt-4 font-semibold text-slate-100">Checking {sample.file}</p>
          <p className="body-6 relative mt-1 h-5 font-mono text-amber-400" aria-live="polite">
            {SCAN_STEPS[step]}
          </p>
        </div>
      )}

      {phase === "done" && sample && res && (
        <div className="tm-fade-up p-4">
          {res.matched && res.buyer ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="caption-3 flex items-center gap-2 text-red-400">
                  <ShieldAlert className="h-4 w-4" /> Sample match
                </span>
                <span className="caption-3 rounded-full bg-emerald-500 px-3 py-1 tabular-nums text-white">
                  {res.confidence.toFixed(1)}% Match
                </span>
              </div>
              <h3 className="heading-5 mt-3 text-slate-100">{res.buyer.name}</h3>
              <dl className="body-6 mt-4 grid grid-cols-2 gap-2">
                {(
                  [
                    ["Verified phone", res.buyer.phone],
                    ["Email", res.buyer.email],
                    ["Payment ID", res.buyer.paymentId],
                    ["Downloaded", res.buyer.downloaded],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                    <dt className="caption-5 text-slate-400">{k}</dt>
                    <dd className="caption-4 mt-0.5 text-slate-100">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 gap-1" style={{ display: "grid", gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}>
                {hexToBits(res.buyer.fingerprint).map((b, i) => (
                  <span
                    key={i}
                    className={`grid aspect-square place-items-center rounded font-mono text-[10px] ${
                      i >= 24 ? "ring-1 ring-indigo-400/50" : ""
                    } bg-emerald-500/15 text-emerald-300`}
                    style={{ animation: `tm-bit-in .35s ${i * 14}ms cubic-bezier(0.22,1,0.36,1) both` }}
                  >
                    {b}
                  </span>
                ))}
              </div>
              <p className="caption-5 mt-2 flex items-center gap-1 text-slate-400">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-400" /> 24-bit id + 8-bit CRC (ringed) · Identified in{" "}
                <b className="text-slate-200">{(sample.ms / 1000).toFixed(1)} s</b>
              </p>
            </>
          ) : (
            <div className="py-4">
              <p className="caption-3 text-amber-400">No buyer identified</p>
              <p className="title-2 mt-2 text-slate-100">{res.message}</p>
              <p className="body-6 mt-1 text-slate-400">Only text-based copies carry a layout fingerprint.</p>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="body-6 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-slate-200 transition hover:bg-white/10"
            >
              <RotateCcw className="h-4 w-4" /> Try another
            </button>
            <Link
              href="/dashboard"
              className="button-sm inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-3 py-2 text-white transition hover:bg-indigo-400"
            >
              Trace your own PDFs <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
