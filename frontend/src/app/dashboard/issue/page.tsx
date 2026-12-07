"use client";

import { CheckCircle2, Copy, Download, Loader2, Mail, MessageCircle, PlayCircle, ShieldCheck, Webhook } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import DiagramHero from "../../../components/dashboard/DiagramHero";
import { btnGhost, btnPrimary, card, input, label } from "../../../components/ui/styles";
import { useToast } from "../../../components/ui/Toast";
import { api, API_URL, Delivery, SimulateResult, triggerDownload, WebhookConfig } from "../../../lib/api";
import { copyText, formatDateTime } from "../../../lib/format";
import { useDocuments } from "../../../lib/hooks";

export default function IssuePage() {
  return (
    <Suspense fallback={null}>
      <IssueInner />
    </Suspense>
  );
}

function IssueInner() {
  const toast = useToast();
  const params = useSearchParams();
  const { docs, loading, reload } = useDocuments();
  const [docId, setDocId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<Delivery | null>(null);
  const [config, setConfig] = useState<WebhookConfig | null>(null);
  const [simBusy, setSimBusy] = useState(false);
  const [sim, setSim] = useState<SimulateResult | null>(null);

  useEffect(() => {
    api.webhookConfig().then(setConfig).catch(() => setConfig(null));
  }, []);

  useEffect(() => {
    if (!docs.length) return;
    const wanted = params.get("doc");
    setDocId((cur) => cur || (wanted && docs.some((d) => d.id === wanted) ? wanted : docs[0].id));
  }, [docs, params]);

  const webhookUrl = config?.webhook_url ?? `${API_URL}/api/webhooks/razorpay`;
  const selected = docs.find((d) => d.id === docId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!docId) return toast.error("Upload a master PDF first.");
    setBusy(true);
    try {
      const d = await api.issue({ document_id: docId, name, email, phone });
      setIssued(d);
      toast.success(`Fingerprinted copy #${d.id} generated for ${d.buyer_name}.`);
      triggerDownload(d.download_url);
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not issue the copy.");
    } finally {
      setBusy(false);
    }
  };

  const simulate = async () => {
    if (!docId) return toast.error("Upload a master PDF first.");
    setSimBusy(true);
    try {
      const r = await api.simulate({
        document_id: docId,
        name: name || "Simulated Buyer",
        email: email || "buyer@example.com",
        phone: phone || "+919876543210",
      });
      setSim(r);
      toast.success(`Razorpay payment ${r.payment_id} processed → copy #${r.delivery_id} generated.`);
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setSimBusy(false);
    }
  };

  const copy = async (text: string, what: string) => {
    (await copyText(text)) ? toast.success(`${what} copied.`) : toast.error("Clipboard unavailable.");
  };

  const noteSnippet = JSON.stringify({ notes: { name: "Buyer name", document_id: docId || "<MASTER_DOCUMENT_ID>" } }, null, 2);

  return (
    <>
      <DiagramHero
        shape="distribution"
        eyebrow="Issue & integrations"
        title="One master. A unique copy per buyer."
        description="Issue copies by hand, or let the Razorpay webhook generate and deliver them the moment a payment is captured."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ---------------------------------------------------------- manual issue */}
        <section className={`${card} p-6`}>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <ShieldCheck className="h-4 w-4 text-accent" /> Issue Fingerprinted Copy
          </h2>
          <p className="mt-1 text-sm text-muted">Generates the unique PDF immediately and downloads it — perfect for testing.</p>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label className={label}>Master PDF</label>
              <select className={input} value={docId} onChange={(e) => setDocId(e.target.value)} disabled={loading || !docs.length}>
                {!docs.length && <option value="">{loading ? "Loading…" : "No master PDFs uploaded yet"}</option>}
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={label}>Buyer name</label>
                <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Asha Verma" required />
              </div>
              <div>
                <label className={label}>Verified phone</label>
                <input className={input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98111 22233" required minLength={6} />
              </div>
            </div>
            <div>
              <label className={label}>Email</label>
              <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="asha@example.com" required />
            </div>
            <button type="submit" className={`${btnPrimary} w-full`} disabled={busy || !docs.length}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {busy ? "Embedding fingerprint…" : "Generate & download"}
            </button>
          </form>

          {issued && (
            <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
              <p className="flex items-center gap-2 font-medium text-emerald-500">
                <CheckCircle2 className="h-4 w-4" /> Copy #{issued.id} issued to {issued.buyer_name}
              </p>
              <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1 text-xs">
                <dt className="text-muted">Fingerprint</dt>
                <dd className="font-mono">{issued.fingerprint_hex}</dd>
                <dt className="text-muted">Issued</dt>
                <dd>{formatDateTime(issued.created_at)}</dd>
              </dl>
              <div className="mt-3 flex gap-2">
                <button className={btnGhost} onClick={() => triggerDownload(issued.download_url)}>
                  <Download className="h-4 w-4" /> Download again
                </button>
                <button className={btnGhost} onClick={() => copy(issued.download_url, "Download link")}>
                  <Copy className="h-4 w-4" /> Copy link
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ---------------------------------------------------------- razorpay */}
        <section className={`${card} p-6`}>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Webhook className="h-4 w-4 text-accent" /> Razorpay Webhook Setup
          </h2>
          <p className="mt-1 text-sm text-muted">Fully automatic delivery on every captured payment.</p>

          <label className={`${label} mt-5`}>Webhook URL</label>
          <div className="flex gap-2">
            <input readOnly className={`${input} font-mono text-xs`} value={webhookUrl} onFocus={(e) => e.currentTarget.select()} />
            <button className={btnGhost} onClick={() => copy(webhookUrl, "Webhook URL")} aria-label="Copy webhook URL">
              <Copy className="h-4 w-4" />
            </button>
          </div>
          {webhookUrl.includes("localhost") && (
            <p className="mt-2 text-xs text-amber-500">
              Razorpay cannot reach localhost — expose it with a tunnel (e.g. <code className="font-mono">ngrok http 8000</code>) or deploy the backend.
            </p>
          )}

          <ol className="mt-4 space-y-2 text-sm text-muted">
            <li>
              <b className="text-fg">1.</b> Razorpay Dashboard → Settings → Webhooks → <i>Add new webhook</i>.
            </li>
            <li>
              <b className="text-fg">2.</b> Paste the URL above, enable the <code className="font-mono text-fg">payment.captured</code> event.
            </li>
            <li>
              <b className="text-fg">3.</b> Set a secret and put it in <code className="font-mono text-fg">RAZORPAY_WEBHOOK_SECRET</code> (backend <code className="font-mono">.env</code>).
            </li>
            <li>
              <b className="text-fg">4.</b> Pass the buyer name and master id in the order/payment-link <code className="font-mono text-fg">notes</code>:
            </li>
          </ol>
          <div className="relative mt-2">
            <pre className="overflow-x-auto rounded-lg bg-surface p-3 pr-10 font-mono text-[11px] leading-relaxed text-muted">{noteSnippet}</pre>
            <button className="absolute right-2 top-2 text-muted hover:text-fg" onClick={() => copy(noteSnippet, "Notes snippet")} aria-label="Copy snippet">
              <Copy className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <Chip ok={!!config?.signature_secret_configured} text="Signature secret" />
            <Chip ok={!!config?.email_configured} text="Email (Resend)" icon={<Mail className="h-3 w-3" />} />
            <Chip ok={!!config?.whatsapp_configured} text="WhatsApp Cloud" icon={<MessageCircle className="h-3 w-3" />} />
            <Chip ok={!!config?.revoke_webhook_configured} text="Revoke hook" />
          </div>

          <div className="mt-5 rounded-xl border border-dashed border-accent/40 bg-accent/5 p-4">
            <p className="text-sm font-medium">Test the full flow instantly</p>
            <p className="mt-1 text-xs text-muted">
              Builds a signed <code className="font-mono">payment.captured</code> event for{" "}
              <b className="text-fg">{selected?.title ?? "your master"}</b>, verifies the signature and generates the buyer’s copy — exactly like production.
            </p>
            <button className={`${btnPrimary} mt-3`} onClick={simulate} disabled={simBusy || !docs.length || config?.simulation_enabled === false}>
              {simBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
              Simulate Razorpay Payment
            </button>
            {sim && (
              <div className="mt-4 space-y-1 rounded-lg bg-surface p-3 text-xs">
                <Row k="Payment" v={sim.payment_id} mono />
                <Row k="Signature" v={`${sim.signature.slice(0, 22)}…`} mono />
                <Row k="Status" v={sim.status} />
                <Row k="Buyer" v={sim.delivery ? `${sim.delivery.buyer_name} · ${sim.delivery.buyer_phone}` : "—"} />
                <Row k="Fingerprint" v={sim.delivery?.fingerprint_hex ?? "—"} mono />
                {sim.download_url && (
                  <button className={`${btnGhost} mt-2`} onClick={() => triggerDownload(sim.download_url!)}>
                    <Download className="h-4 w-4" /> Download buyer copy
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function Chip({ ok, text, icon }: { ok: boolean; text: string; icon?: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
        ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500" : "border-line text-muted"
      }`}
    >
      {icon}
      {text}: {ok ? "on" : "off"}
    </span>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted">{k}</span>
      <span className={`truncate text-right ${mono ? "font-mono" : ""}`}>{v}</span>
    </div>
  );
}
