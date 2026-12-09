"""Razorpay webhook (payment.captured) + local simulation endpoint."""
from __future__ import annotations

import hashlib
import hmac
import json
import time
import uuid
from typing import Any, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import current_user_id
from config import settings
from database import get_db
from models import BuyerDelivery, MasterDocument, WebhookEvent
from schemas import SimulateRequest, delivery_out, download_url
from services.deliveries import DeliveryError, issue_delivery
from services.notify import notify_buyer

router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])

DEV_SECRET = "tracemark-dev-webhook-secret"


def sign(body: bytes, secret: str) -> str:
    return hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()


def verify_signature(body: bytes, signature: Optional[str], secret: str) -> bool:
    if not signature or not secret:
        return False
    return hmac.compare_digest(sign(body, secret), signature.strip())


def _resolve_document(db: Session, notes: dict[str, Any]) -> Optional[MasterDocument]:
    wanted = notes.get("document_id") or settings.DEFAULT_DOCUMENT_ID
    if wanted:
        return db.get(MasterDocument, str(wanted))
    docs = db.scalars(select(MasterDocument).order_by(MasterDocument.created_at.desc()).limit(2)).all()
    return docs[0] if len(docs) == 1 else None  # only auto-pick when it is unambiguous


def process_payment_event(db: Session, request: Request, event: dict[str, Any], event_id: Optional[str]):
    """Handle a decoded Razorpay event. Returns (response dict, delivery or None)."""
    event_type = str(event.get("event", ""))
    if event_type != "payment.captured":
        db.add(WebhookEvent(event_id=event_id, event_type=event_type or "unknown", status="ignored"))
        db.commit()
        return {"status": "ignored", "event": event_type}, None

    entity = (((event.get("payload") or {}).get("payment") or {}).get("entity")) or {}
    payment_id = entity.get("id")
    if not payment_id:
        raise HTTPException(400, "payment.captured payload has no payment id.")
    notes = entity.get("notes") if isinstance(entity.get("notes"), dict) else {}

    existing = db.scalar(select(BuyerDelivery).where(BuyerDelivery.payment_id == payment_id))
    if existing:  # idempotent: Razorpay retries deliver the same payment twice
        return {"status": "duplicate", "delivery_id": existing.id, "download_url": download_url(request, existing.id)}, None

    doc = _resolve_document(db, notes)
    if not doc:
        db.add(WebhookEvent(event_id=event_id, event_type=event_type, payment_id=payment_id, status="failed",
                            detail="No document_id in notes and no unambiguous default document."))
        db.commit()
        raise HTTPException(422, "Cannot determine which master PDF was purchased (set notes.document_id or DEFAULT_DOCUMENT_ID).")

    name = str(notes.get("name") or notes.get("buyer_name") or entity.get("name") or "Razorpay Customer").strip()
    email = str(entity.get("email") or notes.get("email") or "unknown@example.com").strip()
    phone = str(entity.get("contact") or notes.get("phone") or "unknown").strip()

    try:
        # issue_delivery stamps the delivery with doc.user_id, so it lands in the owner's ledger.
        delivery = issue_delivery(db, doc, name=name, email=email, phone=phone, payment_id=payment_id)
    except (DeliveryError, Exception) as exc:  # noqa: BLE001
        db.add(WebhookEvent(event_id=event_id, event_type=event_type, payment_id=payment_id, status="failed", detail=str(exc)[:500]))
        db.commit()
        raise HTTPException(500, f"Failed to generate fingerprinted PDF: {exc}") from exc

    db.add(WebhookEvent(event_id=event_id, event_type=event_type, payment_id=payment_id, status="processed", delivery_id=delivery.id))
    db.commit()
    return {
        "status": "processed",
        "delivery_id": delivery.id,
        "download_url": download_url(request, delivery.id),
    }, delivery


def _queue_notification(background: BackgroundTasks, request: Request, delivery: BuyerDelivery, title: str) -> None:
    background.add_task(
        notify_buyer,
        name=delivery.buyer_name,
        email=delivery.buyer_email,
        phone=delivery.buyer_phone,
        document_title=title,
        download_url=download_url(request, delivery.id),
    )


