import logging
import os
from pathlib import Path

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from auth import current_user_id
from database import get_db

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/account", tags=["account"])


@router.delete("")
async def delete_account(
    user_id: str = Depends(current_user_id),
    db: Session = Depends(get_db),
):
    # 1. Fetch generated PDF paths before deleting the database rows
    rows = db.execute(
        text(
            "SELECT output_file_path FROM buyers_deliveries "
            "WHERE user_id = :user_id AND output_file_path != ''"
        ),
        {"user_id": user_id},
    ).fetchall()
    file_paths = [row[0] for row in rows if row[0]]

    # 2. Delete user data in dependency order inside a single transaction
    # (leak_scans -> buyers_deliveries -> master_documents -> api_keys -> consent_log)
    try:
        for table in ("leak_scans", "buyers_deliveries", "master_documents", "api_keys", "consent_log"):
            db.execute(
                text(f"DELETE FROM {table} WHERE user_id = :user_id"),
                {"user_id": user_id},
            )
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Failed to delete database records for user %s", user_id)
        raise HTTPException(status_code=500, detail="Failed to delete account data.") from exc

    # 3. Clean up generated PDF files from disk (ignore missing files)
    for file_path in file_paths:
        try:
            path = Path(file_path)
            if path.exists():
                path.unlink()
        except OSError:
            logger.exception("Failed to delete file %s for user %s", file_path, user_id)

    # 4. Delete user from Clerk
    clerk_secret = os.environ.get("CLERK_SECRET_KEY")
    if clerk_secret:
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.delete(
                    f"https://api.clerk.com/v1/users/{user_id}",
                    headers={"Authorization": f"Bearer {clerk_secret}"},
                    timeout=10.0,
                )
                if resp.status_code not in (200, 204, 404):
                    logger.error("Clerk user delete failed for %s: %s %s", user_id, resp.status_code, resp.text)
                    raise HTTPException(status_code=502, detail="Account data deleted, but failed to remove login.")
        except httpx.HTTPError as exc:
            logger.exception("HTTP error deleting Clerk user %s", user_id)
            raise HTTPException(status_code=502, detail="Account data deleted, but failed to remove login.") from exc

    return {"status": "deleted"}
