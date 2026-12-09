"""Clerk authentication dependency: verifies the Bearer session JWT and returns the Clerk user id."""
from __future__ import annotations

import logging
import os
from functools import lru_cache

import httpx
from clerk_backend_api import Clerk
from clerk_backend_api.security.types import AuthenticateRequestOptions
from fastapi import HTTPException, Request

log = logging.getLogger("tracemark.auth")

AUTHORIZED_PARTIES = [
    o.strip()
    for o in os.getenv("CLERK_AUTHORIZED_PARTIES", "https://tracemark-one.vercel.app,http://localhost:3000").split(",")
    if o.strip()
]


@lru_cache(maxsize=1)
def _clerk() -> Clerk:
    key = os.environ.get("CLERK_SECRET_KEY")
    if not key:
        raise RuntimeError("CLERK_SECRET_KEY is not set.")
    return Clerk(bearer_auth=key)


def current_user_id(request: Request) -> str:
    """FastAPI dependency. Returns the Clerk user id (`sub`) or raises 401."""
    try:
        state = _clerk().authenticate_request(
            httpx.Request(request.method, str(request.url), headers=dict(request.headers)),
            AuthenticateRequestOptions(
                authorized_parties=AUTHORIZED_PARTIES,
                jwt_key=os.getenv("CLERK_JWT_KEY") or None,
            ),
        )
    except RuntimeError:
        raise
    except Exception as exc:  # noqa: BLE001
        log.warning("Clerk authentication error: %s", exc)
        raise HTTPException(401, "Authentication failed.") from exc

    if not state.is_signed_in:
        log.info("Rejected request: %s", getattr(state, "reason", None))
        raise HTTPException(401, "Please sign in to continue.")
    user_id = (state.payload or {}).get("sub")
    if not user_id:
        raise HTTPException(401, "Invalid session token.")
    return str(user_id)
