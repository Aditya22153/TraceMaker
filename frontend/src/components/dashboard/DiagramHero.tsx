"use client";

import { ReactNode } from "react";
import { DiagramParticles } from "../particles/ParticleViews";
import type { ShapeName } from "../particles/shapes";
import { useDashboard } from "./DashboardShell";

export default function DiagramHero({
  shape,
  eyebrow,
  title,
  description,
  scanning = false,
  children,
}: {
  shape: ShapeName;
  eyebrow: string;
  title: string;
  description: string;
  scanning?: boolean;
  children?: ReactNode;
}) {
  const { theme } = useDashboard();
  return (
    <section className="relative mb-6 min-h-[230px] overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="tm-grid-bg pointer-events-none absolute inset-0 opacity-40" />
      <DiagramParticles shape={shape} scanning={scanning} theme={theme} />
      <div className="relative z-10 flex h-full min-h-[230px] max-w-lg flex-col justify-center gap-3 p-6 sm:p-8">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">{eyebrow}</span>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="text-sm leading-relaxed text-muted">{description}</p>
        {children && <div className="mt-1 flex flex-wrap gap-2">{children}</div>}
      </div>
    </section>
  );
}
