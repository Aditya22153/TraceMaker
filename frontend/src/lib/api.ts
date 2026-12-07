export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface MasterDoc {
  id: string;
  title: string;
  original_filename: string;
  deterrence_text: string;
  created_at: string;
  delivery_count: number;
  leak_count: number;
  pages: number;
  carrier_slots: number;
  eligible_lines: number;
}

export interface Delivery {
  id: number;
  document_id: string;
  document_title: string | null;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  payment_id: string | null;
  fingerprint_hex: string;
  status: "ACTIVE" | "REVOKED";
  created_at: string;
  download_url: string;
}

export interface BitCell {
  position: number;
  bit: number | null;
  votes_0: number;
  votes_1: number;
  agreement: number;
  section: "id" | "crc";
}

export interface TraceAnalysis {
  bit_breakdown: BitCell[];
  bits: string;
  bits_covered: number;
  crc_ok: boolean;
  votes_total: number;
  copies_observed: number;
  lines_matched: number;
  line_coverage: number;
  pages_matched: number;
  pages_scanned: number;
  slots_measured: number;
  elapsed_ms: number;
  raw_agreement: number;
  metadata_delivery_id: number | null;
}

export interface TraceResult {
  scan_id: string;
  matched: boolean;
  method: "layout" | "metadata" | null;
  confidence: number;
  message: string;
  scanned_at: string;
  uploaded_filename: string;
  document: { id: string; title: string };
  buyer: Delivery | null;
  analysis: TraceAnalysis;
}

export interface WebhookConfig {
  webhook_url: string;
  signature_secret_configured: boolean;
  simulation_enabled: boolean;
  email_configured: boolean;
  whatsapp_configured: boolean;
  revoke_webhook_configured: boolean;
}

export interface SimulateResult {
  status: string;
  delivery_id?: number;
  download_url?: string;
  payment_id: string;
  signature: string;
  delivery: Delivery | null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: "no-store", ...init });
  } catch {
    throw new ApiError(`Cannot reach the TraceMark API at ${API_URL}. Is the backend running?`, 0);
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      /* ignore non-JSON error bodies */
    }
    throw new ApiError(detail, res.status);
  }
  return (await res.json()) as T;
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  health: () => request<{ ok: boolean }>("/api/health"),
  documents: () => request<MasterDoc[]>("/api/documents"),
  uploadDocument: (file: File, title: string, deterrenceText: string) => {
    const form = new FormData();
    form.append("file", file);
    if (title.trim()) form.append("title", title.trim());
    if (deterrenceText.trim()) form.append("deterrence_text", deterrenceText.trim());
    return request<MasterDoc>("/api/documents/upload", { method: "POST", body: form });
  },
  deliveries: (params: { search?: string; status?: string; document_id?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.status) q.set("status", params.status);
    if (params.document_id) q.set("document_id", params.document_id);
    const qs = q.toString();
    return request<Delivery[]>(`/api/deliveries${qs ? `?${qs}` : ""}`);
  },
  issue: (body: { document_id: string; name: string; email: string; phone: string }) =>
    request<Delivery>("/api/deliveries/issue", json(body)),
  revoke: (id: number) =>
    request<{ delivery: Delivery; webhook: { status: string; reason?: string } }>(`/api/deliveries/${id}/revoke`, {
      method: "POST",
    }),
  trace: (file: File, documentId: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("document_id", documentId || "auto");
    return request<TraceResult>("/api/scans/trace", { method: "POST", body: form });
  },
  webhookConfig: () => request<WebhookConfig>("/api/webhooks/config"),
  simulate: (body: { document_id?: string; name: string; email: string; phone: string }) =>
    request<SimulateResult>("/api/webhooks/razorpay/simulate", json(body)),
};

/** Triggers a browser download of a (cross-origin) URL without navigating away. */
export function triggerDownload(url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
