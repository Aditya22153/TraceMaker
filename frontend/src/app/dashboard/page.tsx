"use client";

import { WarningOctagonIcon as AlertOctagon, CalendarDotsIcon as CalendarDays, FileTextIcon as FileText, FingerprintIcon as Fingerprint, PlusIcon as Plus, MagnifyingGlassIcon as ScanSearch, PaperPlaneRightIcon as SendHorizontal, UsersIcon as Users } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import DiagramHero from "../../components/dashboard/DiagramHero";
import UploadModal from "../../components/dashboard/UploadModal";
import { btnGhost, btnPrimary, card } from "../../components/ui/styles";
import { formatDate } from "../../lib/format";
import { useDocuments } from "../../lib/hooks";
export default function OverviewPage() {
  const { docs, loading, error, reload } = useDocuments();
  const [open, setOpen] = useState(false);

  const totalCopies = docs.reduce((s, d) => s + d.delivery_count, 0);
  const totalLeaks = docs.reduce((s, d) => s + d.leak_count, 0);

  return (
    <>
     <DiagramHero
          shape="stack"
          eyebrow="Overview"
          title="Your master PDFs"
          description="Upload a master once. TraceMark maps its word geometry so every buyer copy can be traced back from a single leaked page."
        >
          <button className={btnPrimary} onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Upload Master PDF
          </button>
        </DiagramHero>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Master PDFs", value: docs.length, icon: FileText, tone: "text-accent" },
          { label: "Copies issued", value: totalCopies, icon: Users, tone: "text-emerald-400" },
          { label: "Leaks detected", value: totalLeaks, icon: AlertOctagon, tone: totalLeaks ? "text-red-500" : "text-muted" },
          { label: "Fingerprint slots", value: docs.reduce((s, d) => s + d.carrier_slots, 0), icon: Fingerprint, tone: "text-sky-400" },
        ].map((s) => (
          <div key={s.label} className={`${card} p-4`}>
            <div className="flex items-center justify-between">
              <span className="caption-5 text-muted">{s.label}</span>
              <s.icon className={`h-4 w-4 ${s.tone}`} />
            </div>
            <p className="heading-5 mt-2 tabular-nums">{loading ? "–" : s.value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      {error && !loading && <p className="body-6 mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-500">{error}</p>}

      {!loading && !error && docs.length === 0 && (
        <div className={`${card} flex flex-col items-center gap-3 px-6 py-12 text-center`}>
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent/15 text-accent">
            <FileText className="h-6 w-6" />
          </div>
          <h3 className="title-2">No master PDFs yet</h3>
          <p className="body-6 max-w-sm text-muted">Upload your first master PDF to start issuing fingerprinted copies and tracing leaks.</p>
          <button className={btnPrimary} onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Upload Master PDF
          </button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {docs.map((d, i) => (
          <article key={d.id} className={`${card} tm-fade-up flex flex-col p-4 transition hover:border-accent/40`} style={{ animationDelay: `${i * 60}ms` }}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent">
                <FileText className="h-5 w-5" />
              </div>
              {d.leak_count > 0 && (
                <span className="caption-4 rounded-full bg-red-500/15 px-2 py-1 text-red-500">
                  {d.leak_count} leak{d.leak_count > 1 ? "s" : ""} detected
                </span>
              )}
            </div>
            <h3 className="button-md line-clamp-2">{d.title}</h3>
            <p className="caption-5 mt-0.5 truncate text-muted">{d.original_filename}</p>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat label="Copies" value={d.delivery_count} />
              <Stat label="Leaks" value={d.leak_count} danger={d.leak_count > 0} />
              <Stat label="Pages" value={d.pages} />
            </div>

            <p className="caption-5 mt-4 line-clamp-2 text-muted">“{d.deterrence_text}”</p>
            <div className="caption-5 mt-3 flex items-center gap-1 text-muted">
              <CalendarDays className="h-3.5 w-3.5" /> Uploaded {formatDate(d.created_at)} · {d.carrier_slots} slots
            </div>

            <div className="mt-4 flex gap-2">
              <Link href={`/dashboard/issue?doc=${d.id}`} className={`${btnGhost} flex-1`}>
                <SendHorizontal className="h-4 w-4" /> Issue copy
              </Link>
              <Link href={`/dashboard/scanner?doc=${d.id}`} className={`${btnGhost} flex-1`}>
                <ScanSearch className="h-4 w-4" /> Scan leak
              </Link>
            </div>
          </article>
        ))}
      </div>

      <UploadModal open={open} onClose={() => setOpen(false)} onUploaded={() => reload()} />
    </>
  );
}

function Stat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="rounded-lg bg-panel2 py-2">
      <p className={`text-lg font-semibold tabular-nums ${danger ? "text-red-500" : ""}`}>{value}</p>
      <p className="caption-5 text-muted">{label}</p>
    </div>
  );
}
