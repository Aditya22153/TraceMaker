from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from auth import current_user_id
from database import get_db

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
def record_consent(
    payload: ConsentPayload,
    user_id: str = Depends(current_user_id),
    db: Session = Depends(get_db),
):
  if not payload.terms_accepted or not payload.privacy_accepted:
    raise HTTPException(
        status_code=400,
        detail="Terms and Privacy Policy must be accepted.",
    )

  entries = [
      {
          "user_id": user_id,
          "consent_type": "terms",
          "granted": True,
          "policy_version": payload.policy_version,
      },
      {
          "user_id": user_id,
          "consent_type": "privacy",
          "granted": True,
          "policy_version": payload.policy_version,
      },
      {
          "user_id": user_id,
          "consent_type": "marketing",
          "granted": payload.marketing_accepted,
          "policy_version": payload.policy_version,
      },
  ]

  for entry in entries:
    db.execute(
        text("""
                INSERT INTO consent_log (user_id, consent_type, granted, policy_version)
                VALUES (:user_id, :consent_type, :granted, :policy_version)
                """),
        entry,
    )
  db.commit()

  return {"status": "saved", "policy_version": payload.policy_version}


@router.post("/withdraw")
def withdraw_consent(
    payload: WithdrawPayload,
    user_id: str = Depends(current_user_id),
    db: Session = Depends(get_db),
):
  db.execute(
      text("""
            INSERT INTO consent_log (user_id, consent_type, granted, policy_version)
            VALUES (:user_id, :consent_type, FALSE, :policy_version)
            """),
      {
          "user_id": user_id,
          "consent_type": payload.consent_type,
          "policy_version": CURRENT_POLICY_VERSION,
      },
  )
  db.commit()

  return {"status": "withdrawn", "consent_type": payload.consent_type}
