/** Mirrors backend/forensics/payload.py: 24 bit delivery id followed by CRC-8 (poly 0x07). */
export function crc8(bytes: number[]) {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc & 0x80 ? (crc << 1) ^ 0x07 : crc << 1) & 0xff;
  }
  return crc;
}

/** Demo only: turns a typed name into a stand in delivery id. Real ids come from the database. */
export function demoId(name: string) {
  let h = 2166136261;
  for (const c of name.trim().toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 0xffffff) + 1;
}

export function payload(id: number) {
  const crc = crc8([(id >> 16) & 255, (id >> 8) & 255, id & 255]);
  return {
    bits: (id.toString(2).padStart(24, "0") + crc.toString(2).padStart(8, "0")).split("").map(Number),
    hex: (id.toString(16).padStart(6, "0") + crc.toString(16).padStart(2, "0")).toUpperCase(),
  };
}
