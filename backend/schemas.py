"""Pydantic request models + serialisation helpers."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import Request
from pydantic import BaseModel, Field, field_validator

from config import settings
from models import BuyerDelivery, MasterDocument

EMAIL_RE = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class IssueRequest(BaseModel):
    document_id: str = Field(min_length=8)
    name: str = Field(min_length=1, max_length=255)
    email: str = Field(pattern=EMAIL_RE, max_length=255)
    phone: str = Field(min_length=6, max_length=50)

    @field_validator("name", "email", "phone")
    @classmethod
    def strip(cls, v: str) -> str:
        return v.strip()


class SimulateRequest(BaseModel):
    document_id: Optional[str] = None
    name: str = "Simulated Buyer"
    email: str = Field(default="buyer@example.com", pattern=EMAIL_RE)
    phone: str = "+919876543210"
    amount: int = 49900


def iso(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def public_base(request: Request) -> str:
    return settings.PUBLIC_BASE_URL or str(request.base_url).rstrip("/")


def download_url(request: Request, download_token: Optional[str]) -> Optional[str]:
    if not download_token:
        return None
    return f"{public_base(request)}/api/deliveries/download/{download_token}"


def delivery_out(d: BuyerDelivery, request: Request, document_title: Optional[str] = None) -> dict[str, Any]:
    return {
        "id": d.id,
        "document_id": d.document_id,
        "document_title": document_title if document_title is not None else (d.document.title if d.document else None),
        "buyer_name": d.buyer_name,
        "buyer_email": d.buyer_email,
        "buyer_phone": d.buyer_phone,
        "payment_id": d.payment_id,
        "fingerprint_hex": d.fingerprint_hex,
        "status": d.status,
        "created_at": iso(d.created_at),
        "download_url": download_url(request, d.download_token),
    }


def document_out(doc: MasterDocument, delivery_count: int, leak_count: int, reference: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": doc.id,
        "title": doc.title,
        "original_filename": doc.original_filename,
        "deterrence_text": doc.deterrence_text,
        "created_at": iso(doc.created_at),
        "delivery_count": delivery_count,
        "leak_count": leak_count,
        "pages": reference.get("page_count", 0),
        "carrier_slots": reference.get("total_slots", 0),
        "eligible_lines": reference.get("eligible_lines", 0),
    }
