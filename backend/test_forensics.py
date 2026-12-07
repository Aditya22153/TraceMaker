"""Standalone self-test for the TraceMark forensic engine (no server / database needed).

    python test_forensics.py

Creates a sample master PDF, fingerprints it for a mock buyer, runs the decoder and asserts
that the decoded delivery_id matches with > 90 % confidence. Also checks robustness against a
"Print to PDF" style re-render (scaled + offset), partial leaks, clean masters and bad input.
"""
from __future__ import annotations

import os
import random
import sys
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from forensics.decoder import decode_pdf  # noqa: E402
from forensics.encoder import analyze_master, fingerprint_pdf  # noqa: E402
from forensics.layout import InvalidPdfError, fitz, open_pdf  # noqa: E402
from forensics.payload import crc8, decode_payload, encode_payload, make_metadata_token, read_metadata_token  # noqa: E402

SECRET = "unit-test-secret"
VOCAB = (
    "physics chemistry organic reaction mechanism equilibrium thermodynamics enthalpy entropy "
    "vector scalar momentum velocity acceleration quantum photon electron orbital periodic "
    "calculus integral derivative limit matrix eigenvalue probability distribution variance "
    "revision strategy mock test solution chapter exercise numerical concept formula theorem "
    "students practice previous year question paper analysis rank percentile syllabus"
).split()


def make_sample_pdf(path: str, pages: int = 3, seed: int = 7) -> None:
    rng = random.Random(seed)
    doc = fitz.open()
    for p in range(pages):
        page = doc.new_page()  # A4
        font = "tiro" if p % 2 == 0 else "helv"
        page.insert_text((60, 70), f"Chapter {p + 1}: Master Study Notes", fontname="hebo", fontsize=16)
        y = 105
        while y < page.rect.height - 70:
            words = [rng.choice(VOCAB) for _ in range(rng.randint(8, 12))]
            words[0] = words[0].capitalize()
            while fitz.get_text_length(" ".join(words) + ".", fontname=font, fontsize=11) > page.rect.width - 130:
                words.pop()
            page.insert_text((60, y), " ".join(words) + ".", fontname=font, fontsize=11)
            y += 16
    doc.save(path)
    doc.close()


def print_to_pdf(src_path: str, dst_path: str, scale: float = 0.88, dx: float = 22.0, dy: float = 14.0) -> None:
    """Simulate 'Print to PDF' with different margins: re-render every page scaled + offset."""
    src = fitz.open(src_path)
    out = fitz.open()
    for page in src:
        w, h = page.rect.width, page.rect.height
        new = out.new_page(width=w, height=h)
        new.show_pdf_page(fitz.Rect(dx, dy, dx + w * scale, dy + h * scale), src, page.number)
    out.save(dst_path)
    out.close()
    src.close()


def keep_pages(src_path: str, dst_path: str, pages: list[int]) -> None:
    src = fitz.open(src_path)
    src.select(pages)
    src.save(dst_path)
    src.close()


def check(name: str, condition: bool, detail: str = "") -> None:
    print(f"  [{'PASS' if condition else 'FAIL'}] {name}{(' - ' + detail) if detail else ''}")
    if not condition:
        raise AssertionError(f"{name} failed. {detail}")


def read(path: str) -> bytes:
    with open(path, "rb") as fh:
        return fh.read()


def words_of(path: str) -> list[str]:
    doc = fitz.open(path)
    out: list[str] = []
    for page in doc:
        out.extend(w[4] for w in sorted(page.get_text("words"), key=lambda w: (round(w[1]), w[0])))
    doc.close()
    return out


