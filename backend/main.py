"""TraceMark API entrypoint.   uvicorn main:app --reload --port 8000"""
from __future__ import annotations

import hashlib
import logging
import secrets
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr

from config import settings
from database import DATABASE_URL, get_db, init_db  # TODO: verify get_db import name
from forensics.layout import InvalidPdfError
from routes import deliveries, documents, scans, webhooks

# TODO: replace with your actual Clerk auth dependency and PDF watermarking function
from auth import get_current_user_id  # e.g., returns str (Clerk user_id)
from services.watermark import watermark_and_issue_pdf  # e.g., your existing watermarking helper

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("tracemark")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    log.info(
        "TraceMark API ready (db=%s)",
        DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else DATABASE_URL,
    )
    yield


app = FastAPI(title="TraceMark API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://tracemark-one.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(InvalidPdfError)
async def invalid_pdf_handler(_: Request, exc: InvalidPdfError):
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(p) for p in first.get("loc", []) if p != "body")
    return JSONResponse(
        status_code=422,
        content={"detail": f"Invalid {field or 'request'}: {first.get('msg', 'bad input')}"},
    )


@app.exception_handler(Exception)
async def unhandled_handler(_: Request, exc: Exception):
    log.exception("Unhandled error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Check the backend logs."},
    )


# ---------------------------------------------------------------------------
# Helpers & Schemas for API Keys and Programmatic Issue
# ---------------------------------------------------------------------------

def _hash_api_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


class CreateKeyRequest(BaseModel):
    name: Optional[str] = "Default Key"


class IssueDocumentRequest(BaseModel):
    document_id: str
    buyer_name: str
    buyer_phone: Optional[str] = None
    buyer_email: Optional[EmailStr] = None


def verify_live_api_key(
    authorization: Optional[str] = Header(None),
    db=Depends(get_db),
) -> dict:
    """Validates `Authorization: Bearer tm_live_...` and updates `last_used_at`."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or malformed Authorization header. Expected: Bearer tm_live_...",
        )

    raw_key = authorization.removeprefix("Bearer ").strip()
    if not raw_key.startswith("tm_live_"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key prefix.",
        )

    key_hash = _hash_api_key(raw_key)

    # NOTE: Adjust placeholder syntax (%s for psycopg2/MySQL, ? for sqlite3, or text() for SQLAlchemy)
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, user_id
        FROM api_keys
        WHERE key_hash = %s AND revoked = FALSE
        """,
        (key_hash,),
    )
    row = cursor.fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked API key.",
        )

    key_id = row["id"] if isinstance(row, dict) else row[0]
    user_id = row["user_id"] if isinstance(row, dict) else row[1]

    cursor.execute(
        """
        UPDATE api_keys
        SET last_used_at = CURRENT_TIMESTAMP
        WHERE id = %s
        """,
        (key_id,),
    )
    db.commit()

    return {"key_id": key_id, "user_id": user_id}


# ---------------------------------------------------------------------------
# Existing Meta & Router Registration
# ---------------------------------------------------------------------------

@app.get("/api/health", tags=["meta"])
def health():
    return {"ok": True, "service": "tracemark-api"}


app.include_router(documents.router)
app.include_router(deliveries.router)
app.include_router(webhooks.router)
app.include_router(scans.router)


# ---------------------------------------------------------------------------
# New API Key Management Endpoints (Clerk-authenticated)
# ---------------------------------------------------------------------------

@app.post("/api/keys", status_code=status.HTTP_201_CREATED, tags=["api-keys"])
def create_api_key(
    payload: CreateKeyRequest = CreateKeyRequest(),
    user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    raw_key = f"tm_live_{secrets.token_urlsafe(32)}"
    key_hash = _hash_api_key(raw_key)
    key_prefix = raw_key[:16]

    cursor = db.cursor()
    cursor.execute(
        """
        INSERT INTO api_keys (user_id, name, key_prefix, key_hash, revoked)
        VALUES (%s, %s, %s, %s, FALSE)
        RETURNING id, name, key_prefix, created_at
        """,
        (user_id, payload.name, key_prefix, key_hash),
    )
    row = cursor.fetchone()
    db.commit()

    key_id = row["id"] if isinstance(row, dict) else row[0]
    name = row["name"] if isinstance(row, dict) else row[1]
    prefix = row["key_prefix"] if isinstance(row, dict) else row[2]
    created_at = row["created_at"] if isinstance(row, dict) else row[3]

    return {
        "id": key_id,
        "name": name,
        "key_prefix": prefix,
        "created_at": created_at,
        "raw_key": raw_key,  # Returned only once upon creation
    }


@app.get("/api/keys", tags=["api-keys"])
def list_api_keys(
    user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, name, key_prefix, created_at, last_used_at
        FROM api_keys
        WHERE user_id = %s AND revoked = FALSE
        ORDER BY created_at DESC
        """,
        (user_id,),
    )
    rows = cursor.fetchall()

    keys = []
    for row in rows:
        if isinstance(row, dict):
            keys.append(row)
        else:
            keys.append(
                {
                    "id": row[0],
                    "name": row[1],
                    "key_prefix": row[2],
                    "created_at": row[3],
                    "last_used_at": row[4],
                }
            )
    return {"keys": keys}


@app.delete("/api/keys/{key_id}", tags=["api-keys"])
def revoke_api_key(
    key_id: str,
    user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    cursor = db.cursor()
    cursor.execute(
        """
        UPDATE api_keys
        SET revoked = TRUE
        WHERE id = %s AND user_id = %s AND revoked = FALSE
        """,
        (key_id, user_id),
    )
    db.commit()

    if cursor.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active API key not found.",
        )

    return {"ok": True, "id": key_id, "revoked": True}


# ---------------------------------------------------------------------------
# New Programmatic Watermark Issue Endpoint (Bearer tm_live_... authenticated)
# ---------------------------------------------------------------------------

@app.post("/api/v1/issue", tags=["v1"])
def issue_watermarked_document(
    payload: IssueDocumentRequest,
    auth_ctx: dict = Depends(verify_live_api_key),
    db=Depends(get_db),
):
    user_id = auth_ctx["user_id"]

    # TODO: wire directly into your existing watermarking/delivery helper and pass `db` if required
    result = watermark_and_issue_pdf(
        db=db,
        user_id=user_id,
        document_id=payload.document_id,
        buyer_name=payload.buyer_name,
        buyer_phone=payload.buyer_phone,
        buyer_email=str(payload.buyer_email) if payload.buyer_email else None,
    )

    return result
