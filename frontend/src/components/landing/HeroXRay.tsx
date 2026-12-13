"use client";

import { useRef, useState } from "react";
import { Eye, Fingerprint, ScanLine } from "lucide-react";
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
    <div className="absolute right-[19%] top-1/2 hidden w-[min(23vw,440px)] -translate-y-1/2 lg:block">
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="relative aspect-[2/3] w-full rounded-2xl border"
        style={{
          transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: "transform 120ms ease-out, border-color .3s, background-color .3s, box-shadow .3s",
          borderColor: xray ? "rgba(129,140,248,.45)" : "transparent",
          backgroundColor: xray ? "rgba(13,15,21,.72)" : "transparent",
          boxShadow: xray ? "0 0 60px -20px rgba(124,131,255,.55)" : "none",
        }}
      >
        {/* cursor spotlight (Overlay View only) */}
        {pointer && xray && (