def main() -> None:
    print("TraceMark forensic self-test\n")
    with tempfile.TemporaryDirectory() as tmp:
        master = os.path.join(tmp, "master.pdf")
        make_sample_pdf(master)

        print("1. Payload encoding")
        bits = encode_payload(1337)
        check("payload is 32 bits (24 id + 8 crc)", len(bits) == 32)
        check("crc round-trip", decode_payload(bits) == (1337, True))
        flipped = bits[:5] + ("1" if bits[5] == "0" else "0") + bits[6:]
        check("crc detects a flipped bit", decode_payload(flipped)[1] is False)
        check("crc8 known value", crc8(b"123456789") == 0xF4)
        token = make_metadata_token(1337, SECRET)
        check("metadata token round-trip", read_metadata_token(token, SECRET) == 1337)
        check("metadata token rejects wrong secret", read_metadata_token(token, "other") is None)

        print("2. Master analysis")
        reference_map = analyze_master(master)
        print(f"     eligible lines: {reference_map['eligible_lines']}, carrier slots: {reference_map['total_slots']}")
        check("master has enough carrier slots", reference_map["total_slots"] >= 96)

        print("3. Fingerprint + decode (mock buyer, delivery_id=1337)")
        delivery_id = 1337
        fingerprinted = os.path.join(tmp, "buyer_1337.pdf")
        stats = fingerprint_pdf(master, reference_map, delivery_id, fingerprinted, secret=SECRET)
        print(f"     slots applied: {stats.slots_applied}/{stats.slots_total}, skipped: {stats.slots_skipped}")
        check("most slots were embedded", stats.slots_applied >= 0.95 * stats.slots_total)

        t0 = time.perf_counter()
        result = decode_pdf(read(fingerprinted), reference_map, SECRET)
        elapsed = time.perf_counter() - t0
        print(f"     decoded id={result['delivery_id']} confidence={result['confidence']}% copies={result['copies_observed']} in {elapsed:.2f}s")
        check("decoded delivery_id matches", result["delivery_id"] == delivery_id)
        check("confidence > 90%", result["confidence"] > 90.0, f"{result['confidence']}%")
        check("decoded in under 3 seconds", elapsed < 3.0, f"{elapsed:.2f}s")
        check("metadata fallback agrees", result["metadata_delivery_id"] == delivery_id)

        master_words = [w for w in words_of(master)]
        out_words = [w for w in words_of(fingerprinted)]
        footer_words = "Forensically fingerprinted to this account. Unauthorized sharing results in immediate batch termination.".split()
        leftover = list(out_words)
        for w in footer_words * 3:
            if w in leftover:
                leftover.remove(w)
        check("document text is unchanged (no duplicate/lost words)", sorted(leftover) == sorted(master_words))

        print("4. Different buyer produces a different fingerprint")
        other = os.path.join(tmp, "buyer_424242.pdf")
        fingerprint_pdf(master, reference_map, 424242, other, secret=SECRET)
        r2 = decode_pdf(read(other), reference_map, SECRET)
        check("second buyer decoded correctly", r2["delivery_id"] == 424242 and r2["confidence"] > 90)

        print("5. 'Print to PDF' re-render (scaled to 88% + margin offset)")
        printed = os.path.join(tmp, "printed.pdf")
        print_to_pdf(fingerprinted, printed)
        r3 = decode_pdf(read(printed), reference_map, SECRET)
        print(f"     decoded id={r3['delivery_id']} confidence={r3['confidence']}% metadata={r3['metadata_delivery_id']}")
        check("survives print-to-PDF (layout layer)", r3["delivery_id"] == delivery_id and r3["confidence"] > 90)
        check("metadata layer is stripped by the re-print (as expected)", r3["metadata_delivery_id"] is None)

        print("6. Partial leak (only page 2 of 3)")
        partial = os.path.join(tmp, "partial.pdf")
        keep_pages(fingerprinted, partial, [1])
        r4 = decode_pdf(read(partial), reference_map, SECRET)
        check("single page is enough to trace the buyer", r4["delivery_id"] == delivery_id and r4["confidence"] > 90)

        print("7. Negative controls")
        r5 = decode_pdf(read(master), reference_map, SECRET)
        check("clean master yields no match", r5["delivery_id"] is None)
        try:
            decode_pdf(b"this is not a pdf", reference_map, SECRET)
            check("garbage input rejected", False)
        except InvalidPdfError:
            check("garbage input rejected", True)
        truncated = read(fingerprinted)[:600]
        try:
            decode_pdf(truncated, reference_map, SECRET)
            check("truncated PDF rejected", False)
        except InvalidPdfError:
            check("truncated PDF rejected", True)

        doc = open_pdf(path=fingerprinted)
        check("fingerprinted PDF opens cleanly", doc.page_count == 3)
        doc.close()

    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    try:
        main()
    except AssertionError as exc:
        print(f"\nSELF-TEST FAILED: {exc}")
        sys.exit(1)
