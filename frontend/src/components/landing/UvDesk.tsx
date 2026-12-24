"use client";

import { useMemo, useState } from "react";
import { FlashlightIcon } from "@phosphor-icons/react";
import { demoId, payload } from "../../lib/fingerprint";
import PaperPage from "./PaperPage";

export default function UvDesk() {
  const [name, setName] = useState("Asha Verma");
  const [all, setAll] = useState(false);
  const [pos, setPos] = useState({ x: 62, y: 38 });
  const code = useMemo(() => payload(demoId(name || "buyer")), [name]);
  const mask = all ? "none" : `radial-gradient(circle 96px at ${pos.x}% ${pos.y}%, #000 70%, transparent 100%)`;

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="w-full min-w-0 rounded-3xl border border-[#313131] bg-[#181818] p-3">
      <label className="caption-4 mb-2 block text-[#9b9b9b]" htmlFor="buyer">
        Type a buyer’s name to make their copy
      </label>
      <input
        id="buyer"
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        className="title-3 mb-3 w-full rounded-xl border border-[#313131] bg-[#1f1f1f] px-3 py-2 outline-none focus:border-[#d4ff4f]"
      />
      <div onPointerMove={move} onPointerDown={move} className="relative min-h-96 cursor-crosshair touch-pan-y overflow-hidden rounded-xl">
        <div className="min-h-96 [&>div]:min-h-96">
          <PaperPage bits={code.bits} />
        </div>
        <div aria-hidden className="absolute inset-0" style={{ maskImage: mask, WebkitMaskImage: mask }}>
          <PaperPage bits={code.bits} lit />
        </div>
        {!all && (
          <span aria-hidden className="pointer-events-none absolute size-48 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#d4ff4f]" style={{ left: `${pos.x}%`, top: `${pos.y}%` }} />
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="caption-5 text-[#9b9b9b]" aria-live="polite">
          This copy’s code <span className="font-mono text-[#d4ff4f]">{code.hex}</span>
        </p>
        <button
          type="button"
          aria-pressed={all}
          onClick={() => setAll(!all)}
          className="button-sm flex items-center gap-2 rounded-lg border border-[#313131] px-3 py-2 transition-[transform,background-color] hover:bg-[#272727] active:scale-[0.98]"
        >
          <FlashlightIcon className="size-4" /> {all ? "Use the lamp" : "Light the whole page"}
        </button>
      </div>
      <p className="caption-5 mt-2 text-[#9b9b9b]">Move over the page to reveal the gaps. Shifts are enlarged so you can see them.</p>
    </div>
  );
}
