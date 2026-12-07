/**
 * Particle target shapes. Every generator returns `n` points (x, y, z) plus an "accent" weight per point:
 *   0   = base colour, 0..1 = blend towards accent colour, 2 = alert colour (red).
 * Shapes live roughly inside x ∈ [-1.6, 1.6], y ∈ [-1, 1].
 */

export type ShapeName = "document" | "fingerprint" | "distribution" | "scanner" | "match" | "ledger" | "stack" | "shield";

export interface ShapeData {
  pos: Float32Array;
  accent: Float32Array;
}

type Rng = () => number;
type Pt = [number, number, number, number];
interface Part {
  weight: number;
  sample: (u: number, r: Rng) => Pt;
}

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- primitives
const jitter = (r: Rng, a = 0.012) => (r() - 0.5) * 2 * a;

const line = (x0: number, y0: number, x1: number, y1: number, z = 0, accent = 0, w = 1): Part => ({
  weight: w * Math.max(0.05, Math.hypot(x1 - x0, y1 - y0)),
  sample: (u, r) => [x0 + (x1 - x0) * u + jitter(r), y0 + (y1 - y0) * u + jitter(r), z + jitter(r, 0.015), accent],
});

const polyline = (pts: [number, number][], closed: boolean, z = 0, accent = 0, w = 1): Part => {
  const segs: [number, number, number, number, number][] = [];
  let total = 0;
  const count = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push([a[0], a[1], b[0], b[1], len]);
    total += len;
  }
  return {
    weight: w * total,
    sample: (u, r) => {
      let d = u * total;
      for (const s of segs) {
        if (d <= s[4] || s === segs[segs.length - 1]) {
          const t = s[4] ? Math.min(1, d / s[4]) : 0;
          return [s[0] + (s[2] - s[0]) * t + jitter(r), s[1] + (s[3] - s[1]) * t + jitter(r), z + jitter(r, 0.015), accent];
        }
        d -= s[4];
      }
      return [0, 0, z, accent];
    },
  };
};

const rect = (cx: number, cy: number, w: number, h: number, z = 0, accent = 0, wt = 1): Part =>
  polyline(
    [
      [cx - w / 2, cy + h / 2],
      [cx + w / 2, cy + h / 2],
      [cx + w / 2, cy - h / 2],
      [cx - w / 2, cy - h / 2],
    ],
    true,
    z,
    accent,
    wt,
  );

const rectFill = (cx: number, cy: number, w: number, h: number, z = 0, accent = 0, density = 60): Part => ({
  weight: w * h * density,
  sample: (_u, r) => [cx + (r() - 0.5) * w, cy + (r() - 0.5) * h, z + jitter(r, 0.015), accent],
});

const ellipse = (cx: number, cy: number, rx: number, ry: number, z = 0, accent = 0, a0 = 0, a1 = Math.PI * 2, w = 1): Part => ({
  weight: w * (Math.PI * (rx + ry) * ((a1 - a0) / (Math.PI * 2))),
  sample: (u, r) => {
    const a = a0 + (a1 - a0) * u;
    return [cx + Math.cos(a) * rx + jitter(r), cy + Math.sin(a) * ry + jitter(r), z + jitter(r, 0.015), accent];
  },
});

const disc = (cx: number, cy: number, rad: number, z = 0, accent = 0, density = 70): Part => ({
  weight: Math.PI * rad * rad * density,
  sample: (_u, r) => {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * rad;
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, z + jitter(r, 0.015), accent];
  },
});

const bezier = (p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number], z = 0, accent = 0, w = 1): Part => ({
  weight: w * (Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) * 1.15),
  sample: (u, r) => {
    const t = u;
    const m = 1 - t;
    const x = m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0];
    const y = m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1];
    return [x + jitter(r), y + jitter(r), z + jitter(r, 0.015), accent];
  },
});

