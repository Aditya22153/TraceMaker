"""Business logic for creating fingerprinted deliveries (shared by manual issue + Razorpay webhook)."""
from __future__ import annotations

import json
import logging
import os
import secrets
from pathlib import Path
from typing import Optional

from sqlalchemy.orm import Session

from config import settings
from forensics.decoder import decode_pdf
from forensics.encoder import fingerprint_pdf
from models import BuyerDelivery, MasterDocument

log = logging.getLogger("tracemark.delivery")


class DeliveryError(RuntimeError):
    pass


def issue_delivery(
    db: Session,
    doc: MasterDocument,
    *,
    name: str,
    email: str,
    phone: str,
    payment_id: Optional[str] = "MANUAL",
) -> BuyerDelivery:
    """Create the buyer row, embed the fingerprint (id == payload), verify it, and persist."""
    # Master PDF bytes come from PostgreSQL (BYTEA), not from local disk.
    master_bytes = bytes(doc.file_data) if doc.file_data else b""
    if not master_bytes:
        raise DeliveryError(
            "The master PDF is not stored in the database (it was uploaded before the storage change). "
            "Please re-upload it."
        )

    delivery = BuyerDelivery(
        user_id=doc.user_id,  # the delivery belongs to whoever owns the master
        document_id=doc.id,
        buyer_name=name,
        buyer_email=email,
        buyer_phone=phone,
        payment_id=payment_id,
        fingerprint_hex="00000000",
        status="ACTIVE",
        output_file_path="",
        download_token=secrets.token_urlsafe(32),
    )
    db.add(delivery)
    db.flush()  # assigns the auto-increment id which is encoded into the PDF

    reference = json.loads(doc.reference_map_json)
    out_path = settings.deliveries_dir / f"{doc.id}_{delivery.id}.pdf"
    try:
        stats = None
        for use_embedded in (True, False):
            stats = fingerprint_pdf(
                master_bytes,
                reference,
                delivery.id,
                str(out_path),
                deterrence_text=doc.deterrence_text,
                secret=settings.FINGERPRINT_SECRET,
                use_embedded_fonts=use_embedded,
            )
            with open(out_path, "rb") as fh:
                check = decode_pdf(fh.read(), reference, settings.FINGERPRINT_SECRET)
            if check["delivery_id"] == delivery.id and check["confidence"] >= 90:
                break
            log.warning("Self-verification failed (embedded fonts=%s): %s", use_embedded, check["confidence"])
        else:
            raise DeliveryError("Could not embed a reliable fingerprint into this PDF.")
        assert stats is not None
        delivery.fingerprint_hex = stats.fingerprint_hex
        delivery.output_file_path = str(out_path)
        db.commit()
    except Exception:
        db.rollback()
        try:
            os.remove(out_path)
        except OSError:
            pass
        raise
    db.refresh(delivery)
    return delivery


def delivery_file(delivery: BuyerDelivery) -> Path:
    return Path(delivery.output_file_path)
