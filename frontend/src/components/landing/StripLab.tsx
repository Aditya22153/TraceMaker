"use client";

import { useState } from "react";
import { CameraIcon, CheckCircleIcon, PencilSimpleIcon, PrinterIcon, ScissorsIcon, XCircleIcon } from "@phosphor-icons/react";
import { demoId, payload } from "../../lib/fingerprint";
import PaperPage from "./PaperPage";

const CODE = payload(demoId("Asha Verma"));

const MOVES = [
  { id: "crop", icon: ScissorsIcon, label: "Crop off the footer", ok: true, note: "The warning line is gone. The code sits in the text itself, so it is still there." },
  { id: "rename", icon: PencilSimpleIcon, label: "Rename and forward it", ok: true, note: "A new file name changes nothing inside the page." },
  { id: "print", icon: PrinterIcon, label: "Print to PDF again", ok: true, note: "A vector reprint keeps the gap ratios, which is what the scanner reads." },
  { id: "shot", icon: CameraIcon, label: "Take a screenshot", ok: false, note: "This one wins. A picture has no text positions, so the layout code is lost." },
] as const;

export default function StripLab() {
  const [move, setMove] = useState<(typeof MOVES)[number] | null>(null);
  const lost = move?.ok === false;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="min-w-0 space-y-2">
        {MOVES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={move?.id === m.id}
            onClick={() => setMove(m)}
            className={`title-3 flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-[transform,background-color,border-color] hover:translate-x-1 active:scale-[0.98] ${
              move?.id === m.id ? "border-[#d4ff4f] bg-[#1f1f1f]" : "border-[#313131] bg-[#181818] hover:bg-[#1f1f1f]"
            }`}
          >
            <m.icon className="size-6 shrink-0" /> {m.label}
          </button>
        ))}
        <div role="status" className="flex min-h-24 gap-3 rounded-2xl bg-[#181818] p-4">
          {move ? (
            <>
              {move.ok ? <CheckCircleIcon className="size-6 shrink-0 text-[#d4ff4f]" /> : <XCircleIcon className="size-6 shrink-0 text-red-400" />}
              <div>
                <p className="title-3">{move.ok ? "Still traceable" : "Trace lost"}</p>
                <p className="body-6 mt-1 text-[#9b9b9b]">{move.note}</p>
              </div>
            </>
          ) : (
            <p className="body-6 text-[#9b9b9b]">Pick a move and watch what happens to the code.</p>
          )}
        </div>
      </div>
      <div className="min-w-0 overflow-hidden rounded-2xl border border-[#313131] bg-[#181818] p-3">
        <div className="min-h-96 overflow-hidden rounded-xl">
          <div
            key={move?.id ?? "none"}
            className={`tm-fade-up [&>div]:min-h-96 ${move?.id === "crop" ? "[clip-path:inset(0_0_12%_0)]" : ""} ${lost ? "blur-[1px]" : ""}`}
          >
            <PaperPage bits={CODE.bits} lit={!lost} />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-16 gap-0.5" aria-label={lost ? "Code unreadable" : `Code ${CODE.hex}`}>
          {CODE.bits.map((b, i) => (
            <span
              key={i}
              className={`caption-5 rounded py-1 text-center font-mono transition-colors duration-500 ${lost ? "bg-[#272727] text-[#666666]" : "bg-[#d4ff4f] text-[#131209]"}`}
              style={{ transitionDelay: `${i * 12}ms` }}
            >
              {lost ? "?" : b}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
