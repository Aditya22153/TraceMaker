from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from database import get_connection  # Uses your existing Neon DB connection
from main import get_current_user_id  # Uses your existing Clerk auth helper

router = APIRouter(prefix="/api/v1/consent", tags=["consent"])

CURRENT_POLICY_VERSION = "2026-12-v1"


class ConsentPayload(BaseModel):
    terms_accepted: bool
    privacy_accepted: bool
    marketing_accepted: bool = False
    policy_version: str = CURRENT_POLICY_VERSION


class WithdrawPayload(BaseModel):
    consent_type: str  # 'marketing'


@router.post("")
async def record_consent(
    payload: ConsentPayload,
    user_id: str = Depends(get_current_user_id),
):
    if not payload.terms_accepted or not payload.privacy_accepted:
        raise HTTPException(
            status_code=400,
            detail="Terms and Privacy Policy must be accepted.",
        )

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            entries = [
                (user_id, "terms", True, payload.policy_version),
                (user_id, "privacy", True, payload.policy_version),
                (user_id, "marketing", payload.marketing_accepted, payload.policy_version),
            ]
            for row in entries:
                cur.execute(
                    """
                    INSERT INTO consent_log (user_id, consent_type, granted, policy_version)
                    VALUES (%s, %s, %s, %s)
                    """,
                    row,
                )
        conn.commit()
    finally:
        conn.close()

    return {"status": "saved", "policy_version": payload.policy_version}


@router.post("/withdraw")
async def withdraw_consent(
    payload: WithdrawPayload,
    user_id: str = Depends(get_current_user_id),
):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO consent_log (user_id, consent_type, granted, policy_version)
                VALUES (%s, %s, FALSE, %s)
                """,
                (user_id, payload.consent_type, CURRENT_POLICY_VERSION),
            )
        conn.commit()
    finally:
        conn.close()

    return {"status": "withdrawn", "consent_type": payload.consent_type}
