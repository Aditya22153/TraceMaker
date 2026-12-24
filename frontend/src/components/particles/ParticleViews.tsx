"use client";

import { useEffect, useRef } from "react";
import { ParticleEngine } from "./engine";
import type { ShapeName } from "./shapes";

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface ScrollSection {
  id: string;
  shape: ShapeName;
  side: "left" | "right" | "center";
  /** 0 to 1, lowered where the diagram sits behind text */
  dim?: number;
  /** keep the particles scattered instead of forming the diagram */
  dispersed?: boolean;
}

/**
 * Fixed full-screen particle layer for the landing page. The section nearest to the viewport centre decides
 * which diagram the particles form; as you scroll away from it they disperse into a free cloud and then
 * regroup into the next section's diagram. The whole layer drifts slightly with the cursor (parallax).
 */
export function ScrollParticles({ sections }: { sections: ScrollSection[] }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const mobile = window.innerWidth < 768;
    let engine: ParticleEngine;
    try {
      engine = new ParticleEngine({
        host,
        count: mobile ? 5000 : 14000,
        shape: sections[0].shape,
        fov: 50,
        pointSize: mobile ? 0.032 : 0.028,
        opacity: mobile ? 0.55 : 0.92,
        scale: 1.45,
      });
    } catch {
      return; // WebGL unavailable: the page still works without the particle layer
    }

    engine.onFrame = () => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      let best = 0;
      let bestT = Infinity;
      sections.forEach((s, i) => {
        const el = document.getElementById(s.id);
        if (!el) return;
        const r = el.getBoundingClientRect();
        const t = Math.abs(r.top + r.height / 2 - vh / 2) / vh;
        if (t < bestT) {
          bestT = t;
          best = i;
        }
      });
      const sec = sections[best];
      const isMobile = vw < 768;
      const visH = 2 * Math.tan((50 * Math.PI) / 360) * 5;
      const visW = visH * (vw / vh);
      engine.setShape(sec.shape);
      host.style.opacity = String(isMobile ? Math.min(0.2, sec.dim ?? 1) : (sec.dim ?? 1));
      engine.setAssemble(sec.dispersed ? 0 : 1 - smoothstep(0.12, 0.55, bestT));
      engine.setScale(isMobile ? Math.min(1.0, visW * 0.3) : Math.min(1.5, visW * 0.19));
      if (isMobile) engine.setOffset(0, 0.2);
      else if (sec.side === "center") engine.setOffset(0, 0.2);
      else engine.setOffset(sec.side === "right" ? 0.21 : -0.21, 0);
    };

    // cursor parallax (skipped for reduced-motion and touch layouts)
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 24;
      ty = (e.clientY / window.innerHeight - 0.5) * 16;
    };
    const tick = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      host.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && !mobile) {
      window.addEventListener("pointermove", onMove, { passive: true });
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      engine.dispose();
    };
  }, [sections]);

  return <div ref={hostRef} aria-hidden className="pointer-events-none fixed -inset-6 z-0 transition-opacity duration-500" />;
}

/**
 * Compact diagram used at the top of each dashboard view. It forms when the view loads and disperses as
 * the user scrolls down the page (and re-forms when they scroll back up).
 */
export function DiagramParticles({
  shape,
  scanning = false,
  theme,
  className = "",
}: {
  shape: ShapeName;
  scanning?: boolean;
  theme: "dark" | "light";
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const shapeRef = useRef(shape);
  const scanRef = useRef(scanning);

  useEffect(() => {
    shapeRef.current = shape;
    engineRef.current?.setShape(shape);
  }, [shape]);

  useEffect(() => {
    scanRef.current = scanning;
    engineRef.current?.setBeam(scanning);
  }, [scanning]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const light = theme === "light";
    let engine: ParticleEngine;
    try {
      engine = new ParticleEngine({
        host,
        count: window.innerWidth < 768 ? 4500 : 9000,
        shape: shapeRef.current,
        fov: 40,
        pointSize: 0.03,
        opacity: light ? 0.95 : 0.9,
        additive: !light,
        darken: light ? 0.6 : 1,
        scale: 1.5,
        cloud: { x: 3.6, y: 1.5, z: 1.2 },
      });
    } catch {
      return;
    }
    engineRef.current = engine;
    engine.setBeam(scanRef.current);

    engine.onFrame = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      const aspect = w / h;
      engine.setAssemble(1 - smoothstep(0, 300, window.scrollY));
      engine.setScale(aspect > 1.9 ? 1.5 : Math.max(0.7, aspect * 0.8));
      engine.setOffset(aspect > 2.2 ? 0.25 : aspect > 1.4 ? 0.12 : 0, 0);
    };

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [theme]);

  return <div ref={hostRef} aria-hidden className={`pointer-events-none absolute inset-0 max-md:opacity-25 ${className}`} />;
}
