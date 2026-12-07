"use client";

import {
  BadgeCheck,
  CalendarClock,
  CreditCard,
  FileSearch,
  Fingerprint,
  Hash,
  Loader2,
  Mail,
  Phone,
  RotateCcw,
  ShieldAlert,
  ShieldX,
  UploadCloud,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { DragEvent, Suspense, useEffect, useRef, useState } from "react";
import DiagramHero from "../../../components/dashboard/DiagramHero";
import { btnDanger, btnGhost, card, input, label } from "../../../components/ui/styles";
import { useToast } from "../../../components/ui/Toast";
import { api, BitCell, TraceResult } from "../../../lib/api";
import { formatDateTime, timeAgo } from "../../../lib/format";
import { useDocuments } from "../../../lib/hooks";

const STEPS = [
  "Extracting word geometry…",
  "Aligning lines against the master…",
  "Normalising gap ratios…",
  "Majority-voting repeated payloads…",
  "Validating CRC-8 checksum…",
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function ScannerPage() {
  return (
    <Suspense fallback={null}>
      <ScannerInner />
    </Suspense>
  );
}

function ScannerInner() {
  const toast = useToast();
  const params = useSearchParams();
  const { docs } = useDocuments();
  const fileRef = useRef<HTMLInputElement>(null);
  const [docId, setDocId] = useState("auto");
  const [phase, setPhase] = useState<"idle" | "scanning" | "done">("idle");
  const [drag, setDrag] = useState(false);
  const [fileName, setFileName] = useState("");
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<TraceResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    const wanted = params.get("doc");
    if (wanted) setDocId(wanted);
  }, [params]);

  useEffect(() => {
    if (phase !== "scanning") return;
    const id = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 420);
    return () => clearInterval(id);
  }, [phase]);

  const scan = async (file: File | undefined | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      toast.error("Please drop a PDF file.");
      return;
    }
    if (!docs.length) {
      toast.error("Upload a master PDF first — there is nothing to compare against.");
      return;
    }
    setFileName(file.name);
    setResult(null);
    setConfirming(false);
    setStep(0);
    setPhase("scanning");
    const [outcome] = await Promise.all([
      api.trace(file, docId).then(
        (r) => ({ r }),
        (e: unknown) => ({ e }),
      ),
      sleep(1800), // lets the scan animation play even though the decoder answers in milliseconds
    ]);
    if ("e" in outcome) {
      setPhase("idle");
      toast.error(outcome.e instanceof Error ? outcome.e.message : "Scan failed.");
      return;
    }
    setResult(outcome.r);
    setPhase("done");
    if (outcome.r.matched) toast.success(outcome.r.message);
    else toast.info(outcome.r.message);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    scan(e.dataTransfer.files?.[0]);
  };

  const reset = () => {
    setPhase("idle");
    setResult(null);
    setConfirming(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const revoke = async () => {
    if (!result?.buyer) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setRevoking(true);
    try {
      const r = await api.revoke(result.buyer.id);
      setResult({ ...result, buyer: r.delivery });
      toast.success(
        `${r.delivery.buyer_name}'s access has been revoked${r.webhook.status === "sent" ? " and the course/community webhook fired." : "."}`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not revoke access.");
    } finally {
      setRevoking(false);
      setConfirming(false);
    }
  };

  const matched = phase === "done" && result?.matched;

  return (
    <>
      <DiagramHero
        shape={matched ? "match" : "scanner"}
        scanning={phase === "scanning"}
        eyebrow="Leak scanner"
        title="Found it on Telegram? Drop it here."
        description="TraceMark compares the leaked file’s layout geometry with your master and names the buyer — typically in well under 3 seconds."
      />

      {phase !== "done" && (
        <section className={`${card} p-5 sm:p-6`}>
          <div className="mb-4 max-w-sm">
            <label className={label}>Compare against</label>
            <select className={input} value={docId} onChange={(e) => setDocId(e.target.value)} disabled={phase === "scanning"}>
              <option value="auto">Auto-detect master (all documents)</option>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            onClick={() => phase === "idle" && fileRef.current?.click()}
            className={`relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-6 text-center transition ${
              phase === "scanning"
                ? "border-amber-400/60 bg-amber-400/5"
                : drag
                  ? "cursor-copy border-accent bg-accent/10"
                  : "cursor-pointer border-line hover:border-accent/60 hover:bg-accent/5"
            }`}
          >
            {phase === "scanning" ? (
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 h-full">
                  <div
                    className="h-24 w-full bg-gradient-to-b from-transparent via-amber-400/25 to-transparent"
                    style={{ animation: "tm-scan 1.4s ease-in-out infinite alternate" }}
                  />
                </div>
                <Loader2 className="relative h-10 w-10 animate-spin text-amber-400" />
                <p className="relative mt-4 text-lg font-semibold">Scanning {fileName}</p>
                <p className="relative mt-1 h-5 font-mono text-sm text-amber-400">{STEPS[step]}</p>
                <div className="relative mt-5 h-1.5 w-64 overflow-hidden rounded-full bg-panel2">
                  <div className="h-full w-full animate-pulse rounded-full bg-amber-400/80" />
                </div>
              </>
            ) : (
              <>
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/15 text-accent">
                  <UploadCloud className="h-8 w-8" />
                </div>
                <p className="mt-4 text-lg font-semibold">Drag & drop the leaked PDF</p>
                <p className="mt-1 max-w-md text-sm text-muted">
                  Works on re-printed (“Print to PDF”) and re-uploaded copies — even a single leaked page can be enough.
                </p>
                <span className={`${btnGhost} mt-5`}>
                  <FileSearch className="h-4 w-4" /> Choose file
                </span>
              </>
            )}
            <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => scan(e.target.files?.[0])} />
          </div>
        </section>
      )}

      {phase === "done" && result && (
        <div className="tm-fade-up">
          {result.matched && result.buyer ? (
            <MatchCard result={result} confirming={confirming} revoking={revoking} onRevoke={revoke} onCancel={() => setConfirming(false)} />
          ) : (
            <NoMatchCard result={result} />
          )}
          <div className="mt-5 flex justify-center">
            <button className={btnGhost} onClick={reset}>
              <RotateCcw className="h-4 w-4" /> Scan another file
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ match card */
function MatchCard({
  result,
  confirming,
  revoking,
  onRevoke,
  onCancel,
}: {
  result: TraceResult;
  confirming: boolean;
  revoking: boolean;
  onRevoke: () => void;
  onCancel: () => void;
}) {
  const b = result.buyer!;
  const revoked = b.status === "REVOKED";
  return (
    <section className="overflow-hidden rounded-2xl border border-red-500/40 bg-panel shadow-[0_0_80px_-20px_rgba(239,68,68,0.45)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-500/25 bg-gradient-to-r from-red-500/15 via-red-500/5 to-transparent px-6 py-4">
        <div className="flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-red-500" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-red-500">Forensic match</p>
            <p className="text-xs text-muted">
              {result.uploaded_filename} · {result.document.title}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-line px-2.5 py-1 text-[11px] uppercase tracking-wide text-muted">
            via {result.method === "metadata" ? "metadata token" : "layout geometry"}
          </span>
          <span className="rounded-full bg-emerald-500 px-4 py-1.5 text-base font-bold tabular-nums text-white shadow-lg shadow-emerald-500/30">
            {result.confidence.toFixed(1)}% Match
          </span>
        </div>
      </div>

      <div className="grid gap-8 p-6 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">Leaked by</p>
          <h2 className="mt-1 flex flex-wrap items-center gap-3 text-3xl font-semibold tracking-tight">
            {b.buyer_name}
            <span
              className={`rounded-md px-2 py-1 text-xs font-semibold ${
                revoked ? "bg-red-500/15 text-red-500" : "bg-emerald-500/15 text-emerald-500"
              }`}
            >
              {b.status}
            </span>
          </h2>

          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <Field icon={Phone} label="Verified phone" value={b.buyer_phone} badge />
            <Field icon={Mail} label="Email" value={b.buyer_email} />
            <Field icon={CreditCard} label="Payment ID" value={b.payment_id ?? "—"} mono />
            <Field icon={CalendarClock} label="Download timestamp" value={formatDateTime(b.created_at)} sub={timeAgo(b.created_at)} />
            <Field icon={Hash} label="Delivery #" value={`#${b.id}`} mono />
            <Field icon={Fingerprint} label="Fingerprint" value={b.fingerprint_hex} mono />
          </dl>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {revoked ? (
              <div className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-500">
                <ShieldX className="h-4 w-4" /> Access revoked — downloads are blocked
              </div>
            ) : (
              <>
                <button
                  onClick={onRevoke}
                  disabled={revoking}
                  className={`${btnDanger} px-6 py-3 text-base`}
                  style={confirming ? undefined : { animation: "tm-pulse-ring 1.8s ease-out infinite" }}
                >
                  {revoking ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldX className="h-5 w-5" />}
                  {confirming ? `Confirm: revoke ${b.buyer_name.split(" ")[0]}` : "Revoke Access"}
                </button>
                {confirming && (
                  <button className={btnGhost} onClick={onCancel}>
                    Cancel
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <BitGrid cells={result.analysis.bit_breakdown} />
      </div>

      <AnalysisFooter result={result} />
    </section>
  );
}

function Field({
  icon: Icon,
  label: text,
  value,
  sub,
  mono,
  badge,
}: {
  icon: typeof Phone;
  label: string;
  value: string;
  sub?: string;
  mono?: boolean;
  badge?: boolean;
}) {
  return (
    <div className="rounded-xl border border-line bg-panel2 p-3.5">
      <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted">
        <Icon className="h-3.5 w-3.5" /> {text}
        {badge && (
          <span className="ml-auto flex items-center gap-1 text-emerald-500">
            <BadgeCheck className="h-3.5 w-3.5" /> verified
          </span>
        )}
      </dt>
      <dd className={`mt-1 break-all text-sm font-medium ${mono ? "font-mono" : ""}`}>{value}</dd>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

function BitGrid({ cells }: { cells: BitCell[] }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted">Bit-match breakdown</p>
      <p className="mt-0.5 text-xs text-muted">32-bit payload = 24-bit buyer id + 8-bit CRC. Each cell is a majority vote across all repeated copies.</p>
      <div className="mt-4 grid grid-cols-8 gap-1.5">
        {cells.map((c, i) => {
          const tone =
            c.bit === null
              ? "border-line bg-panel2 text-muted"
              : c.agreement >= 90
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-500"
                : c.agreement >= 65
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-500"
                  : "border-red-500/50 bg-red-500/15 text-red-500";
          return (
            <div
              key={c.position}
              title={`bit ${c.position} (${c.section}) · ${c.votes_0}× zero / ${c.votes_1}× one · ${c.agreement}% agreement`}
              className={`grid aspect-square place-items-center rounded-md border font-mono text-sm font-semibold ${tone} ${
                c.section === "crc" ? "ring-1 ring-accent/50" : ""
              }`}
              style={{ animation: `tm-bit-in .35s ${i * 18}ms ease-out both` }}
            >
              {c.bit ?? "·"}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-sm bg-emerald-500" /> ≥90% agreement
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-sm bg-amber-500" /> 65–90%
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-sm ring-1 ring-accent" /> CRC bits
        </span>
      </div>
    </div>
  );
}

function AnalysisFooter({ result }: { result: TraceResult }) {
  const a = result.analysis;
  const items = [
    ["Decoded in", `${a.elapsed_ms} ms`],
    ["Payload copies observed", a.copies_observed.toFixed(1)],
    ["Lines matched", `${a.lines_matched} (${a.line_coverage}%)`],
    ["Pages matched", `${a.pages_matched}/${a.pages_scanned}`],
    ["CRC-8", a.crc_ok ? "valid" : "n/a"],
  ];
  return (
    <div className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-5">
      {items.map(([k, v]) => (
        <div key={k} className="bg-panel px-4 py-3">
          <p className="text-[10px] uppercase tracking-wide text-muted">{k}</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">{v}</p>
        </div>
      ))}
    </div>
  );
}

function NoMatchCard({ result }: { result: TraceResult }) {
  return (
    <section className={`${card} overflow-hidden`}>
      <div className="p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-500/15 text-amber-500">
            <FileSearch className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-500">No buyer identified</p>
            <h2 className="mt-1 text-xl font-semibold">{result.message}</h2>
            <p className="mt-2 text-sm text-muted">
              {result.uploaded_filename} · compared against <b className="text-fg">{result.document.title}</b>. Only text-based copies can be traced —
              screenshots, OCR or retyped documents carry no layout fingerprint.
            </p>
          </div>
        </div>
        <div className="mt-6 max-w-md">
          <BitGrid cells={result.analysis.bit_breakdown} />
        </div>
      </div>
      <AnalysisFooter result={result} />
    </section>
  );
}
