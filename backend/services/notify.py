"""Buyer notifications. Drop keys into .env and the channels switch on automatically.

* E-mail via Resend           -> RESEND_API_KEY (+ RESEND_FROM)
* WhatsApp Cloud API (Meta)   -> WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID
"""
from __future__ import annotations

import logging
import re
from typing import Any

import httpx

from config import settings

log = logging.getLogger("tracemark.notify")


def _send_email(name: str, email: str, title: str, url: str) -> dict[str, Any]:
    if not settings.RESEND_API_KEY:
        return {"channel": "email", "status": "skipped", "reason": "RESEND_API_KEY not set"}
    html = (
        f"<p>Hi {name},</p><p>Thanks for your purchase! Your personal copy of <b>{title}</b> is ready.</p>"
        f'<p><a href="{url}">Download your PDF</a></p>'
        "<p style='color:#666;font-size:12px'>This copy is registered to your account. Sharing it will lead to access termination.</p>"
    )
    try:
        r = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
            json={"from": settings.RESEND_FROM, "to": [email], "subject": f"Your copy of {title}", "html": html},
            timeout=10,
        )
        return {"channel": "email", "status": "sent" if r.is_success else "failed", "http_status": r.status_code}
    except Exception as exc:  # noqa: BLE001
        log.warning("Resend failed: %s", exc)
        return {"channel": "email", "status": "failed", "reason": str(exc)}


def _send_whatsapp(name: str, phone: str, title: str, url: str) -> dict[str, Any]:
    if not (settings.WHATSAPP_TOKEN and settings.WHATSAPP_PHONE_NUMBER_ID):
        return {"channel": "whatsapp", "status": "skipped", "reason": "WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID not set"}
    to = re.sub(r"\D", "", phone)
    try:
        r = httpx.post(
            f"https://graph.facebook.com/v19.0/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages",
            headers={"Authorization": f"Bearer {settings.WHATSAPP_TOKEN}"},
            json={
                "messaging_product": "whatsapp",
                "to": to,
                "type": "text",
                "text": {"preview_url": True, "body": f"Hi {name}, your personal copy of {title} is ready: {url}"},
            },
            timeout=10,
        )
        return {"channel": "whatsapp", "status": "sent" if r.is_success else "failed", "http_status": r.status_code}
    except Exception as exc:  # noqa: BLE001
        log.warning("WhatsApp failed: %s", exc)
        return {"channel": "whatsapp", "status": "failed", "reason": str(exc)}


def notify_buyer(*, name: str, email: str, phone: str, document_title: str, download_url: str) -> list[dict[str, Any]]:
    """Send the download link over every configured channel. Never raises."""
    results = [
        _send_email(name, email, document_title, download_url),
        _send_whatsapp(name, phone, document_title, download_url),
    ]
    for r in results:
        log.info("notify_buyer %s -> %s", r["channel"], r["status"])
    return results


def fire_revoke_webhook(payload: dict[str, Any]) -> dict[str, Any]:
    """Tell an external system (LMS / community bot) to kick the buyer."""
    if not settings.REVOKE_WEBHOOK_URL:
        return {"status": "skipped", "reason": "REVOKE_WEBHOOK_URL not set"}
    headers = {"Content-Type": "application/json"}
    if settings.REVOKE_WEBHOOK_TOKEN:
        headers["Authorization"] = f"Bearer {settings.REVOKE_WEBHOOK_TOKEN}"
    try:
        r = httpx.post(settings.REVOKE_WEBHOOK_URL, json=payload, headers=headers, timeout=8)
        return {"status": "sent" if r.is_success else "failed", "http_status": r.status_code}
    except Exception as exc:  # noqa: BLE001
        return {"status": "failed", "reason": str(exc)}
