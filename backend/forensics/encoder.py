"""Forensic PDF fingerprinter.

Embeds a 32-bit buyer payload (24-bit delivery id + 8-bit CRC) into the *layout geometry*
of a PDF: selected words are redrawn +0.35 pt (bit 1) or -0.35 pt (bit 0) horizontally
relative to the master baseline. The payload repeats across every eligible line of the
document so that even a partial leak can be traced.

Secondary layer: an encrypted + authenticated token is stored in a custom PDF info key.

Font safety: nothing here depends on OS fonts or font file paths. Words are redrawn with
the document's own embedded font (inserted AFTER redaction so the resource can't be
stripped) or with PyMuPDF's built-in Base-14 fonts ("helv", "tiro", "cour", ...).
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from typing import Any, Optional

from .layout import SHIFT_PT, build_reference_map, fitz, open_pdf
from .payload import (
    METADATA_KEY,
    PAYLOAD_BITS,
    encode_payload,
    make_metadata_token,
    payload_to_hex,
)

DEFAULT_DETERRENCE_TEXT = (
    "Forensically fingerprinted to this account. "
    "Unauthorized sharing results in immediate batch termination."
)


@dataclass
class EncodeStats:
    delivery_id: int
    fingerprint_hex: str
    pages: int
    slots_total: int = 0
    slots_applied: int = 0
    slots_skipped: int = 0
    embedded_fonts_used: int = 0
    notes: list[str] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return self.__dict__.copy()


def analyze_master(data: bytes) -> dict[str, Any]:
    """Build the reference map for a master PDF (called on upload). Takes the PDF *bytes*."""
    doc = open_pdf(data=data)
    try:
        return build_reference_map(doc)
    finally:
        doc.close()


# ---------------------------------------------------------------------------
# Font handling: redraw each shifted word in the same font / size / colour
# ---------------------------------------------------------------------------

def _strip_subset(name: str) -> str:
    return name.split("+", 1)[1] if len(name) > 7 and name[6] == "+" else name


def _base14_name(span_font: str, flags: int) -> str:
    lower = span_font.lower()
    bold = bool(flags & 16) or "bold" in lower or "black" in lower or "heavy" in lower
    italic = bool(flags & 2) or "italic" in lower or "oblique" in lower
    mono = bool(flags & 8) or any(k in lower for k in ("courier", "mono", "consol"))
    serif = bool(flags & 4) or any(k in lower for k in ("times", "serif", "georgia", "garamond", "cambria", "minion"))
    if mono:
        return {(0, 0): "cour", (1, 0): "cobo", (0, 1): "coit", (1, 1): "cobi"}[(int(bold), int(italic))]
    if serif and "sans" not in lower:
        return {(0, 0): "tiro", (1, 0): "tibo", (0, 1): "tiit", (1, 1): "tibi"}[(int(bold), int(italic))]
    return {(0, 0): "helv", (1, 0): "hebo", (0, 1): "heit", (1, 1): "hebi"}[(int(bold), int(italic))]


def _supports(font, text: str) -> bool:
    try:
        return all(font.has_glyph(ord(ch)) for ch in text)
    except Exception:  # noqa: BLE001
        return False


class _FontResolver:
    """Chooses a font for a redrawn word. Tries the document's own embedded font first.

    ``resolve`` returns ``(fontname, fontbuffer_or_None)``. The embedded font is NOT inserted
    into the page here - the caller inserts it after redactions have been applied.
    """

    def __init__(self, doc, use_embedded: bool) -> None:
        self.doc = doc
        self.use_embedded = use_embedded
        self._buffers: dict[tuple[int, str], Optional[bytes]] = {}
        self._fonts: dict[int, Any] = {}  # id(buffer) -> fitz.Font (avoid re-parsing per word)
        self._base14: dict[str, Any] = {}
        self.embedded_hits = 0

    def _buffer(self, page, span_font: str) -> Optional[bytes]:
        key = (page.number, _strip_subset(span_font))
        if key in self._buffers:
            return self._buffers[key]
        buf: Optional[bytes] = None
        try:
            for entry in page.get_fonts(full=True):
                xref, ext, basefont = entry[0], entry[1], entry[3]
                if _strip_subset(basefont) == key[1] and ext in ("ttf", "otf") and xref > 0:
                    content = self.doc.extract_font(xref)[3]
                    if content:
                        buf = content
                        break
        except Exception:  # noqa: BLE001
            buf = None
        self._buffers[key] = buf
        return buf

    def resolve(self, page, span: dict, text: str, size: float, target_width: float) -> Optional[tuple[str, Optional[bytes]]]:
        """Return (fontname, fontbuffer) for page.insert_text, or None when the word can't be redrawn."""
        if self.use_embedded:
            buf = self._buffer(page, span["font"])
            if buf:
                try:
                    font = self._fonts.get(id(buf))
                    if font is None:
                        font = fitz.Font(fontbuffer=buf)
                        self._fonts[id(buf)] = font
                    if _supports(font, text) and abs(font.text_length(text, size) - target_width) <= 0.06 * target_width:
                        name = "tm" + hashlib.md5(f"{_strip_subset(span['font'])}".encode()).hexdigest()[:8]
                        self.embedded_hits += 1
                        return name, buf
                except Exception:  # noqa: BLE001
                    pass
        name = _base14_name(span["font"], span["flags"])
        if name not in self._base14:
            self._base14[name] = fitz.Font(name)  # built-in Base-14: no file needed
        if not _supports(self._base14[name], text):
            return None
        return name, None