# Dashboard endpoint -> requires Clerk login.
@router.get("/config")
def webhook_config(request: Request, user_id: str = Depends(current_user_id)):
    from schemas import public_base

    return {
        "webhook_url": f"{public_base(request)}/api/webhooks/razorpay",
        "signature_secret_configured": bool(settings.RAZORPAY_WEBHOOK_SECRET),
        "simulation_enabled": settings.ALLOW_SIMULATION,
        "email_configured": bool(settings.RESEND_API_KEY),
        "whatsapp_configured": bool(settings.WHATSAPP_TOKEN and settings.WHATSAPP_PHONE_NUMBER_ID),
        "revoke_webhook_configured": bool(settings.REVOKE_WEBHOOK_URL),
    }


# PUBLIC: called by Razorpay, authenticated by its HMAC signature (NOT Clerk).
@router.post("/razorpay")
async def razorpay_webhook(
    request: Request,
    background: BackgroundTasks,
    x_razorpay_signature: Optional[str] = Header(None),
    x_razorpay_event_id: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    if not settings.RAZORPAY_WEBHOOK_SECRET:
        raise HTTPException(503, "RAZORPAY_WEBHOOK_SECRET is not configured on the server.")
    body = await request.body()
    if not verify_signature(body, x_razorpay_signature, settings.RAZORPAY_WEBHOOK_SECRET):
        raise HTTPException(401, "Invalid Razorpay signature.")
    try:
        event = json.loads(body)
    except json.JSONDecodeError as exc:
        raise HTTPException(400, "Webhook body is not valid JSON.") from exc

    if x_razorpay_event_id and db.scalar(select(WebhookEvent).where(WebhookEvent.event_id == x_razorpay_event_id)):
        return {"status": "duplicate_event"}

    response, delivery = process_payment_event(db, request, event, x_razorpay_event_id)
    if delivery is not None:
        _queue_notification(background, request, delivery, delivery.document.title)
    return response


# Dashboard endpoint -> requires Clerk login, scoped to the caller's own masters.
@router.post("/razorpay/simulate")
def simulate_razorpay(
    body: SimulateRequest,
    request: Request,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    user_id: str = Depends(current_user_id),
):
    """Builds a realistic payment.captured payload, signs it, verifies it and processes it end to end."""
    if not settings.ALLOW_SIMULATION:
        raise HTTPException(403, "Simulation is disabled (ALLOW_SIMULATION=false).")

    # Only ever simulate against a master the caller owns.
    if body.document_id:
        doc = db.get(MasterDocument, body.document_id)
        if not doc or doc.user_id != user_id:
            raise HTTPException(404, "Master document not found.")
    else:
        doc = db.scalars(
            select(MasterDocument).where(MasterDocument.user_id == user_id).order_by(MasterDocument.created_at.desc())
        ).first()
        if not doc:
            raise HTTPException(404, "Upload a master PDF first.")

    secret = settings.RAZORPAY_WEBHOOK_SECRET or DEV_SECRET
    payment_id = f"pay_SIM{uuid.uuid4().hex[:14]}"
    notes: dict[str, Any] = {"name": body.name, "document_id": doc.id}
    event = {
        "entity": "event",
        "account_id": "acc_simulated",
        "event": "payment.captured",
        "contains": ["payment"],
        "created_at": int(time.time()),
        "payload": {
            "payment": {
                "entity": {
                    "id": payment_id,
                    "entity": "payment",
                    "amount": body.amount,
                    "currency": "INR",
                    "status": "captured",
                    "method": "upi",
                    "email": body.email,
                    "contact": body.phone,
                    "notes": notes,
                }
            }
        },
    }
    raw = json.dumps(event, separators=(",", ":")).encode()
    signature = sign(raw, secret)
    if not verify_signature(raw, signature, secret):  # exercises the same verification path as production
        raise HTTPException(500, "Signature self-check failed.")

    response, delivery = process_payment_event(db, request, event, f"evt_sim_{uuid.uuid4().hex[:12]}")
    if delivery is not None:
        _queue_notification(background, request, delivery, delivery.document.title)
    return {
        **response,
        "payment_id": payment_id,
        "signature": signature,
        "delivery": delivery_out(delivery, request) if delivery else None,
    }
