"""Database tables.

master_documents  - uploaded master PDFs (bytes stored in Postgres) + baseline word geometry
buyers_deliveries - one row per fingerprinted copy (its integer id IS the forensic payload)
leak_scans        - audit log of every leak scan
webhook_events    - Razorpay webhook log (idempotency + debugging)

user_id columns hold the Clerk user id of the owning creator (NULL = legacy/unowned row).
"""
from __future__ import annotations

import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, LargeBinary, String, Text, Uuid
from sqlalchemy.orm import Mapped, deferred, mapped_column, relationship

from database import Base

DEFAULT_DETERRENCE_TEXT = (
    "Forensically fingerprinted to this account. Unauthorized sharing results in immediate batch termination."
)


def _uuid() -> str:
    return str(uuid.uuid4())


def _download_token() -> str:
    return secrets.token_urlsafe(32)


def _now() -> datetime:
    return datetime.now(timezone.utc)


class MasterDocument(Base):
    __tablename__ = "master_documents"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(255))
    original_filename: Mapped[str] = mapped_column(String(255))
    # Legacy column, no longer used (kept so the existing Neon table keeps working).
    file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True, default="")
    # The master PDF itself: BYTEA on PostgreSQL. Deferred so list queries don't load megabytes.
    file_data: Mapped[Optional[bytes]] = deferred(mapped_column(LargeBinary, nullable=True))
    deterrence_text: Mapped[str] = mapped_column(String(500), default=DEFAULT_DETERRENCE_TEXT)
    reference_map_json: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    deliveries: Mapped[list["BuyerDelivery"]] = relationship(back_populates="document")


class BuyerDelivery(Base):
    __tablename__ = "buyers_deliveries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    document_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("master_documents.id"), index=True)
    buyer_name: Mapped[str] = mapped_column(String(255))
    buyer_email: Mapped[str] = mapped_column(String(255), index=True)
    buyer_phone: Mapped[str] = mapped_column(String(50))
    payment_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    fingerprint_hex: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(16), default="ACTIVE", index=True)
    output_file_path: Mapped[str] = mapped_column(String(500), default="")
    download_token: Mapped[Optional[str]] = mapped_column(
        String(128), unique=True, index=True, nullable=True, default=_download_token
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    document: Mapped[MasterDocument] = relationship(back_populates="deliveries")


class LeakScan(Base):
    __tablename__ = "leak_scans"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    document_id: Mapped[str] = mapped_column(Uuid(as_uuid=False), ForeignKey("master_documents.id"), index=True)
    matched_delivery_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("buyers_deliveries.id"), nullable=True
    )
    confidence_score: Mapped[float] = mapped_column(Float, default=0.0)
    uploaded_filename: Mapped[str] = mapped_column(String(255))
    scanned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class WebhookEvent(Base):
    __tablename__ = "webhook_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    event_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, unique=True)
    event_type: Mapped[str] = mapped_column(String(100))
    payment_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(String(32))
    detail: Mapped[str] = mapped_column(Text, default="")
    delivery_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
