"use client";

import { FileArrowUpIcon as FileUp, DotsThreeIcon as Loader2, XIcon as X } from "@phosphor-icons/react";
import { DragEvent, useRef, useState } from "react";
import { api, MasterDoc } from "../../lib/api";
import { btnGhost, btnPrimary, input, label } from "../ui/styles";
import { useToast } from "../ui/Toast";

export const DEFAULT_FOOTER =
  "Forensically fingerprinted to this account. Unauthorized sharing results in immediate batch termination.";

export default function UploadModal({
  open,
  onClose,
  onUploaded,
}: {
  open: boolean;
  onClose: () => void;
  onUploaded: (doc: MasterDoc) => void;
}) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [footer, setFooter] = useState(DEFAULT_FOOTER);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  if (!open) return null;

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf") && f.type !== "application/pdf") {
      toast.error("Please choose a PDF file.");
      return;
    }
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.pdf$/i, ""));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    pick(e.dataTransfer.files?.[0]);
  };

  const submit = async () => {
    if (!file) {
      toast.error("Choose a master PDF first.");
      return;
    }
    setBusy(true);
    try {
      const doc = await api.uploadDocument(file, title, footer);
      toast.success(`“${doc.title}” analysed: ${doc.pages} pages, ${doc.carrier_slots} fingerprint slots.`);
      onUploaded(doc);
      setFile(null);
      setTitle("");
      setFooter(DEFAULT_FOOTER);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => !busy && onClose()}>
      <div
        className="w-full max-w-lg rounded-2xl border border-line bg-panel p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "tm-toast-in .2s ease-out both" }}
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="title-2">Upload Master PDF</h2>
            <p className="body-6 mt-1 text-muted">Upload once. Every buyer gets a unique, invisibly fingerprinted copy.</p>
          </div>
          <button onClick={onClose} disabled={busy} className="text-muted hover:text-fg" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
          className={`mb-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
            drag ? "border-accent bg-accent/10" : "border-line hover:border-accent/50"
          }`}
        >
          <FileUp className="h-6 w-6 text-accent" />
          {file ? (
            <p className="body-5">
              {file.name} <span className="text-muted">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
            </p>
          ) : (
            <p className="body-6 text-muted">
              <span className="font-medium text-fg">Drop your PDF here</span> or click to browse
            </p>
          )}
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </div>

        <div className="space-y-4">
          <div>
            <label className={label}>Title</label>
            <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. JEE Advanced 2026 — Physics Notes" />
          </div>
          <div>
            <label className={label}>Deterrence footer (printed on every page)</label>
            <textarea
              className={`${input} min-h-[84px] resize-y`}
              value={footer}
              onChange={(e) => setFooter(e.target.value)}
              maxLength={300}
            />
            <p className="caption-5 mt-1 text-muted">Shown in small grey type. The buyer’s name is never printed — it lives in the layout geometry.</p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button className={btnGhost} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className={btnPrimary} onClick={submit} disabled={busy || !file}>
            {busy && <Loader2 className="h-4 w-4 animate-pulse" />}
            {busy ? "Analysing layout…" : "Upload & analyse"}
          </button>
        </div>
      </div>
    </div>
  );
}
