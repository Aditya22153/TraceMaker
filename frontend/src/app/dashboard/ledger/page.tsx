"use client";

import { Download, Loader2, RefreshCw, Search, ShieldX } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import DiagramHero from "../../../components/dashboard/DiagramHero";
import { btnDangerGhost, btnGhost, card, input } from "../../../components/ui/styles";
import { useToast } from "../../../components/ui/Toast";
import { api, Delivery, triggerDownload } from "../../../lib/api";
import { formatDateTime } from "../../../lib/format";
import { useDocuments } from "../../../lib/hooks";

export default function LedgerPage() {
  const toast = useToast();
  const { docs } = useDocuments();
  const [rows, setRows] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [docId, setDocId] = useState("");
  const [pendingRevoke, setPendingRevoke] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api.deliveries({ search: search.trim(), status, document_id: docId }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the ledger.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, docId]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const revoke = async (d: Delivery) => {
    if (pendingRevoke !== d.id) {
      setPendingRevoke(d.id);
      setTimeout(() => setPendingRevoke((cur) => (cur === d.id ? null : cur)), 4000);
      return;
    }
    setBusyId(d.id);
    try {
      const r = await api.revoke(d.id);
      setRows((list) => list.map((x) => (x.id === d.id ? r.delivery : x)));
      toast.success(`${d.buyer_name} revoked${r.webhook.status === "sent" ? " — community webhook fired." : "."}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Revoke failed.");
    } finally {
      setBusyId(null);
      setPendingRevoke(null);
    }
  };

  const active = rows.filter((r) => r.status === "ACTIVE").length;

  return (
    <>
      <DiagramHero
        shape="ledger"
        eyebrow="Buyer ledger"
        title="Every copy, accounted for"
        description="Each row is a unique fingerprint. Search by name, phone, payment id or fingerprint — and cut off a leaker with one click."
      />

      <section className={`${card} p-4 sm:p-5`}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className={`${input} pl-9`} placeholder="Search name, email, phone, payment, fingerprint…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className={`${input} !w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="REVOKED">Revoked</option>
          </select>
          <select className={`${input} !w-auto max-w-[220px]`} value={docId} onChange={(e) => setDocId(e.target.value)}>
            <option value="">All documents</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <button className={btnGhost} onClick={load} aria-label="Refresh">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-panel2 text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">Buyer</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Document</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 font-medium">Issued</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((d) => (
                <tr key={d.id} className="transition hover:bg-panel2/60">
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {d.id}
                    <div className="text-[10px]">{d.fingerprint_hex}</div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{d.buyer_name}</p>
                    <p className="text-xs text-muted">{d.buyer_email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{d.buyer_phone}</td>
                  <td className="max-w-[180px] truncate px-4 py-3 text-xs">{d.document_title}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{d.payment_id ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{formatDateTime(d.created_at)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                        d.status === "ACTIVE" ? "bg-emerald-500/15 text-emerald-500" : "bg-red-500/15 text-red-500"
                      }`}
                    >
                      {d.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        className={`${btnGhost} !px-2.5 !py-1.5`}
                        disabled={d.status === "REVOKED"}
                        onClick={() => triggerDownload(d.download_url)}
                        title={d.status === "REVOKED" ? "Revoked copies cannot be downloaded" : "Download this buyer’s copy"}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      {d.status === "ACTIVE" && (
                        <button className={`${btnDangerGhost} !px-2.5 !py-1.5 text-xs`} onClick={() => revoke(d)} disabled={busyId === d.id}>
                          {busyId === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldX className="h-4 w-4" />}
                          {pendingRevoke === d.id ? "Confirm?" : "Revoke"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={8} className="px-4 py-14 text-center text-sm text-muted">
                    {loading ? "Loading ledger…" : "No copies match. Issue one from “Issue & Integrations”."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          {rows.length} copies · {active} active · {rows.length - active} revoked
        </p>
      </section>
    </>
  );
}
