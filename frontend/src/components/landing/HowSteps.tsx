"use client";

import { useState } from "react";
import { FileArrowUpIcon, MagnifyingGlassIcon, PaperPlaneRightIcon } from "@phosphor-icons/react";

const STEPS = [
  { icon: FileArrowUpIcon, tab: "Upload", title: "Upload your master", text: "Add the original PDF once. TraceMark records where each word sits.", rows: [["physics_notes.pdf", "Master"]] },
  { icon: PaperPlaneRightIcon, tab: "Issue", title: "Send each buyer a copy", text: "A captured Razorpay payment, or a few typed details, creates a copy with its own code.", rows: [["Asha Verma", "Copy sent"], ["Rohan Mehta", "Copy sent"], ["Kavya Nair", "Copy sent"]] },
  { icon: MagnifyingGlassIcon, tab: "Trace", title: "Scan the leak", text: "Drop in the file you found. You get the buyer and a confidence score, and can revoke their access.", rows: [["Asha Verma", "No match"], ["Rohan Mehta", "Match"], ["Kavya Nair", "No match"]] },
];

export default function HowSteps() {
  const [i, setI] = useState(0);
  const step = STEPS[i];

  return (
    <div className="rounded-3xl border border-[#313131] bg-[#181818] p-3">
      <div role="group" aria-label="Steps" className="grid grid-cols-3 gap-2">
        {STEPS.map((s, k) => (
          <button
            key={s.tab}
            type="button"
            aria-pressed={i === k}
            onClick={() => setI(k)}
            className={`button-sm flex items-center justify-center gap-2 rounded-xl px-3 py-3 transition-[transform,background-color,color] active:scale-[0.98] ${
              i === k ? "bg-[#d4ff4f] text-[#131209]" : "bg-[#1f1f1f] text-[#9b9b9b] hover:text-white"
            }`}
          >
            <s.icon className="size-4" /> {s.tab}
          </button>
        ))}
      </div>
      <div key={i} className="tm-fade-up grid min-h-64 gap-6 p-4 sm:p-6 md:grid-cols-2">
        <div>
          <p className="caption-4 text-[#9b9b9b]">Step {i + 1} of 3</p>
          <h3 className="heading-5 mt-2">{step.title}</h3>
          <p className="body-3 mt-3 text-[#9b9b9b]">{step.text}</p>
          {i < 2 && (
            <button type="button" onClick={() => setI(i + 1)} className="button-sm mt-6 rounded-lg border border-[#313131] px-3 py-2 transition-[transform,background-color] hover:bg-[#272727] active:scale-[0.98]">
              Next step
            </button>
          )}
        </div>
        <ul className="space-y-2 self-center" aria-label="Example">
          {step.rows.map(([name, state]) => (
            <li key={name} className={`body-5 flex items-center justify-between gap-3 rounded-xl border p-4 ${state === "Match" ? "border-red-400 bg-red-500/10" : "border-[#313131] bg-[#1f1f1f]"}`}>
              <span className="truncate">{name}</span>
              <span className={`caption-3 shrink-0 ${state === "Match" ? "text-red-400" : "text-[#d4ff4f]"}`}>{state}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
