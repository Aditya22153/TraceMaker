import os
import httpx
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from auth import current_user_id
from database import get_db

router = APIRouter(prefix="/api/v1/account", tags=["account"])


@router.delete("")
async def delete_account(
    user_id: str = Depends(current_user_id),
    db: Session = Depends(get_db),
):
    # 1. Delete user data from Neon PostgreSQL tables
    for table in ("deliveries", "documents", "api_keys", "consent_log"):
        db.execute(
            text(f"DELETE FROM {table} WHERE user_id = :user_id"),
            {"user_id": user_id},
        )
    db.commit()

    # 2. Delete user from Clerk
    clerk_secret = os.environ.get("CLERK_SECRET_KEY")
    if clerk_secret:
        async with httpx.AsyncClient() as client:
            await client.delete(
                f"https://api.clerk.com/v1/users/{user_id}",
                headers={"Authorization": f"Bearer {clerk_secret}"},
            )

    return {"status": "deleted"}