def _collect_spans(page) -> list[dict[str, Any]]:
    spans: list[dict[str, Any]] = []
    for block in page.get_text("dict").get("blocks", []):
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                if not span.get("text", "").strip():
                    continue
                spans.append(
                    {
                        "rect": fitz.Rect(span["bbox"]),
                        "font": span.get("font", "helv"),
                        "size": float(span.get("size", 11)),
                        "flags": int(span.get("flags", 0)),
                        "color": int(span.get("color", 0)),
                        "origin": span.get("origin", (span["bbox"][0], span["bbox"][3])),
                    }
                )
    return spans


def _find_span(spans: list[dict[str, Any]], bbox: list[float]) -> Optional[dict[str, Any]]:
    cx, cy = (bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2
    best, best_area = None, None
    for s in spans:
        r = s["rect"]
        if r.x0 - 0.5 <= cx <= r.x1 + 0.5 and r.y0 - 0.5 <= cy <= r.y1 + 0.5:
            area = r.width * r.height
            if best is None or area < best_area:
                best, best_area = s, area
    return best


def _rgb(color: int) -> tuple[float, float, float]:
    return ((color >> 16) & 255) / 255.0, ((color >> 8) & 255) / 255.0, (color & 255) / 255.0


def _draw_word(page, job: dict[str, Any], inserted: set[str]) -> None:
    """Redraw one word. Embedded font is inserted lazily (after redaction); any failure
    falls back to a built-in Base-14 font so the PDF never fails with 'need font file or buffer'."""
    name, buf = job["font"], job["fontbuf"]
    try:
        if buf is not None and name not in inserted:
            page.insert_font(fontname=name, fontbuffer=buf)
            inserted.add(name)
        page.insert_text(job["point"], job["text"], fontname=name, fontsize=job["size"], color=job["color"])
        return
    except Exception:  # noqa: BLE001
        pass
    safe_text = job["text"].encode("latin-1", "replace").decode("latin-1")
    page.insert_text(job["point"], safe_text, fontname=job["fallback"], fontsize=job["size"], color=job["color"])


# ---------------------------------------------------------------------------
# Footer
# ---------------------------------------------------------------------------

def _wrap(text: str, fontname: str, size: float, max_width: float) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in text.split():
        trial = f"{current} {word}".strip()
        if fitz.get_text_length(trial, fontname=fontname, fontsize=size) <= max_width or not current:
            current = trial
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines[:3]


def _add_footer(page, text: str) -> None:
    size = 7.0
    rect = page.rect
    text = text.encode("latin-1", "replace").decode("latin-1")  # helv is Latin-1 only
    lines = _wrap(text, "helv", size, rect.width - 72)
    y = rect.height - 12 - (len(lines) - 1) * (size + 2)
    for line in lines:
        width = fitz.get_text_length(line, fontname="helv", fontsize=size)
        page.insert_text(
            fitz.Point((rect.width - width) / 2, y),
            line,
            fontname="helv",
            fontsize=size,
            color=(0.4, 0.4, 0.4),  # #666666
            fill_opacity=0.75,
        )
        y += size + 2


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------

def fingerprint_pdf(
    master_bytes: bytes,
    reference_map: dict[str, Any],
    delivery_id: int,
    output_path: str,
    *,
    deterrence_text: str = DEFAULT_DETERRENCE_TEXT,
    secret: str = "change-me",
    use_embedded_fonts: bool = True,
) -> EncodeStats:
    """Create a uniquely fingerprinted copy of the master PDF (given as bytes) at ``output_path``."""
    bits = encode_payload(delivery_id)
    stats = EncodeStats(delivery_id=delivery_id, fingerprint_hex=payload_to_hex(bits), pages=reference_map["page_count"])

    doc = open_pdf(data=master_bytes)
    try:
        resolver = _FontResolver(doc, use_embedded_fonts)
        for page_map in reference_map["pages"]:
            if page_map["index"] >= doc.page_count or not page_map["lines"]:
                continue
            page = doc[page_map["index"]]
            spans = _collect_spans(page)
            jobs: list[dict[str, Any]] = []

            for line in page_map["lines"]:
                for j, k in enumerate(line["slots"]):
                    stats.slots_total += 1
                    word = line["words"][k]
                    bbox = word["b"]
                    span = _find_span(spans, bbox)
                    if bbox[0] < 1 or bbox[2] > page.rect.width - 1:
                        span = None  # word touches the page boundary (possibly clipped) - leave it alone
                    if span is None:
                        stats.slots_skipped += 1
                        continue
                    resolved = resolver.resolve(page, span, word["t"], span["size"], bbox[2] - bbox[0])
                    if resolved is None:
                        stats.slots_skipped += 1
                        continue
                    font_name, font_buf = resolved
                    bit = int(bits[(line["slot_start"] + j) % PAYLOAD_BITS])
                    shift = SHIFT_PT if bit else -SHIFT_PT
                    height = bbox[3] - bbox[1]
                    mid = (bbox[1] + bbox[3]) / 2
                    jobs.append(
                        {
                            "redact": fitz.Rect(bbox[0] + 0.15, mid - 0.2 * height, bbox[2] - 0.15, mid + 0.2 * height),
                            "point": fitz.Point(bbox[0] + shift, span["origin"][1]),
                            "text": word["t"],
                            "font": font_name,
                            "fontbuf": font_buf,
                            "fallback": _base14_name(span["font"], span["flags"]),
                            "size": span["size"],
                            "color": _rgb(span["color"]),
                        }
                    )

            if not jobs:
                continue
            # Remove the original words (true removal, so text extraction never sees duplicates)...
            for job in jobs:
                page.add_redact_annot(job["redact"], fill=False)
            page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)
            # ...and redraw them with the micro-shift. Embedded fonts are registered NOW (post-redaction).
            inserted: set[str] = set()
            for job in jobs:
                _draw_word(page, job, inserted)
                stats.slots_applied += 1

        for page in doc:
            _add_footer(page, deterrence_text)

        # Fallback layer: encrypted payload hash in a custom metadata key.
        doc.set_metadata({**(doc.metadata or {}), "producer": "TraceMark", "creator": "TraceMark"})
        info = doc.xref_get_key(-1, "Info")
        if info[0] == "xref":
            info_xref = int(info[1].split()[0])
            doc.xref_set_key(info_xref, METADATA_KEY, fitz.get_pdf_str(make_metadata_token(delivery_id, secret)))

        stats.embedded_fonts_used = resolver.embedded_hits
        doc.save(output_path, garbage=3, deflate=True)
    finally:
        doc.close()
    return stats
