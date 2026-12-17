"use client";

import { useEffect, useRef, useState } from "react";
import VectorWordmark from "./VectorWordmark";

type Line = { text: string; size: number; width: number };
type Look = { lines: Line[]; family: string; weight: string; color: string; spacing: number };

export default function WordmarkHeading({
  lines,
  as: Tag = "h2",
  className = "",
  align = "left",
}: {
  lines: string[];
  as?: "h1" | "h2" | "h3";
  className?: string;
  align?: "left" | "center";
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [look, setLook] = useState<Look | null>(null);
  const [near, setNear] = useState(false);
  const key = lines.join("\n");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const test = document.createElement("canvas").getContext("webgl");
    if (!test) return; // no WebGL: keep the normal heading
    test.getExtension("WEBGL_lose_context")?.loseContext();

    const ctx = document.createElement("canvas").getContext("2d")!;
    const measure = () => {
      const cs = getComputedStyle(el);
      const base = parseFloat(cs.fontSize);
      const spacing = (parseFloat(cs.letterSpacing) || 0) / base;
      const max = el.clientWidth;
      ctx.font = `${cs.fontWeight} ${base}px ${cs.fontFamily}`;
      setLook({
        family: cs.fontFamily,
        weight: cs.fontWeight,
        color: cs.color,
        spacing,
        lines: key.split("\n").map((text) => {
          const raw = ctx.measureText(text).width + spacing * base * text.length;
          const full = raw + base * 0.24;
          const fit = Math.min(1, max / full);
          return { text, size: base * fit, width: Math.ceil(full * fit) };
        }),
      });
    };

    measure();
    document.fonts.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const theme = new MutationObserver(measure);
    theme.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);

    return () => {
      ro.disconnect();
      theme.disconnect();
      io.disconnect();
    };
  }, [key]);

  const live = near && look;

  return (
    <Tag ref={ref} className={className} style={{ display: "block", width: "100%" }}>
      <span className="sr-only">{lines.join(" ")}</span>
      <span
        aria-hidden
        style={{ display: "flex", flexDirection: "column", alignItems: align === "center" ? "center" : "flex-start" }}
      >
        {lines.map((text, i) => {
          const l = look?.lines[i];
          if (!live || !l) {
            return (
              <span key={text} style={{ display: "block", lineHeight: 1.25, fontSize: l?.size, whiteSpace: l ? "nowrap" : undefined }}>
                {text}
              </span>
            );
          }
          return (
            <span
              key={text}
              style={{ display: "block", width: l.width, height: l.size * 1.25, marginLeft: align === "left" ? -l.size * 0.12 : 0 }}
            >
              <VectorWordmark
                text={text}
                font={{
                  fontFamily: look.family,
                  fontWeight: Number(look.weight),
                  fontSize: (l.size * 1200) / l.width,
                  letterSpacing: `${look.spacing * l.size}px`,
                }}
                background="transparent"
                textColor={look.color}
                shade={look.color}
                accent="rgba(139,139,160,0.6)"
                reach={l.size * 2.5}
                handles={{ size: l.size * 0.4, spread: 60, labels: false }}
                style={{ minWidth: 0, minHeight: 0 }}
              />
            </span>
          );
        })}
      </span>
    </Tag>
  );
}
