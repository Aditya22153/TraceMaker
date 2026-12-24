export const XRAY_BUYER = {
  name: "Asha Verma",
  deliveryId: 48213,
  fingerprint: "3F9A21C7",
  phone: "+91 98••• ••233",
};

/** words = relative widths, shifted = indexes of gaps that carry a ±0.35 pt nudge, fill = line length in %. */
export const XRAY_LINES: { words: number[]; shifted: number[]; fill: number }[] = [
  { words: [5, 3, 6, 4, 5], shifted: [1], fill: 100 },
  { words: [4, 6, 3, 5, 4, 3], shifted: [], fill: 100 },
  { words: [6, 4, 5, 3, 6], shifted: [0, 3], fill: 100 },
  { words: [3, 5, 4, 6], shifted: [], fill: 72 },
  { words: [5, 4, 6, 3, 4, 5], shifted: [2], fill: 100 },
  { words: [4, 6, 5, 4, 3], shifted: [], fill: 100 },
  { words: [6, 3, 4, 5, 6], shifted: [1, 4], fill: 100 },
  { words: [5, 5, 3, 4], shifted: [], fill: 58 },
  { words: [4, 3, 6, 5, 4, 5], shifted: [3], fill: 100 },
  { words: [6, 5, 4, 3, 5], shifted: [], fill: 100 },
  { words: [3, 6, 5, 4, 6], shifted: [0], fill: 100 },
  { words: [5, 4, 3, 6], shifted: [], fill: 66 },
];

export interface SampleResult {
  matched: boolean;
  confidence: number;
  message: string;
  buyer?: { name: string; phone: string; email: string; paymentId: string; downloaded: string; fingerprint: string };
}

export interface Sample {
  id: string;
  file: string;
  detail: string;
  ms: number;
  result: SampleResult;
}

export const SAMPLES: Sample[] = [
  {
    id: "reprint",
    file: "Module3_reprinted.pdf",
    detail: "Exported again via Print to PDF · 14 pages",
    ms: 1840,
    result: {
      matched: true,
      confidence: 96.8,
      message: "Leak traced to Asha Verma.",
      buyer: {
        name: "Asha Verma",
        phone: "+91 98••• ••233",
        email: "asha@••••••.com",
        paymentId: "pay_Q8x2…K1",
        downloaded: "12 Mar 2026 · 21:47:03",
        fingerprint: "3F9A21C7",
      },
    },
  },
  {
    id: "single",
    file: "Telegram_forward_p7.pdf",
    detail: "A single page forwarded on Telegram",
    ms: 2150,
    result: {
      matched: true,
      confidence: 91.4,
      message: "Leak traced to Rohan Mehta.",
      buyer: {
        name: "Rohan Mehta",
        phone: "+91 90••• ••481",
        email: "rohan@••••••.in",
        paymentId: "pay_Q9k4…7P",
        downloaded: "03 Apr 2026 · 09:12:40",
        fingerprint: "A71C05E2",
      },
    },
  },
  {
    id: "unrelated",
    file: "Random_invoice.pdf",
    detail: "Not derived from any master",
    ms: 1500,
    result: {
      matched: false,
      confidence: 0,
      message: "This PDF does not appear to be derived from any of your master documents.",
    },
  },
];

export const SCAN_STEPS = [
  "Extracting word geometry…",
  "Aligning lines against the master…",
  "Normalising gap ratios…",
  "Majority-voting repeated payloads…",
  "Validating CRC-8 checksum…",
];

/** 8 hex chars -> 32 bits (24-bit id + 8-bit CRC) for the demo bit grid. */
export function hexToBits(hex: string): number[] {
  return hex
    .padStart(8, "0")
    .split("")
    .flatMap((c) => parseInt(c, 16).toString(2).padStart(4, "0").split("").map(Number));
}
