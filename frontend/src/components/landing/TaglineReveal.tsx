"use client";

import { useEffect, useRef } from "react";

const LINES = ["Forward the file if you like.", "Your name goes with it."];

/** Words brighten one at a time as they cross a trigger line in the viewport. */
export default function TaglineReveal() {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const words = Array.from(ref.current?.querySelectorAll<HTMLSpanElement>("[data-word]") ?? []);
    let raf = 0;
    let visible = false;
    let lit = 0;
    const tick = () => {
      // progress 0 → 1 as the paragraph travels from 85% to 40% of the viewport height
      const r = ref.current!.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.45)));
      const next = Math.round(p * words.length);
      if (next !== lit) {
        lit = next;
        words.forEach((w, i) => (w.style.opacity = i < lit ? "1" : "0.3"));
      }
      if (visible) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    });
    io.observe(ref.current!);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return (
    <p ref={ref} className="heading-3 mx-auto max-w-[680px] text-center text-white sm:heading-2">
      {LINES.map((line) => (
        <span key={line} className="block text-balance">
          {line.split(" ").map((word, i) => (
            <span key={i}>
              <span data-word className="opacity-30 transition-opacity duration-500 motion-reduce:!opacity-100">
                {word}
              </span>{" "}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}
