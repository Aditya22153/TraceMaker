"""Payload encoding helpers: 24-bit delivery id + 8-bit CRC => 32-bit forensic payload.

Also contains the authenticated "fallback token" that is stored in the PDF
metadata as a secondary, fast (but fragile) tracing layer.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
from typing import Optional, Sequence, Union

ID_BITS = 24
CRC_BITS = 8
PAYLOAD_BITS = ID_BITS + CRC_BITS  # 32
MAX_DELIVERY_ID = (1 << ID_BITS) - 1

METADATA_KEY = "TraceMarkToken"


def crc8(data: bytes, poly: int = 0x07, init: int = 0x00) -> int:
    """Plain CRC-8 (poly 0x07)."""
    crc = init
    for byte in data:
        crc ^= byte
        for _ in range(8):
            if crc & 0x80:
                crc = ((crc << 1) ^ poly) & 0xFF
            else:
                crc = (crc << 1) & 0xFF
    return crc


def encode_payload(delivery_id: int) -> str:
    """Return a 32-character binary string: 24 id bits followed by 8 CRC bits."""
    if not isinstance(delivery_id, int) or delivery_id <= 0 or delivery_id > MAX_DELIVERY_ID:
        raise ValueError(f"delivery_id must be between 1 and {MAX_DELIVERY_ID}")
    id_bits = format(delivery_id, f"0{ID_BITS}b")
    crc = crc8(delivery_id.to_bytes(3, "big"))
    return id_bits + format(crc, f"0{CRC_BITS}b")


def payload_to_hex(bits: str) -> str:
    """32-bit payload as 8 upper-case hex characters."""
    return format(int(bits, 2), "08X")


def decode_payload(bits: Union[str, Sequence[int]]) -> tuple[Optional[int], bool]:
    """Return (delivery_id, crc_ok). delivery_id is None when the CRC fails."""
    if not isinstance(bits, str):
        bits = "".join(str(int(b)) for b in bits)
    if len(bits) != PAYLOAD_BITS:
        return None, False
    delivery_id = int(bits[:ID_BITS], 2)
    crc = int(bits[ID_BITS:], 2)
    if delivery_id == 0 or crc8(delivery_id.to_bytes(3, "big")) != crc:
        return None, False
    return delivery_id, True


# ---------------------------------------------------------------------------
# Metadata fallback token (stream-cipher encrypted payload + truncated HMAC tag)
# ---------------------------------------------------------------------------

def _key(secret: str) -> bytes:
    return hashlib.sha256(("tracemark|" + secret).encode("utf-8")).digest()


def make_metadata_token(delivery_id: int, secret: str) -> str:
    """Encrypt the 32-bit payload and authenticate it. Safe to store in PDF metadata."""
    payload = int(encode_payload(delivery_id), 2).to_bytes(4, "big")
    key = _key(secret)
    nonce = os.urandom(6)
    keystream = hashlib.sha256(key + b"|enc|" + nonce).digest()[:4]
    cipher = bytes(a ^ b for a, b in zip(payload, keystream))
    tag = hmac.new(key, nonce + cipher, hashlib.sha256).digest()[:8]
    return base64.urlsafe_b64encode(nonce + cipher + tag).decode("ascii").rstrip("=")


def read_metadata_token(token: str, secret: str) -> Optional[int]:
    """Return the delivery id contained in a metadata token, or None if invalid/forged."""
    try:
        padded = token + "=" * (-len(token) % 4)
        raw = base64.urlsafe_b64decode(padded.encode("ascii"))
        if len(raw) != 18:
            return None
        nonce, cipher, tag = raw[:6], raw[6:10], raw[10:]
        key = _key(secret)
        expected = hmac.new(key, nonce + cipher, hashlib.sha256).digest()[:8]
        if not hmac.compare_digest(tag, expected):
            return None
        keystream = hashlib.sha256(key + b"|enc|" + nonce).digest()[:4]
        payload = bytes(a ^ b for a, b in zip(cipher, keystream))
        bits = format(int.from_bytes(payload, "big"), "032b")
        delivery_id, ok = decode_payload(bits)
        return delivery_id if ok else None
    except Exception:
        return None