function build(n: number, parts: Part[], seed: number): ShapeData {
  const r = mulberry32(seed);
  const total = parts.reduce((s, p) => s + p.weight, 0);
  const pos = new Float32Array(n * 3);
  const accent = new Float32Array(n);
  let idx = 0;
  parts.forEach((part, pi) => {
    const count = pi === parts.length - 1 ? n - idx : Math.round((n * part.weight) / total);
    for (let j = 0; j < count && idx < n; j++, idx++) {
      const u = (j + r()) / count;
      const p = part.sample(u, r);
      pos[idx * 3] = p[0];
      pos[idx * 3 + 1] = p[1];
      pos[idx * 3 + 2] = p[2];
      accent[idx] = p[3];
    }
  });
  while (idx < n) {
    // rounding leftovers: duplicate random earlier points
    const k = Math.floor(r() * Math.max(1, idx));
    pos.copyWithin(idx * 3, k * 3, k * 3 + 3);
    accent[idx] = accent[k];
    idx++;
  }
  return { pos, accent };
}

// ---------------------------------------------------------------- composite pieces
/** A sheet of paper with text lines; glowing marks on the lines are the "shifted word gaps". */
function docParts(cx: number, cy: number, z: number, s: number, seed: number, glow = true): Part[] {
  const w = 1.1 * s;
  const h = 1.5 * s;
  const r = mulberry32(seed);
  const parts: Part[] = [];
  const fold = 0.26 * s;
  parts.push(
    polyline(
      [
        [cx - w / 2, cy + h / 2],
        [cx + w / 2 - fold, cy + h / 2],
        [cx + w / 2, cy + h / 2 - fold],
        [cx + w / 2, cy - h / 2],
        [cx - w / 2, cy - h / 2],
      ],
      true,
      z,
      0,
      1.6,
    ),
  );
  parts.push(line(cx + w / 2 - fold, cy + h / 2, cx + w / 2 - fold, cy + h / 2 - fold, z, 0.4, 1));
  parts.push(line(cx + w / 2 - fold, cy + h / 2 - fold, cx + w / 2, cy + h / 2 - fold, z, 0.4, 1));
  parts.push(rectFill(cx - w * 0.12, cy + h * 0.33, w * 0.5, 0.05 * s, z, 0.7, 700));
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const y = cy + h * 0.2 - i * (h * 0.082);
    const len = w * (0.62 + r() * 0.2);
    const x0 = cx - w * 0.38;
    // split a line into "words" separated by gaps; gaps glow
    const gaps = glow ? [0.28 + r() * 0.08, 0.62 + r() * 0.08] : [];
    const seg: Part = {
      weight: len * 1.1,
      sample: (u, rr) => {
        const x = x0 + len * u;
        const near = gaps.some((g) => Math.abs(u - g) < 0.022);
        return [x + jitter(rr, 0.004), y + jitter(rr, 0.006), z + jitter(rr, 0.012), near ? 1 : 0.0];
      },
    };
    parts.push(seg);
  }
  return parts;
}

function shieldPts(cx: number, cy: number, s: number): [number, number][] {
  return [
    [0, 0.95],
    [0.8, 0.72],
    [0.8, 0.1],
    [0.55, -0.5],
    [0, -0.95],
    [-0.55, -0.5],
    [-0.8, 0.1],
    [-0.8, 0.72],
  ].map(([x, y]) => [cx + x * s, cy + y * s] as [number, number]);
}

