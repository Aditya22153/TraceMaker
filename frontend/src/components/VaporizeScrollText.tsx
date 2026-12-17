/* eslint-disable */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type VaporizeScrollTextProps = {
  children: React.ReactNode;
  className?: string;
  /** How far particles spread when vaporizing (higher = wider drift) */
  spread?: number;
  /** Particle density 0–10 */
  density?: number;
  /** Wrapper element tag */
  as?: "div" | "section" | "h1" | "h2" | "h3" | "p" | "span";
};

/**
 * Scroll-driven vaporize wrapper:
 * - As an element enters from the bottom of the screen, particles coalesce in.
 * - While it sits in the middle of the viewport, crisp real DOM text is shown.
 * - As it scrolls up near the top edge, it vaporizes into drifting particles.
 */
export default function VaporizeScrollText({
  children,
  className = "",
  spread = 14,
  density = 8,
  as: Tag = "div",
}: VaporizeScrollTextProps) {
  const wrapperRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0); // 0 = vaporized out, 1 = solid in view
  const [mode, setMode] = useState<"in" | "solid" | "out">("in");

  // Smoothly track element position relative to viewport
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    let raf = 0;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;

      // Zone 1: Entering from bottom (rect.top from vh -> vh * 0.72)
      const enterStart = vh * 0.98;
      const enterEnd = vh * 0.72;

      // Zone 2: Leaving at top (rect.bottom from vh * 0.28 -> 0)
      const exitStart = vh * 0.28;
      const exitEnd = -20;

      if (rect.top > enterEnd) {
        const p = Math.max(
          0,
          Math.min(1, (enterStart - rect.top) / (enterStart - enterEnd))
        );
        setMode("in");
        setProgress(p);
      } else if (rect.bottom < exitStart) {
        const p = Math.max(
          0,
          Math.min(1, (rect.bottom - exitEnd) / (exitStart - exitEnd))
        );
        setMode("out");
        setProgress(p);
      } else {
        setMode("solid");
        setProgress(1);
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Compute CSS-accelerated particle-like vaporize styles for the real DOM text
  const textStyle = useMemo<React.CSSProperties>(() => {
    if (mode === "solid") {
      return {
        opacity: 1,
        transform: "translate3d(0, 0, 0) scale(1)",
        filter: "blur(0px)",
        transition: "opacity 120ms ease-out, transform 120ms ease-out, filter 120ms ease-out",
      };
    }

    const inv = 1 - progress; // 0 = solid, 1 = fully vaporized
    const yShift = mode === "out" ? -inv * spread * 1.4 : inv * spread * 1.2;
    const blurPx = inv * (spread * 0.45);
    const scale = 1 + (mode === "out" ? inv * 0.03 : -inv * 0.02);

    return {
      opacity: Math.max(0, Math.min(1, progress * 1.15)),
      transform: `translate3d(0, ${yShift.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
      filter: `blur(${blurPx.toFixed(1)}px)`,
      willChange: "opacity, transform, filter",
    };
  }, [mode, progress, spread]);

  // Draw crisp floating dust particles along the element during in/out transitions
  useEffect(() => {
    const canvas = canvasRef.current;
    const el = wrapperRef.current;
    if (!canvas || !el) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (w <= 0 || h <= 0) return;

    if (mode === "solid" || progress <= 0.02) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const inv = 1 - progress;
    const count = Math.min(90, Math.max(16, Math.round((w * h) / (1800 / Math.max(1, density * 0.4)))));
    const color = getComputedStyle(el).color || "rgba(255,255,255,0.9)";

    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random per particle index
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7) % 233280) / 233280;
      const r3 = ((seed * 13) % 233280) / 233280;

      const baseX = r1 * w;
      const baseY = r2 * h;
      const driftX = (r3 - 0.5) * spread * 3 * inv;
      const driftY = (mode === "out" ? -1 : 1) * (0.4 + r3) * spread * 2.2 * inv;

      const alpha = Math.max(0, Math.min(0.85, (1 - Math.abs(progress - 0.5) * 2) * 0.9));
      const size = Math.max(1, (1.2 + r3 * 2.2) * (0.5 + inv * 0.8));

      ctx.globalAlpha = alpha;
      ctx.fillRect(baseX + driftX, baseY + driftY, size, size);
    }
    ctx.globalAlpha = 1;
  }, [mode, progress, spread, density]);

  const AnyTag = Tag as any;

  return (
    <AnyTag
      ref={wrapperRef}
      className={`relative ${className}`}
      style={{ position: "relative" }}
    >
      <div style={textStyle}>{children}</div>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ overflow: "visible" }}
      />
    </AnyTag>
  );
}
