"use client";

import { useAuth } from "@clerk/nextjs";
4544import { WarningIcon as AlertTriangle, CheckCircleIcon as CheckCircle2, CopyIcon as Copy, DownloadSimpleIcon as Download, KeyIcon as KeyRound, DotsThreeIcon as Loader2, EnvelopeIcon as Mail, ChatCircleIcon as MessageCircle, PlayCircleIcon as PlayCircle, PlusIcon as Plus, ShieldCheckIcon as ShieldCheck, TerminalWindowIcon as Terminal, TrashIcon as Trash2, WebhooksLogoIcon as Webhook } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import DiagramHero from "../../../components/dashboard/DiagramHero";
import { btnGhost, btnPrimary, card, input, label } from "../../../components/ui/styles";
import { useToast } from "../../../components/ui/Toast";
import { api, API_URL, Delivery, SimulateResult, triggerDownload, WebhookConfig } from "../../../lib/api";
import { copyText, formatDateTime } from "../../../lib/format";
import { useDocuments } from "../../../lib/hooks";

interface ApiKeyItem {
  id: string;
  name: string;
  key_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

interface CreatedApiKey extends ApiKeyItem {
  raw_key: string;
}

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
  const { getToken, isSignedIn } = useAuth();
  const { docs, loading, reload } = useDocuments();
  const [docId, setDocId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [buyerConsent, setBuyerConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<Delivery | null>(null);
  const [config, setConfig] = useState<WebhookConfig | null>(null);
  const [simBusy, setSimBusy] = useState(false);
  const [sim, setSim] = useState<SimulateResult | null>(null);

  // Developer API Keys state
  const [keyLabel, setKeyLabel] = useState("");
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [keysLoading, setKeysLoading] = useState(true);
  const [creatingKey, setCreatingKey] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<CreatedApiKey | null>(null);

  useEffect(() => {
    api.webhookConfig().then(setConfig).catch(() => setConfig(null));
  }, []);

  useEffect(() => {
    if (!docs.length) return;
    const wanted = params.get("doc");
    setDocId((cur) => cur || (wanted && docs.some((d) => d.id === wanted) ? wanted : docs[0].id));
  }, [docs, params]);

  const loadKeys = useCallback(async () => {
    if (!isSignedIn) {
      setKeysLoading(false);
      return;
    }
    setKeysLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/keys`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to load API keys.");
      const data = await res.json();
      setKeys(Array.isArray(data) ? data : data.keys ?? []);
    } catch {
      setKeys([]);
    } finally {
      setKeysLoading(false);
    }
  }, [getToken, isSignedIn]);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const webhookUrl = config?.webhook_url ?? `${API_URL}/api/webhooks/razorpay`;
  const selected = docs.find((d) => d.id === docId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!docId) return toast.error("Upload a master PDF first.");
    if (!buyerConsent) return toast.error("Please confirm buyer consent before issuing.");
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

  const createApiKey = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/keys`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ name: keyLabel.trim() || "Default Key" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || "Could not create API key.");
      setNewlyCreatedKey(data);
      setKeyLabel("");
      toast.success("API key created. Copy it now — it won't be shown again.");
      await loadKeys();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create API key.");
    } finally {
      setCreatingKey(false);
    }
  };

  const revokeApiKey = async (id: string) => {
    setRevokingId(id);
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/keys/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail || "Could not revoke API key.");
      }
      if (newlyCreatedKey?.id === id) setNewlyCreatedKey(null);
      toast.success("API key revoked.");
      await loadKeys();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not revoke API key.");
    } finally {
      setRevokingId(null);
    }
  };

  const copy = async (text: string, what: string) => {
    (await copyText(text)) ? toast.success(`${what} copied.`) : toast.error("Clipboard unavailable.");
  };

  const noteSnippet = JSON.stringify({ notes: { name: "Buyer name", document_id: docId || "<MASTER_DOCUMENT_ID>" } }, null, 2);

  const curlSnippet = `curl -X POST "${API_URL}/api/v1/issue" \\
  -H "Authorization: Bearer ${newlyCreatedKey?.raw_key ?? "tm_live_your_api_key_here"}" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(
    {
      document_id: docId || "<MASTER_DOCUMENT_ID>",
      buyer_name: "Asha Verma",
      buyer_phone: "+919811122233",
      buyer_email: "asha@example.com",
    },
    null,
    2
  )}'`;

  return (
    <>
      <DiagramHero
        shape="distribution"
        eyebrow="Issue & integrations"
        title="One master. A unique copy per buyer."
        description="Issue copies by hand, or let the Razorpay webhook generate and deliver them the moment a payment is captured."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---------------------------------------------------------- manual issue */}
        <section className={`${card} p-6`}>
          <h2 className="button-md flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" /> Issue Fingerprinted Copy
          </h2>
          <p className="body-6 mt-1 text-muted">Generates the unique PDF immediately and downloads it — perfect for testing.</p>

          <form onSubmit={submit} className="mt-4 space-y-4">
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
              {busy ? <Loader2 className="h-4 w-4 animate-pulse" /> : <Download className="h-4 w-4" />}
              {busy ? "Embedding fingerprint…" : "Generate & download"}
            </button>
          </form>

          {issued && (
            <div className="body-6 mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="flex items-center gap-2 font-medium text-emerald-500">
                <CheckCircle2 className="h-4 w-4" /> Copy #{issued.id} issued to {issued.buyer_name}
              </p>
              <dl className="caption-5 mt-2 grid grid-cols-[110px_1fr] gap-y-1">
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
          <h2 className="button-md flex items-center gap-2">
            <Webhook className="h-4 w-4 text-accent" /> Razorpay Webhook Setup
          </h2>
          <p className="body-6 mt-1 text-muted">Fully automatic delivery on every captured payment.</p>

          <label className={`${label} mt-4`}>Webhook URL</label>
          <div className="flex gap-2">
            <input readOnly className={`${input} font-mono text-xs`} value={webhookUrl} onFocus={(e) => e.currentTarget.select()} />
            <button className={btnGhost} onClick={() => copy(webhookUrl, "Webhook URL")} aria-label="Copy webhook URL">
              <Copy className="h-4 w-4" />
            </button>
          </div>
          {webhookUrl.includes("localhost") && (
            <p className="caption-5 mt-2 text-amber-500">
              Razorpay cannot reach localhost — expose it with a tunnel (e.g. <code className="font-mono">ngrok http 8000</code>) or deploy the backend.
            </p>
          )}

          <ol className="body-6 mt-4 space-y-2 text-muted">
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
            <pre className="caption-5 overflow-x-auto rounded-lg bg-surface p-3 pr-10 font-mono text-muted">{noteSnippet}</pre>
            <button className="absolute right-2 top-2 text-muted hover:text-fg" onClick={() => copy(noteSnippet, "Notes snippet")} aria-label="Copy snippet">
              <Copy className="h-4 w-4" />
            </button>
          </div>

          <div className="caption-5 mt-4 flex flex-wrap gap-2">
            <Chip ok={!!config?.signature_secret_configured} text="Signature secret" />
            <Chip ok={!!config?.email_configured} text="Email (Resend)" icon={<Mail className="h-3 w-3" />} />
            <Chip ok={!!config?.whatsapp_configured} text="WhatsApp Cloud" icon={<MessageCircle className="h-3 w-3" />} />
            <Chip ok={!!config?.revoke_webhook_configured} text="Revoke hook" />
          </div>

          <div className="mt-4 rounded-xl border border-dashed border-accent/40 bg-accent/5 p-4">
            <p className="body-5">Test the full flow instantly</p>
            <p className="caption-5 mt-1 text-muted">
              Builds a signed <code className="font-mono">payment.captured</code> event for{" "}
              <b className="text-fg">{selected?.title ?? "your master"}</b>, verifies the signature and generates the buyer’s copy — exactly like production.
            </p>
            <button className={`${btnPrimary} mt-3`} onClick={simulate} disabled={simBusy || !docs.length || config?.simulation_enabled === false}>
              {simBusy ? <Loader2 className="h-4 w-4 animate-pulse" /> : <PlayCircle className="h-4 w-4" />}
              Simulate Razorpay Payment
            </button>
            {sim && (
              <div className="caption-5 mt-4 space-y-1 rounded-lg bg-surface p-3">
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

      {/* ---------------------------------------------------------- developer api keys */}
      <section className={`${card} mt-4 p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="button-md flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-accent" /> Developer API Keys
            </h2>
            <p className="body-6 mt-1 text-muted">
              Generate secret keys (<code className="caption-5 font-mono text-fg">tm_live_…</code>) to issue fingerprinted copies programmatically from your own checkout or backend.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          {/* Left column: Create + Active keys */}
          <div>
            <form onSubmit={createApiKey} className="flex flex-col gap-2 sm:flex-row">
              <input
                className={`${input} flex-1`}
                value={keyLabel}
                onChange={(e) => setKeyLabel(e.target.value)}
                placeholder="Key label (e.g. Production Checkout, Gumroad Bridge)"
                maxLength={64}
              />
              <button type="submit" className={`${btnPrimary} shrink-0`} disabled={creatingKey || !isSignedIn}>
                {creatingKey ? <Loader2 className="h-4 w-4 animate-pulse" /> : <Plus className="h-4 w-4" />}
                {creatingKey ? "Creating…" : "Create API Key"}
              </button>
            </form>

            {newlyCreatedKey && (
              <div className="caption-5 mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                <p className="flex items-center gap-1 font-medium text-amber-400">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Copy your secret key now — for security, it will never be shown again.
                </p>
                <div className="mt-2 flex gap-2">
                  <input
                    readOnly
                    className={`${input} font-mono text-xs`}
                    value={newlyCreatedKey.raw_key}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => copy(newlyCreatedKey.raw_key, "API key")}
                    aria-label="Copy new API key"
                  >
                    <Copy className="h-4 w-4" /> Copy
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className={label}>Active Keys ({keys.length})</span>
              </div>

              {keysLoading ? (
                <div className="caption-5 mt-2 flex items-center gap-2 rounded-xl border border-line bg-surface p-4 text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-pulse" /> Loading active keys…
                </div>
              ) : keys.length === 0 ? (
                <div className="caption-5 mt-2 rounded-xl border border-dashed border-line p-4 text-muted">
                  No active API keys yet. Create one above to authenticate <code className="font-mono text-fg">POST /api/v1/issue</code> requests.
                </div>
              ) : (
                <div className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                  {keys.map((k) => (
                    <div key={k.id} className="caption-5 flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-fg">{k.name || "Untitled Key"}</p>
                        <div className="caption-5 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted">
                          <code className="font-mono text-fg">{k.key_prefix}…</code>
                          <span>Created {formatDateTime(k.created_at)}</span>
                          <span>Last used: {k.last_used_at ? formatDateTime(k.last_used_at) : "Never"}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => revokeApiKey(k.id)}
                        disabled={revokingId === k.id}
                        className={`${btnGhost} shrink-0 text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300`}
                        aria-label={`Revoke ${k.name}`}
                      >
                        {revokingId === k.id ? <Loader2 className="h-3.5 w-3.5 animate-pulse" /> : <Trash2 className="h-3.5 w-3.5" />}
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right column: cURL example */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between">
              <span className={`${label} flex items-center gap-1`}>
                <Terminal className="h-3.5 w-3.5 text-accent" /> Quickstart — Issue via API
              </span>
              <button
                type="button"
                className="caption-5 inline-flex items-center gap-1 text-muted hover:text-fg"
                onClick={() => copy(curlSnippet, "cURL example")}
              >
                <Copy className="h-3.5 w-3.5" /> Copy cURL
              </button>
            </div>
            <div className="relative mt-1 flex-1">
              <pre className="caption-5 h-full overflow-x-auto rounded-xl border border-line bg-surface p-4 pr-10 font-mono text-muted">
                {curlSnippet}
              </pre>
              <button
                type="button"
                className="absolute right-2.5 top-2.5 text-muted hover:text-fg"
                onClick={() => copy(curlSnippet, "cURL example")}
                aria-label="Copy cURL example"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Chip({ ok, text, icon }: { ok: boolean; text: string; icon?: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 ${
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
