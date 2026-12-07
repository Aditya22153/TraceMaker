"""Master PDF endpoints."""
from __future__ import annotations

import json
import re
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from config import settings
from database import get_db
from forensics.encoder import analyze_master
from forensics.layout import InvalidPdfError, open_pdf
from forensics.payload import PAYLOAD_BITS
from models import DEFAULT_DETERRENCE_TEXT, BuyerDelivery, LeakScan, MasterDocument
from schemas import document_out

router = APIRouter(prefix="/api/documents", tags=["documents"])


async def read_pdf_upload(file: UploadFile) -> bytes:
    data = await file.read()
    if not data:
        raise HTTPException(400, "The uploaded file is empty.")
    if len(data) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"File too large (limit {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB).")
    return data


@router.post("/upload", status_code=201)
async def upload_master(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    deterrence_text: Optional[str] = Form(None),
    db: Session = Depends(get_db),
):
    data = await read_pdf_upload(file)
    try:
        probe = open_pdf(data=data)
        probe.close()
    except InvalidPdfError as exc:
        raise HTTPException(400, str(exc)) from exc

    doc_id = str(uuid.uuid4())
    path = settings.masters_dir / f"{doc_id}.pdf"
    path.write_bytes(data)
    try:
        reference = analyze_master(str(path))
    except InvalidPdfError as exc:
        path.unlink(missing_ok=True)
        raise HTTPException(400, str(exc)) from exc

    if reference["total_slots"] < PAYLOAD_BITS * 2:
        path.unlink(missing_ok=True)
        raise HTTPException(
            422,
            "This PDF has too little selectable text to carry a fingerprint "
            f"(found {reference['total_slots']} carrier slots, need at least {PAYLOAD_BITS * 2}). "
            "Scanned/image-only PDFs are not supported - export a text-based PDF.",
        )

    raw_name = file.filename or "master.pdf"
    clean_title = (title or "").strip() or re.sub(r"\.pdf$", "", raw_name, flags=re.I)
    doc = MasterDocument(
        id=doc_id,
        title=clean_title[:255],
        original_filename=raw_name[:255],
        file_path=str(path),
        deterrence_text=(deterrence_text or "").strip()[:500] or DEFAULT_DETERRENCE_TEXT,
        reference_map_json=json.dumps(reference, separators=(",", ":")),
    )
    db.add(doc)
    db.commit()
    return document_out(doc, 0, 0, reference)


@router.get("")
def list_documents(db: Session = Depends(get_db)):
    docs = db.scalars(select(MasterDocument).order_by(MasterDocument.created_at.desc())).all()
    deliveries = dict(
        db.execute(select(BuyerDelivery.document_id, func.count(BuyerDelivery.id)).group_by(BuyerDelivery.document_id)).all()
    )
    leaks = dict(
        db.execute(
            select(LeakScan.document_id, func.count(LeakScan.id))
            .where(LeakScan.matched_delivery_id.is_not(None))
            .group_by(LeakScan.document_id)
        ).all()
    )
    out = []
    for d in docs:
        ref = json.loads(d.reference_map_json)
        out.append(document_out(d, deliveries.get(d.id, 0), leaks.get(d.id, 0), ref))
    return out
