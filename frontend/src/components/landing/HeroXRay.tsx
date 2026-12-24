"use client";

import { useRef, useState } from "react";
import { EyeIcon as Eye, FingerprintIcon as Fingerprint, ScanIcon as ScanLine } from "@phosphor-icons/react";
import { XRAY_BUYER, XRAY_LINES } from "./demoData";

type Mode = "normal" | "xray";

export default function HeroXRay() {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("normal");
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const xray = mode === "xray";

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    setPointer({ x, y });
    setTilt({ ry: (x / r.width - 0.5) * 8, rx: -(y / r.height - 0.5) * 8 });
  };
  const onLeave = () => {
    setPointer(null);
    setTilt({ rx: 0, ry: 0 });
  };

  const lens = pointer
    ? `radial-gradient(circle 150px at ${pointer.x}px ${pointer.y}px, #000 40%, transparent 100%)`
    : "radial-gradient(circle 999px at 50% 50%, #000, #000)";

  return (
    <div className="mx-auto w-full max-w-xs">
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="relative aspect-[2/3] w-full rounded-2xl border"
        style={{
          transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: "transform 500ms cubic-bezier(0.22,1,0.36,1)",
          borderColor: xray ? "rgba(129,140,248,.45)" : "transparent",
          backgroundColor: xray ? "rgba(13,15,21,.72)" : "transparent",
          boxShadow: xray ? "0 0 60px -20px rgba(124,131,255,.55)" : "none",
        }}
      >

        {/* word-gap lines (visible in Overlay View only) */}
        <div
          className="absolute inset-0 flex flex-col justify-center gap-[3.2%] px-[9%] transition-opacity duration-300"
          style={{ opacity: xray ? 1 : 0 }}
          aria-hidden={!xray}
        >
          {XRAY_LINES.map((line, li) => (
            <div key={li} className="flex items-center" style={{ width: `${line.fill}%` }}>
              {line.words.map((w, wi) => {
                const shifted = line.shifted.includes(wi);
                return (
                  <span key={wi} className="contents">
                    <span className="h-1.5 rounded-sm bg-slate-400/45" style={{ flexGrow: w, flexBasis: 0 }} />
                    {wi < line.words.length - 1 && (
                      <span
                        className={`relative h-3 ${shifted ? "w-2.5" : "w-1.5"}`}
                        title={shifted ? "±0.35 pt nudge" : undefined}
                      >
                        {shifted && (
                          <>
                            <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-emerald-300 shadow-[0_0_8px_2px_rgba(110,231,183,.6)]" />
                            {li % 3 === 0 && (
                              <span className="caption-5 absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-emerald-400/15 px-1 font-mono text-emerald-300">
                                ±0.35 pt
                              </span>
                            )}
                          </>
                        )}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          ))}
        </div>

        {/* sample metadata, revealed by the lens */}
        <div
          className="pointer-events-none absolute inset-x-[7%] bottom-[7%] transition-opacity duration-300"
          style={{
            opacity: xray ? 1 : 0,
            WebkitMaskImage: lens,
            maskImage: lens,
          }}
        >
          <div className="rounded-xl border border-indigo-400/40 bg-panel/95 p-3 backdrop-blur">
            <p className="rounded-lg bg-black/80 py-1 caption-3 flex items-center gap-1 text-indigo-300">
              <Fingerprint className="h-3.5 w-3.5" /> Sample metadata · simulated
            </p>
            <p className="rounded-lg bg-black/80 py-1 button-sm mt-1 text-slate-100">{XRAY_BUYER.name}</p>
            <p className="rounded-lg bg-black/80 py-1 caption-5 font-mono text-slate-300">
              delivery #{XRAY_BUYER.deliveryId} · fp {XRAY_BUYER.fingerprint}
            </p>
            <p className="rounded-lg bg-black/80 py-1 caption-5 font-mono text-slate-400">{XRAY_BUYER.phone}</p>
          </div>
        </div>
      </div>

      {/* toggle */}
      <div className="mt-4 flex justify-center">
        <div role="group" aria-label="Document view" className="inline-flex rounded-full border border-white/10 bg-panel/80 p-1 backdrop-blur">
          {(
            [
              ["normal", "Normal View", Eye],
              ["xray", "Overlay View", ScanLine],
            ] as const
          ).map(([m, text, Icon]) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                mode === m ? "bg-indigo-500 text-white shadow shadow-indigo-500/30" : "text-slate-300 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {text}
            </button>
          ))}
        </div>
      </div>
      <p className="rounded-lg bg-black/80 py-1 caption-5 mt-2 text-center text-slate-300">
        {xray
          ? "Gaps are exaggerated for visibility. Real shifts are 0.35 pt."
          : "Switch to Overlay View to see the layout markers and sample metadata."}
      </p>
    </div>
  );
}
