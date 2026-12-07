"""Geometry helpers shared by the encoder and decoder.

Lines are rebuilt purely from word geometry (not from PyMuPDF block/line ids),
because those ids change when a PDF is re-printed or when words are redrawn.
"""
from __future__ import annotations

import unicodedata
from typing import Any

try:  # PyMuPDF >= 1.24 exposes the `pymupdf` name, older builds only `fitz`
    import pymupdf as fitz  # type: ignore
except ImportError:  # pragma: no cover
    import fitz  # type: ignore

MIN_WORDS_PER_LINE = 6
SHIFT_PT = 0.35          # magnitude of the micro-shift in PDF points (<= 0.4 pt)
MIN_SIGNAL_PT = 0.12     # decoder ignores gap deltas smaller than this (no signal)
MAX_SIGNAL_PT = 1.20     # ... and larger than this (alignment mismatch / noise)
REFERENCE_VERSION = 1


class InvalidPdfError(ValueError):
    """Raised for corrupted, encrypted or otherwise unusable PDFs."""


def open_pdf(*, path: str | None = None, data: bytes | None = None):
    """Open a PDF and raise InvalidPdfError for anything unusable."""
    try:
        if data is not None:
            if not data[:1024].lstrip().startswith(b"%PDF"):
                raise InvalidPdfError("File does not look like a PDF (missing %PDF header).")
            doc = fitz.open(stream=data, filetype="pdf")
        else:
            doc = fitz.open(path)
    except InvalidPdfError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise InvalidPdfError(f"Could not open PDF: {exc}") from exc
    if doc.needs_pass:
        doc.close()
        raise InvalidPdfError("Password-protected PDFs are not supported.")
    if doc.page_count == 0:
        doc.close()
        raise InvalidPdfError("PDF has no pages.")
    return doc


def norm_token(text: str) -> str:
    return unicodedata.normalize("NFKC", text).strip().lower()


def slot_indices(n_words: int) -> list[int]:
    """Indices of words that carry a bit (the word is shifted relative to the word before it).

    Indices are never adjacent and the preceding word is never shifted, so the gap
    *before* each carrier word is an independent measurement of its shift.
    """
    if n_words < MIN_WORDS_PER_LINE:
        return []
    if n_words >= 8:
        return [1, n_words // 2, n_words - 2]
    return [1, n_words - 2]


def extract_lines(page) -> list[dict[str, Any]]:
    """Group the words of a page into visual lines (and split multi-column rows)."""
    words = []
    for w in page.get_text("words"):
        x0, y0, x1, y1, text = float(w[0]), float(w[1]), float(w[2]), float(w[3]), str(w[4])
        if not text.strip() or x1 <= x0 or y1 <= y0:
            continue
        words.append((x0, y0, x1, y1, text))
    if not words:
        return []

    heights = sorted(w[3] - w[1] for w in words)
    median_h = heights[len(heights) // 2]
    tolerance = max(0.4 * median_h, 1.0)

    words.sort(key=lambda w: ((w[1] + w[3]) / 2, w[0]))
    rows: list[dict[str, Any]] = []
    for w in words:
        yc = (w[1] + w[3]) / 2
        if rows and abs(yc - rows[-1]["y"]) <= tolerance:
            row = rows[-1]
            row["words"].append(w)
            row["y"] = sum((a[1] + a[3]) / 2 for a in row["words"]) / len(row["words"])
        else:
            rows.append({"y": yc, "words": [w]})

    lines: list[dict[str, Any]] = []
    for row in rows:
        row_words = sorted(row["words"], key=lambda w: w[0])
        row_h = sorted(w[3] - w[1] for w in row_words)[len(row_words) // 2]
        segments: list[list[tuple]] = [[row_words[0]]]
        for prev, cur in zip(row_words, row_words[1:]):
            if cur[0] - prev[2] > 2.0 * row_h:  # column gutter
                segments.append([cur])
            else:
                segments[-1].append(cur)
        for seg in segments:
            lines.append(
                {
                    "y": sum((a[1] + a[3]) / 2 for a in seg) / len(seg),
                    "words": [
                        {"t": s[4], "b": [round(s[0], 3), round(s[1], 3), round(s[2], 3), round(s[3], 3)]}
                        for s in seg
                    ],
                }
            )
    lines.sort(key=lambda l: (round(l["y"], 1), l["words"][0]["b"][0]))
    return lines


def build_reference_map(doc) -> dict[str, Any]:
    """Baseline word geometry of every eligible line (>= 6 words) in the master PDF."""
    pages: list[dict[str, Any]] = []
    slot_counter = 0
    eligible_lines = 0
    for index in range(doc.page_count):
        page = doc[index]
        rect = page.rect
        page_lines = []
        for line in extract_lines(page):
            slots = slot_indices(len(line["words"]))
            if not slots:
                continue
            gaps = [
                round(line["words"][i + 1]["b"][0] - line["words"][i]["b"][2], 3)
                for i in range(len(line["words"]) - 1)
            ]
            page_lines.append(
                {
                    "y": round(line["y"], 3),
                    "words": line["words"],
                    "gaps": gaps,
                    "slots": slots,
                    "slot_start": slot_counter,
                }
            )
            slot_counter += len(slots)
            eligible_lines += 1
        pages.append(
            {
                "index": index,
                "width": round(rect.width, 3),
                "height": round(rect.height, 3),
                "lines": page_lines,
            }
        )
    return {
        "version": REFERENCE_VERSION,
        "page_count": doc.page_count,
        "eligible_lines": eligible_lines,
        "total_slots": slot_counter,
        "pages": pages,
    }
