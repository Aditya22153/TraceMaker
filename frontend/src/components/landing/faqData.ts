export const FAQ: [string, string][] = [
  ["Can buyers see the fingerprint?", "No. Selected word gaps move by 0.35 pt, and the words keep their original font, size and colour. A small grey footer can warn against sharing."],
  ["Can one page identify the buyer?", "Usually, yes. The code repeats across the document, so a single page holds several copies of it. Pages need lines of at least six words to carry the code."],
  ["Does it survive Print to PDF?", "Yes. It survives saving again, uploading again and vector Print to PDF exports, because the scanner compares the ratios between gaps."],
  ["What does it not survive?", "Screenshots, photos, OCR, retyping and Print as image remove the layout fingerprint. TraceMark traces text based PDF copies only."],
  ["Can I upload scanned PDFs?", "No. A master needs real text, so image only scans are rejected at upload."],
  ["Is the buyer’s name printed in the file?", "No. The name is never printed on the page, so there is nothing to crop out."],
  ["How are copies sent after payment?", "A verified Razorpay webhook creates the copy when a payment is captured. The download link can go by email or WhatsApp once you connect those services. You can also issue copies by hand."],
  ["Can I delete my data?", "Yes. You can delete your account, uploaded PDFs, delivery records, API keys and consent logs from Settings."],
];
