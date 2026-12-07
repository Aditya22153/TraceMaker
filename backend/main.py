"""TraceMark API entrypoint.   uvicorn main:app --reload --port 8000"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from database import DATABASE_URL, init_db
from forensics.layout import InvalidPdfError
from routes import deliveries, documents, scans, webhooks

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("tracemark")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    log.info("TraceMark API ready (db=%s)", DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else DATABASE_URL)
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
    return JSONResponse(status_code=422, content={"detail": f"Invalid {field or 'request'}: {first.get('msg', 'bad input')}"})


@app.exception_handler(Exception)
async def unhandled_handler(_: Request, exc: Exception):
    log.exception("Unhandled error: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error. Check the backend logs."})


@app.get("/api/health", tags=["meta"])
def health():
    return {"ok": True, "service": "tracemark-api"}


app.include_router(documents.router)
app.include_router(deliveries.router)
app.include_router(webhooks.router)
app.include_router(scans.router)
