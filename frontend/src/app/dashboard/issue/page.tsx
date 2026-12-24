"use client";

import { useAuth } from "@clerk/nextjs";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Mail,
  MessageCircle,
  PlayCircle,
  Plus,
  ShieldCheck,
  Terminal,
  Trash2,
  Webhook,
} from "lucide-react";
import Link from "next/link";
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
        headers: token ? { Authorization: `Bearer ${token}` } : {}, }); if (!res.ok) throw new Error("Failed to load API keys."); const data = await res.json(); setKeys(Array.isArray(data) ? data : data.keys ?? []); } catch { setKeys([]); } finally { setKeysLoading(false); } }, [getToken, isSignedIn]);  useEffect(() => { loadKeys(); }, [loadKeys]);  const webhookUrl = config?.webhook_url ?? `${API_URL}/api/webhooks/razorpay`;
  const selected = docs.find((d) => d.id === docId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!docId) return toast.error("Upload a master PDF first.");
    if (!buyerConsent) return toast.error("Please confirm buyer consent before issuing.");
    setBusy(true);
    try {
      const d = await api.issue({ document_id: docId, name, email, phone });
      setIssued(d);
      toast.success(`Fingerprinted copy #${d.id} generated for${d.buyer_name}.`);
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
      const res = await fetch(`${API_URL}/api/keys`, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
        headers: token ? { Authorization: `Bearer ${token}` } : {}, }); if (!res.ok) { const data = await res.json().catch(() => ({})); throw new Error(data?.detail || "Could not revoke API key."); } if (newlyCreatedKey?.id === id) setNewlyCreatedKey(null); toast.success("API key revoked."); await loadKeys(); } catch (err) { toast.error(err instanceof Error ? err.message : "Could not revoke API key."); } finally { setRevokingId(null); } };  const copy = async (text: string, what: string) => { (await copyText(text)) ? toast.success(`${what} copied.`) : toast.error("Clipboard unavailable.");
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