// ---------------------------------------------------------------- shapes
const GENERATORS: Record<ShapeName, (n: number) => ShapeData> = {
  document: (n) => build(n, docParts(0, 0, 0, 1.28, 11), 101),

  stack: (n) =>
    build(
      n,
      [...docParts(-0.98, 0.05, -0.28, 0.82, 21), ...docParts(0, 0, 0, 0.98, 22), ...docParts(0.98, -0.05, 0.28, 0.82, 23)],
      102,
    ),

  fingerprint: (n) => {
    const parts: Part[] = [];
    const r = mulberry32(7);
    for (let k = 0; k < 10; k++) {
      const rx = 0.09 + 0.083 * k;
      const ry = rx * 1.15;
      const gap = r() * Math.PI * 2;
      const gw = 0.35 + r() * 0.35;
      const a0 = gap + gw;
      const a1 = gap + Math.PI * 2 - gw;
      parts.push({
        weight: (Math.PI * (rx + ry) * (a1 - a0)) / (Math.PI * 2),
        sample: (u, rr) => {
          const a = a0 + (a1 - a0) * u;
          const mark = Math.sin(a * 5 + k * 1.7) > 0.93;
          return [Math.cos(a) * rx + jitter(rr, 0.006), Math.sin(a) * ry + jitter(rr, 0.006), jitter(rr, 0.02), mark ? 1 : 0];
        },
      });
    }
    // 32 payload bits around the print
    for (let b = 0; b < 32; b++) {
      const a = (b / 32) * Math.PI * 2;
      parts.push({
        weight: 1.15,
        sample: (_u, rr) => {
          const t = rr() * 0.07;
          return [Math.cos(a) * (1.3 + t) + jitter(rr, 0.01), Math.sin(a) * (0.98 + t * 0.7) + jitter(rr, 0.01), jitter(rr, 0.03), 1];
        },
      });
    }
    return build(n, parts, 103);
  },

  distribution: (n) => {
    const parts: Part[] = [...docParts(-1.2, 0, 0, 0.62, 31, true)];
    const nodes = 6;
    for (let i = 0; i < nodes; i++) {
      const y = -0.85 + (i * 1.7) / (nodes - 1);
      parts.push(bezier([-0.82, 0], [-0.2, 0], [0.2, y], [0.92, y], 0, i % 2 ? 0.6 : 0, 1.4));
      parts.push(ellipse(1.04, y, 0.11, 0.11, 0, 1, 0, Math.PI * 2, 2));
      parts.push(disc(1.04, y, 0.05, 0, 1, 90));
      parts.push(line(1.27, y, 1.62, y, 0, 0.5, 1.2));
    }
    return build(n, parts, 104);
  },

  scanner: (n) => {
    const parts: Part[] = [...docParts(-0.25, 0, -0.05, 1.12, 41, false)];
    parts.push(ellipse(0.5, -0.12, 0.52, 0.52, 0.1, 1, 0, Math.PI * 2, 2.4));
    parts.push(ellipse(0.5, -0.12, 0.49, 0.49, 0.1, 1, 0, Math.PI * 2, 1.2));
    parts.push(line(0.5 + 0.37, -0.12 - 0.37, 1.12, -0.8, 0.1, 1, 2.2));
    parts.push(line(0.5 + 0.4, -0.12 - 0.4, 1.15, -0.77, 0.1, 1, 1.2));
    parts.push(disc(0.5, -0.12, 0.47, 0.1, 0.35, 28));
    return build(n, parts, 105);
  },

  match: (n) => {
    const dx = -0.42;
    const parts: Part[] = [];
    parts.push(polyline(shieldPts(dx, 0, 1), true, 0, 0, 2));
    parts.push(polyline(shieldPts(dx, 0, 0.9), true, 0, 0, 1));
    parts.push(ellipse(dx, 0.3, 0.2, 0.2, 0.05, 1, 0, Math.PI * 2, 2));
    parts.push(disc(dx, 0.3, 0.17, 0.05, 0.9, 80));
    parts.push(ellipse(dx, -0.34, 0.42, 0.36, 0.05, 1, 0, Math.PI, 2.2));
    parts.push(disc(dx, -0.45, 0.3, 0.05, 0.7, 25));
    // data rows
    parts.push(line(0.75, 0.55, 1.6, 0.55, 0.05, 1, 2));
    parts.push(line(0.75, 0.25, 1.45, 0.25, 0.05, 0.6, 1.4));
    parts.push(line(0.75, -0.02, 1.55, -0.02, 0.05, 0.6, 1.4));
    parts.push(line(0.75, -0.29, 1.3, -0.29, 0.05, 0.6, 1.4));
    // confidence ring
    parts.push(ellipse(1.12, -0.7, 0.2, 0.2, 0.05, 1, -0.4, Math.PI * 1.5, 2.5));
    parts.push(ellipse(1.12, -0.7, 0.2, 0.2, 0.05, 0.1, Math.PI * 1.5, Math.PI * 1.6, 0.4));
    return build(n, parts, 106);
  },

  ledger: (n) => {
    const parts: Part[] = [];
    parts.push(rect(0, 0, 2.9, 1.8, 0, 0, 1.8));
    parts.push(line(-1.45, 0.58, 1.45, 0.58, 0, 0.8, 2));
    parts.push(rectFill(-0.9, 0.74, 0.9, 0.05, 0, 0.8, 600));
    const rowsY = [0.34, 0.08, -0.18, -0.44, -0.7];
    rowsY.forEach((y, i) => {
      parts.push(line(-1.45, y - 0.13, 1.45, y - 0.13, 0, 0, 0.8));
      parts.push(line(-1.3, y, -0.6 - (i % 3) * 0.12, y, 0, 0, 1.2));
      parts.push(line(-0.3, y, 0.25 + (i % 2) * 0.15, y, 0, 0, 1.2));
      const revoked = i === 2;
      parts.push(rect(1.02, y, 0.5, 0.12, 0, revoked ? 2 : 1, 1.6));
      if (revoked) parts.push(line(-1.38, y, 1.38, y, 0.04, 2, 1.8));
    });
    parts.push(line(-0.42, 0.58, -0.42, -0.83, 0, 0, 0.6));
    parts.push(line(0.62, 0.58, 0.62, -0.83, 0, 0, 0.6));
    return build(n, parts, 107);
  },

  shield: (n) => {
    const parts: Part[] = [];
    parts.push(polyline(shieldPts(0, 0, 1), true, 0, 0, 2.2));
    parts.push(polyline(shieldPts(0, 0, 0.86), true, 0, 0.3, 1.2));
    parts.push(ellipse(0, 0.22, 0.15, 0.15, 0.05, 1, 0, Math.PI * 2, 2.5));
    parts.push(disc(0, 0.22, 0.12, 0.05, 1, 90));
    parts.push(polyline([[0, 0.12], [0.11, -0.3], [-0.11, -0.3]], true, 0.05, 1, 2));
    parts.push(rectFill(0, -0.5, 0.5, 0.04, 0.05, 0.6, 300));
    return build(n, parts, 108);
  },
};

const cache = new Map<string, ShapeData>();

export function getShape(name: ShapeName, n: number): ShapeData {
  const key = `${name}:${n}`;
  let s = cache.get(key);
  if (!s) {
    s = GENERATORS[name](n);
    cache.set(key, s);
  }
  return s;
}

export interface Palette {
  base: string;
  accent: string;
  alert: string;
}

export const PALETTES: Record<ShapeName, Palette> = {
  document: { base: "#8f98ff", accent: "#34d399", alert: "#ff5d73" },
  stack: { base: "#8f98ff", accent: "#5eead4", alert: "#ff5d73" },
  fingerprint: { base: "#7aa2ff", accent: "#34d399", alert: "#ff5d73" },
  distribution: { base: "#7dd3fc", accent: "#34d399", alert: "#ff5d73" },
  scanner: { base: "#8f98ff", accent: "#fbbf24", alert: "#ff5d73" },
  match: { base: "#34d399", accent: "#f8fafc", alert: "#ff5d73" },
  ledger: { base: "#8f98ff", accent: "#34d399", alert: "#ff5d73" },
  shield: { base: "#8f98ff", accent: "#34d399", alert: "#ff5d73" },
};
