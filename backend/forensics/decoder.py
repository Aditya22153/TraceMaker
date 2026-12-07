"""3-second leak tracer.

Aligns the words of a leaked PDF against the master's ``reference_map_json`` line by line,
measures whether each carrier word moved right (1) or left (0) relative to the baseline
(using scale-normalised gap ratios, so page scaling / "Print to PDF" offsets cancel out),
majority-votes across all repeated copies of the 32-bit payload and validates the CRC.
"""
from __future__ import annotations

import time
from collections import defaultdict
from typing import Any, Optional

from .layout import (
    MAX_SIGNAL_PT,
    MIN_SIGNAL_PT,
    extract_lines,
    fitz,
    norm_token,
    open_pdf,
)
from .payload import METADATA_KEY, PAYLOAD_BITS, decode_payload, read_metadata_token


def read_metadata_delivery_id(doc, secret: str) -> Optional[int]:
    """Fast-check: decrypt the metadata fallback token (None if absent / forged)."""
    try:
        info = doc.xref_get_key(-1, "Info")
        if info[0] != "xref":
            return None
        info_xref = int(info[1].split()[0])
        kind, value = doc.xref_get_key(info_xref, METADATA_KEY)
        if kind == "null" or not value:
            return None
        if value.startswith("(") and value.endswith(")"):
            value = value[1:-1]
        return read_metadata_token(value, secret)
    except Exception:  # noqa: BLE001
        return None


def _signature(words: list[dict[str, Any]]) -> tuple[str, ...]:
    return tuple(norm_token(w["t"]) for w in words)


def _build_signature_index(reference_map: dict[str, Any]) -> dict[tuple[str, ...], list[tuple[int, int]]]:
    index: dict[tuple[str, ...], list[tuple[int, int]]] = defaultdict(list)
    for pi, page in enumerate(reference_map["pages"]):
        for li, line in enumerate(page["lines"]):
            index[_signature(line["words"])].append((pi, li))
    return index


def decode_pdf(pdf_bytes: bytes, reference_map: dict[str, Any], secret: str = "change-me") -> dict[str, Any]:
    """Decode the forensic payload of ``pdf_bytes`` against one master reference map."""
    started = time.perf_counter()
    doc = open_pdf(data=pdf_bytes)
    try:
        metadata_id = read_metadata_delivery_id(doc, secret)
        sig_index = _build_signature_index(reference_map)

        votes = [[0, 0] for _ in range(PAYLOAD_BITS)]  # [votes for 0, votes for 1]
        matched_lines = 0
        matched_pages: set[int] = set()
        slots_measured = 0

        for page in doc:
            leaked_lines = [l for l in extract_lines(page) if len(l["words"]) >= 6]
            if not leaked_lines:
                continue
            leaked_h = page.rect.height or 1.0

            # 1) which master page does this leaked page correspond to?
            page_votes: dict[int, float] = defaultdict(float)
            for line in leaked_lines:
                cands = sig_index.get(_signature(line["words"]))
                if cands:
                    for pi, _ in cands:
                        page_votes[pi] += 1.0 / len(cands)
            if not page_votes:
                continue
            master_pi = max(page_votes, key=lambda k: page_votes[k])
            master_page = reference_map["pages"][master_pi]
            master_h = master_page["height"] or 1.0
            used: set[int] = set()

            # 2) align lines and measure shifts
            for line in leaked_lines:
                cands = [li for (pi, li) in sig_index.get(_signature(line["words"]), []) if pi == master_pi and li not in used]
                if not cands:
                    continue
                y_ratio = line["y"] / leaked_h
                li = min(cands, key=lambda c: abs(master_page["lines"][c]["y"] / master_h - y_ratio))
                used.add(li)
                m_line = master_page["lines"][li]
                m_words, l_words = m_line["words"], line["words"]

                m_span = m_words[-1]["b"][2] - m_words[0]["b"][0]
                l_span = l_words[-1]["b"][2] - l_words[0]["b"][0]
                if m_span <= 0 or l_span <= 0:
                    continue
                scale = l_span / m_span  # cancels page scaling / print-to-PDF resizing
                matched_lines += 1
                matched_pages.add(master_pi)

                for j, k in enumerate(m_line["slots"]):
                    leaked_gap = l_words[k]["b"][0] - l_words[k - 1]["b"][2]
                    master_gap = m_words[k]["b"][0] - m_words[k - 1]["b"][2]
                    delta = leaked_gap / scale - master_gap  # in master points
                    slots_measured += 1
                    if abs(delta) < MIN_SIGNAL_PT or abs(delta) > MAX_SIGNAL_PT:
                        continue  # abstain: no usable signal in this slot
                    bit = 1 if delta > 0 else 0
                    votes[(m_line["slot_start"] + j) % PAYLOAD_BITS][bit] += 1

        breakdown = []
        decided = []
        agreeing = total = covered = 0
        for pos, (v0, v1) in enumerate(votes):
            n = v0 + v1
            bit = 1 if v1 > v0 else 0
            decided.append(bit)
            if n:
                covered += 1
                agreeing += max(v0, v1)
                total += n
            breakdown.append(
                {
                    "position": pos,
                    "bit": bit if n else None,
                    "votes_0": v0,
                    "votes_1": v1,
                    "agreement": round(100.0 * max(v0, v1) / n, 1) if n else 0.0,
                    "section": "id" if pos < 24 else "crc",
                }
            )

        delivery_id, crc_ok = (None, False)
        if covered == PAYLOAD_BITS:
            delivery_id, crc_ok = decode_payload(decided)
        confidence = round(100.0 * agreeing / total, 1) if total else 0.0
        eligible = reference_map.get("eligible_lines", 0) or 1

        return {
            "delivery_id": delivery_id,
            "crc_ok": crc_ok,
            "confidence": confidence if crc_ok else min(confidence, 49.9) if total else 0.0,
            "raw_agreement": confidence,
            "bits": "".join(str(b) for b in decided),
            "bits_covered": covered,
            "bit_breakdown": breakdown,
            "votes_total": total,
            "copies_observed": round(total / PAYLOAD_BITS, 2),
            "lines_matched": matched_lines,
            "line_coverage": round(100.0 * matched_lines / eligible, 1),
            "pages_matched": len(matched_pages),
            "pages_scanned": doc.page_count,
            "slots_measured": slots_measured,
            "metadata_delivery_id": metadata_id,
            "elapsed_ms": int((time.perf_counter() - started) * 1000),
        }
    finally:
        doc.close()
