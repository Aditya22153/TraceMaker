"""Leak scanner endpoints."""
from __future__ import annotations

import json
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from auth import current_user_id
from config import settings
from database import get_db
from forensics.decoder import decode_pdf
from forensics.layout import InvalidPdfError
from models import BuyerDelivery, LeakScan, MasterDocument
from routes.documents import read_pdf_upload
from schemas import delivery_out, iso

router = APIRouter(prefix="/api/scans", tags=["scans"])


@router.post("/trace")
async def trace_leak(
    request: Request,
    file: UploadFile = File(...),
    document_id: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    user_id: str = Depends(current_user_id),
):
    data = await read_pdf_upload(file)

    if document_id and document_id != "auto":
        doc = db.get(MasterDocument, document_id)
        if not doc or doc.user_id != user_id:
            raise HTTPException(404, "Master document not found.")
        candidates = [doc]
    else:
        candidates = list(
            db.scalars(
                select(MasterDocument)
                .where(MasterDocument.user_id == user_id)
                .order_by(MasterDocument.created_at.desc())
            ).all()
        )
    if not candidates:
        raise HTTPException(404, "Upload a master PDF first - there is nothing to compare against.")

    attempts: list[tuple[MasterDocument, dict[str, Any]]] = []
    try:
        for doc in candidates:
            attempts.append((doc, decode_pdf(data, json.loads(doc.reference_map_json), settings.FINGERPRINT_SECRET)))
    except InvalidPdfError as exc:
        raise HTTPException(400, str(exc)) from exc

    # Pick the best candidate: a CRC-valid layout decode whose buyer exists in that document.
    best: Optional[tuple[MasterDocument, dict[str, Any], BuyerDelivery, str, float]] = None
    for doc, res in attempts:
        if res["crc_ok"] and res["confidence"] >= settings.MIN_MATCH_CONFIDENCE:
            buyer = db.scalar(
                select(BuyerDelivery).options(joinedload(BuyerDelivery.document)).where(
                    BuyerDelivery.id == res["delivery_id"], BuyerDelivery.document_id == doc.id
                )
            )
            if buyer and (best is None or res["confidence"] > best[4]):
                best = (doc, res, buyer, "layout", res["confidence"])
    if best is None:  # secondary fast-check: metadata token (only survives un-reprinted files)
        for doc, res in attempts:
            mid = res["metadata_delivery_id"]
            if mid:
                buyer = db.scalar(
                    select(BuyerDelivery).options(joinedload(BuyerDelivery.document)).where(
                        BuyerDelivery.id == mid, BuyerDelivery.document_id == doc.id
                    )
                )
                if buyer:
                    best = (doc, res, buyer, "metadata", 100.0)
                    break

    if best:
        doc, res, buyer, method, confidence = best
    else:
        doc, res = max(attempts, key=lambda a: (a[1]["lines_matched"], a[1]["raw_agreement"]))
        buyer, method, confidence = None, None, res["confidence"]

    scan = LeakScan(
        user_id=user_id,
        document_id=doc.id,
        matched_delivery_id=buyer.id if buyer else None,
        confidence_score=float(confidence),
        uploaded_filename=(file.filename or "leak.pdf")[:255],
    )
    db.add(scan)
    db.commit()

    if buyer:
        message = f"Leak traced to {buyer.buyer_name} with {confidence:.1f}% confidence."
    elif res["lines_matched"] == 0:
        message = "This PDF does not appear to be derived from any of your master documents."
    elif res["bits_covered"] < 32:
        message = "Not enough layout data survived in this file to recover the full fingerprint (try a version with more pages)."
    else:
        message = "The document matches a master, but no valid fingerprint could be recovered (CRC check failed)."

    analysis = {k: res[k] for k in (
        "bit_breakdown", "bits", "bits_covered", "crc_ok", "votes_total", "copies_observed", "lines_matched",
        "line_coverage", "pages_matched", "pages_scanned", "slots_measured", "elapsed_ms", "raw_agreement",
    )}
    analysis["metadata_delivery_id"] = res["metadata_delivery_id"]
    return {
        "scan_id": scan.id,
        "matched": buyer is not None,
        "method": method,
        "confidence": round(float(confidence), 1),
        "message": message,
        "scanned_at": iso(scan.scanned_at),
        "uploaded_filename": scan.uploaded_filename,
        "document": {"id": doc.id, "title": doc.title},
        "buyer": delivery_out(buyer, request, doc.title) if buyer else None,
        "analysis": analysis,
    }


@router.get("")
def scan_history(db: Session = Depends(get_db), user_id: str = Depends(current_user_id)):
    rows = db.scalars(
        select(LeakScan).where(LeakScan.user_id == user_id).order_by(LeakScan.scanned_at.desc()).limit(50)
    ).all()
    return [
        {
            "id": s.id,
            "document_id": s.document_id,
            "matched_delivery_id": s.matched_delivery_id,
            "confidence_score": s.confidence_score,
            "uploaded_filename": s.uploaded_filename,
            "scanned_at": iso(s.scanned_at),
        }
        for s in rows
    ]
