"""TraceMark API entrypoint.   uvicorn main:app --reload --port 8000"""

import hashlib
import logging
import secrets
import uuid
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import text
from sqlalchemy.orm import Session

from auth import current_user_id
from config import settings
from database import DATABASE_URL, get_db, init_db
from forensics.layout import InvalidPdfError
from models import MasterDocument
from routes import account, consent, deliveries, documents, scans, webhooks
from schemas import delivery_out
from services.deliveries import DeliveryError, issue_delivery

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("tracemark")

limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    log.info(
        "TraceMark API ready (db=%s)",
        DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else DATABASE_URL,
    )
    yield


app = FastAPI(title="TraceMark API", version="1.0.0", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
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
    buyer_email: Optional[str] = None


CreateKeyRequest.model_rebuild()
IssueDocumentRequest.model_rebuild()


def verify_live_api_key(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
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
    row = db.execute(
        text(
            """
            SELECT id, user_id
            FROM api_keys
            WHERE key_hash = :key_hash AND revoked = FALSE
            """
        ),
        {"key_hash": key_hash},
    ).mappings().first()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked API key.",
        )

    db.execute(
        text(
            """
            UPDATE api_keys
            SET last_used_at = NOW()
            WHERE id = :id
            """
        ),
        {"id": row["id"]},
    )
    db.commit()

    return {"key_id": str(row["id"]), "user_id": row["user_id"]}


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
app.include_router(consent.router)
app.include_router(account.router)


# ---------------------------------------------------------------------------
# New API Key Management Endpoints (Clerk-authenticated)
# ---------------------------------------------------------------------------

@app.post("/api/keys", status_code=status.HTTP_201_CREATED, tags=["api-keys"])
@limiter.limit("10/minute")
def create_api_key(
    request: Request,
    payload: CreateKeyRequest = CreateKeyRequest(),
    user_id: str = Depends(current_user_id),
    db: Session = Depends(get_db),
):
    raw_key = f"tm_live_{secrets.token_urlsafe(32)}"
    key_hash = _hash_api_key(raw_key)
    key_prefix = raw_key[:16]

    row = db.execute(
        text(
            """
            INSERT INTO api_keys (user_id, name, key_prefix, key_hash, revoked)
            VALUES (:user_id, :name, :key_prefix, :key_hash, FALSE)
            RETURNING id, name, key_prefix, created_at
            """
        ),
        {
            "user_id": user_id,
            "name": (payload.name or "Default Key").strip(),
            "key_prefix": key_prefix,
            "key_hash": key_hash,
        },
    ).mappings().first()
    db.commit()

    return {
        "id": str(row["id"]),
        "name": row["name"],
        "key_prefix": row["key_prefix"],
        "created_at": row["created_at"],
        "raw_key": raw_key,
    }


@app.get("/api/keys", tags=["api-keys"])
def list_api_keys(
    user_id: str = Depends(current_user_id),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT id, name, key_prefix, created_at, last_used_at
            FROM api_keys
            WHERE user_id = :user_id AND revoked = FALSE
            ORDER BY created_at DESC
            """
        ),
        {"user_id": user_id},
    ).mappings().all()

    return [
        {
            "id": str(r["id"]),
            "name": r["name"],
            "key_prefix": r["key_prefix"],
            "created_at": r["created_at"],
            "last_used_at": r["last_used_at"],
        }
        for r in rows
    ]


@app.delete("/api/keys/{key_id}", tags=["api-keys"])
def revoke_api_key(
    key_id: str,
    user_id: str = Depends(current_user_id),
    db: Session = Depends(get_db),
):
    try:
        uuid.UUID(key_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid API key ID format.",
        ) from exc

    result = db.execute(
        text(
            """
            UPDATE api_keys
            SET revoked = TRUE
            WHERE id = CAST(:id AS uuid) AND user_id = :user_id AND revoked = FALSE
            """
        ),
        {"id": key_id, "user_id": user_id},
    )
    db.commit()

    if result.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active API key not found.",
        )

    return {"ok": True, "id": key_id, "revoked": True}


# ---------------------------------------------------------------------------
# New Programmatic Watermark Issue Endpoint (Bearer tm_live_... authenticated)
# ---------------------------------------------------------------------------

@app.post("/api/v1/issue", tags=["v1"])
@limiter.limit("10/minute")
def issue_watermarked_document(
    payload: IssueDocumentRequest,
    request: Request,
    auth_ctx: dict = Depends(verify_live_api_key),
    db: Session = Depends(get_db),
):
    user_id = auth_ctx["user_id"]
    doc = db.get(MasterDocument, payload.document_id)
    if not doc or doc.user_id != user_id:
        raise HTTPException(status_code=404, detail="Master document not found.")

    try:
        delivery = issue_delivery(
            db,
            doc,
            name=payload.buyer_name,
            email=str(payload.buyer_email) if payload.buyer_email else "",
            phone=payload.buyer_phone or "",
            payment_id=f"API:{auth_ctx['key_id'][:8]}",
        )
    except DeliveryError as exc:
        log.exception("DeliveryError in /api/v1/issue")
        raise HTTPException(status_code=500, detail="Failed to generate fingerprinted PDF.") from exc
    except Exception as exc:  # noqa: BLE001
        log.exception("Unexpected error in /api/v1/issue")
        raise HTTPException(status_code=500, detail="Failed to generate fingerprinted PDF.") from exc

    return delivery_out(delivery, request, doc.title)
