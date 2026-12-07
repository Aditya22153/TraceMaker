# TraceMark

Invisible forensic fingerprinting for PDFs. Upload a master once, issue a uniquely fingerprinted copy to every buyer,
and trace any leaked copy back to the buyer — name, verified phone, email, payment id and download timestamp.

```
tracemark/
├── README.md
├── backend/                      # FastAPI + PyMuPDF + SQLAlchemy
│   ├── main.py                   # app, CORS, error handlers, /api/health
│   ├── config.py                 # env settings
│   ├── database.py               # SQLite default, DATABASE_URL switches to Neon/PostgreSQL
│   ├── models.py                 # master_documents, buyers_deliveries, leak_scans (+ webhook_events)
│   ├── schemas.py                # pydantic request models + serialisers
│   ├── requirements.txt
│   ├── .env.example
│   ├── test_forensics.py         # standalone self-test (no server needed)
│   ├── forensics/
│   │   ├── payload.py            # 24-bit id + 8-bit CRC, encrypted metadata token
│   │   ├── layout.py             # line/word geometry + reference map builder
│   │   ├── encoder.py            # micro-shift injection, footer, metadata fallback
│   │   └── decoder.py            # alignment, gap-ratio measurement, majority vote, CRC
│   ├── services/
│   │   ├── deliveries.py         # issue + self-verify a fingerprinted copy
│   │   └── notify.py             # notify_buyer() (Resend / WhatsApp Cloud) + revoke webhook
│   └── routes/
│       ├── documents.py          # POST /api/documents/upload, GET /api/documents
│       ├── deliveries.py         # issue, ledger, download, revoke
│       ├── webhooks.py           # Razorpay webhook + simulate
│       └── scans.py              # POST /api/scans/trace
└── frontend/                     # Next.js (App Router) + Tailwind + lucide-react + three.js
    ├── package.json  tsconfig.json  next.config.ts  postcss.config.mjs  .env.example
    └── src/
        ├── app/                  # landing (scroll-driven particles) + /dashboard/{,issue,scanner,ledger}
        ├── components/
        │   ├── particles/        # engine.ts (three.js), shapes.ts (diagrams), ParticleViews.tsx
        │   ├── dashboard/        # shell, diagram hero, upload modal
        │   └── ui/               # toast, shared styles
        └── lib/                  # api client, helpers
```

## How the fingerprint works

* Payload = `delivery_id` (24 bit) + CRC-8 (8 bit) = 32 bit. It is stored in `buyers_deliveries.fingerprint_hex`.
* On upload, every line with ≥ 6 words is recorded (`reference_map_json`). Each eligible line has 2–3 *carrier words*
  (never adjacent, never the first/last word).
* For every carrier word the original is removed (true PDF redaction, so text extraction never sees duplicates) and
  redrawn in the same font/size/colour shifted by **+0.35 pt (bit 1)** or **−0.35 pt (bit 0)**.
  The 32 bits repeat through the whole document, so a single page already contains several copies.
* The decoder rebuilds lines from word geometry, aligns them to the master by text, measures every carrier gap relative
  to the master gap *after normalising for scale* (so margin offsets and uniform scaling cancel out), majority-votes each
  bit across all copies, validates the CRC and reports confidence = share of votes agreeing with the decoded payload.
* A secondary, encrypted + authenticated token is stored in the PDF metadata (`TraceMarkToken`) as a fast check. It is
  removed by re-printing, the layout fingerprint is not.

**Limits (be honest with your customers):** the fingerprint lives in *text positions*. It survives re-saving,
re-uploading and vector “Print to PDF” re-exports. It does not survive screenshots, OCR, rasterised/“Print as image” PDFs
or retyping. Image-only (scanned) masters are rejected at upload.

## Environment

`backend/.env.example` and `frontend/.env.example` document every variable. Copy them to `.env` / `.env.local`.
Switch to Neon by setting `DATABASE_URL=postgresql://…` — no code changes.

## Deploy

* Frontend → Vercel (root directory `frontend`, env `NEXT_PUBLIC_API_URL`).
* Backend → Render/Railway: `pip install -r requirements.txt` then
  `uvicorn main:app --host 0.0.0.0 --port $PORT`. Mount a persistent disk at `STORAGE_DIR` (generated PDFs live there)
  and set `CORS_ORIGINS` to your Vercel URL.
