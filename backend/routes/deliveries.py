"""Buyer ledger, manual issue, download and revoke endpoints."""
from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from auth import current_user_id
from database import get_db
from models import BuyerDelivery, MasterDocument
from schemas import IssueRequest, delivery_out
from services.deliveries import DeliveryError, delivery_file, issue_delivery
from services.notify import fire_revoke_webhook

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/deliveries", tags=["deliveries"])


@router.post("/issue", status_code=201)
def issue(
    body: IssueRequest,
    request: Request,
    db: Session = Depends(get_db),
    user_id: str = Depends(current_user_id),
):
    doc = db.get(MasterDocument, body.document_id)
    if not doc or doc.user_id != user_id:
        raise HTTPException(404, "Master document not found.")
    try:
        delivery = issue_delivery(db, doc, name=body.name, email=body.email, phone=body.phone, payment_id="MANUAL")
    except DeliveryError as exc:
        logger.exception("DeliveryError while issuing PDF")
        raise HTTPException(500, "Failed to generate fingerprinted PDF.") from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Unexpected error while issuing PDF")
        raise HTTPException(500, "Failed to generate fingerprinted PDF.") from exc
    return delivery_out(delivery, request, doc.title)


@router.get("")
def list_deliveries(
    request: Request,
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    document_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    user_id: str = Depends(current_user_id),
):
    stmt = (
        select(BuyerDelivery)
        .options(joinedload(BuyerDelivery.document))
        .where(BuyerDelivery.user_id == user_id)
        .order_by(BuyerDelivery.created_at.desc())
    )
    if status and status.upper() in ("ACTIVE", "REVOKED"):
        stmt = stmt.where(BuyerDelivery.status == status.upper())
    if document_id:
        stmt = stmt.where(BuyerDelivery.document_id == document_id)
    if search and search.strip():
        like = f"%{search.strip()}%"
        clauses = [
            BuyerDelivery.buyer_name.ilike(like),
            BuyerDelivery.buyer_email.ilike(like),
            BuyerDelivery.buyer_phone.ilike(like),
            BuyerDelivery.payment_id.ilike(like),
            BuyerDelivery.fingerprint_hex.ilike(like),
        ]
        if search.strip().isdigit():
            clauses.append(BuyerDelivery.id == int(search.strip()))
        stmt = stmt.where(or_(*clauses))
    rows = db.scalars(stmt.limit(500)).unique().all()
    return [delivery_out(d, request) for d in rows]


# NOTE: PUBLIC (no Clerk) - protected by an unguessable download_token.
@router.get("/download/{download_token}")
def download(download_token: str, db: Session = Depends(get_db)):
    delivery = db.scalar(
        select(BuyerDelivery)
        .options(joinedload(BuyerDelivery.document))
        .where(BuyerDelivery.download_token == download_token)
    )
    if not delivery:
        raise HTTPException(404, "Delivery not found.")
    if delivery.status == "REVOKED":
        raise HTTPException(403, "Access to this copy has been revoked.")
    path = delivery_file(delivery)
    if not path.exists():
        raise HTTPException(410, "The generated file is no longer available.")
    safe_title = "".join(c if c.isalnum() or c in "-_ " else "_" for c in delivery.document.title).strip() or "document"
    return FileResponse(path, media_type="application/pdf", filename=f"{safe_title}.pdf")


@router.post("/{delivery_id}/revoke")
def revoke(
    delivery_id: int,
    request: Request,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    user_id: str = Depends(current_user_id),
):
    delivery = db.get(BuyerDelivery, delivery_id)
    if not delivery or delivery.user_id != user_id:
        raise HTTPException(404, "Delivery not found.")
    already = delivery.status == "REVOKED"
    delivery.status = "REVOKED"
    db.commit()
    db.refresh(delivery)

    # Delete the generated PDF file from disk on revoke
    path = delivery_file(delivery)
    if path.exists():
        try:
            path.unlink()
        except OSError:
            logger.exception("Failed to delete revoked file for delivery %s", delivery.id)

    hook = {"status": "skipped", "reason": "already revoked"}
    if not already:
        hook = fire_revoke_webhook(
            {
                "event": "access.revoked",
                "delivery_id": delivery.id,
                "document_id": delivery.document_id,
                "buyer": {"name": delivery.buyer_name, "email": delivery.buyer_email, "phone": delivery.buyer_phone},
                "payment_id": delivery.payment_id,
            }
        )
    return {"delivery": delivery_out(delivery, request), "webhook": hook}
