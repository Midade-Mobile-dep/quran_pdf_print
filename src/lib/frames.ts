import { LANDSCAPE, MARGIN, type FrameGeometry, type Paper } from './layout';
import type { FrameStyle } from './types';

/** A vector primitive in sheet coordinates (mm, y-down). Shared by the SVG preview and the PDF. */
export type Prim = { d: string; fill?: string; stroke?: string; sw?: number };

export const PAPER = '#ffffff';
export const GOLD = '#c39a3e';

export const FRAME_GEOMETRY: Record<FrameStyle, FrameGeometry> = {
  none: { band: 0, cap: 0 },
  classic: { band: 13, cap: 16 },
  geometric: { band: 15, cap: 18 },
  arabesque: { band: 14, cap: 16 },
  stars: { band: 15, cap: 17 },
};

// ---- shape helpers (all return path data) -------------------------------

const f = (n: number) => Math.round(n * 100) / 100;
const K = 0.5523;

function circle(cx: number, cy: number, r: number): string {
  const k = r * K;
  return `M${f(cx + r)} ${f(cy)}C${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)}` +
    `C${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}` +
    `C${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)}` +
    `C${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}Z`;
}

function rect(x: number, y: number, w: number, h: number): string {
  return `M${f(x)} ${f(y)}L${f(x + w)} ${f(y)}L${f(x + w)} ${f(y + h)}L${f(x)} ${f(y + h)}Z`;
}

function line(x1: number, y1: number, x2: number, y2: number): string {
  return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
}

function poly(pts: [number, number][]): string {
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('') + 'Z';
}

/** Star with `n` points, outer radius r, inner radius ri, rotated by `rot` radians. */
function star(cx: number, cy: number, r: number, ri: number, n: number, rot = -Math.PI / 2): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 ? ri : r;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return poly(pts);
}

function diamond(cx: number, cy: number, rx: number, ry: number): string {
  return poly([[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]]);
}

/** Teardrop leaf pointing along angle a. */
function leaf(cx: number, cy: number, len: number, wid: number, a: number): string {
  const c = Math.cos(a), s = Math.sin(a);
  const p = (u: number, v: number) => `${f(cx + u * c - v * s)} ${f(cy + u * s + v * c)}`;
  return `M${p(0, 0)}C${p(len * 0.35, wid)} ${p(len * 0.8, wid * 0.6)} ${p(len, 0)}C${p(len * 0.8, -wid * 0.6)} ${p(len * 0.35, -wid)} ${p(0, 0)}Z`;
}

// ---- frame builder -------------------------------------------------------

type Ctx = { color: string; prims: Prim[]; visW: number };
const fill = (c: Ctx, d: string, color = c.color) => c.prims.push({ d, fill: color });
const stroke = (c: Ctx, d: string, sw: number, color = c.color) => c.prims.push({ d, stroke: color, sw });

/** Tile width that divides the visible sheet width, so the pattern joins seamlessly. */
function tileFor(c: Ctx, target: number) {
  const k = Math.max(1, Math.round(c.visW / target));
  return c.visW / k;
}

/** Ornament count for an end cap, scaled from the landscape design to the cap's length. */
const capCount = (base: number, len: number) => Math.max(base, Math.round((base * len) / 168));

type Style = {
  /** horizontal band between x0 and x1, occupying y..y+h (top band if `top`) */
  band(c: Ctx, x0: number, x1: number, y: number, h: number, top: boolean): void;
  /** vertical end cap occupying x..x+w and y0..y1 (`right` if on the right edge) */
  cap(c: Ctx, x: number, w: number, y0: number, y1: number, right: boolean): void;
  corner(c: Ctx, x: number, y: number, w: number, h: number): void;
};

function tiles(x0: number, x1: number, t: number, origin: number) {
  // centres of tiles of width t aligned to `origin`, clipped to [x0, x1]
  const out: number[] = [];
  const first = origin + Math.ceil((x0 - origin) / t) * t;
  for (let x = first; x + t <= x1 + 0.01; x += t) out.push(x + t / 2);
  return out;
}

const classic: Style = {
  band(c, x0, x1, y, h, top) {
    const o = top ? y + 1 : y + h - 1; // outer line
    const i = top ? y + h - 1.6 : y + 1.6; // inner line
    stroke(c, line(x0, o, x1, o), 1.4);
    stroke(c, line(x0, i, x1, i), 0.45);
    const t = tileFor(c, 12);
    const mid = (o + i) / 2;
    for (const cx of tiles(x0, x1, t, MARGIN)) {
      fill(c, diamond(cx, mid, 2.6, 3.2));
      fill(c, circle(cx - t / 2, mid, 0.7), GOLD);
    }
  },
  cap(c, x, w, y0, y1, right) {
    const o = right ? x + w - 1 : x + 1;
    const i = right ? x + 1.6 : x + w - 1.6;
    stroke(c, line(o, y0, o, y1), 1.4);
    stroke(c, line(i, y0, i, y1), 0.45);
    const cx = (o + i) / 2, cy = (y0 + y1) / 2;
    fill(c, star(cx, cy, 6, 3.4, 8), GOLD);
    fill(c, circle(cx, cy, 1.6), c.color);
    for (const dy of [-1, 1]) {
      for (let k = 1, n = capCount(4, y1 - y0); k <= n; k++) fill(c, diamond(cx, cy + dy * (8 + k * 9), 2.2, 2.8));
    }
  },
  corner(c, x, y, w, h) {
    const cx = x + w / 2, cy = y + h / 2;
    fill(c, diamond(cx, cy, w / 2 - 1, h / 2 - 1));
    fill(c, star(cx, cy, 3, 1.5, 8), GOLD);
  },
};

const geometric: Style = {
  band(c, x0, x1, y, h, top) {
    fill(c, rect(x0, y, x1 - x0, h));
    const edge = top ? y + h + 1.2 : y - 1.2;
    stroke(c, line(x0, edge, x1, edge), 0.5, GOLD);
    const t = tileFor(c, 15);
    const cy = y + h / 2;
    for (const cx of tiles(x0, x1, t, MARGIN)) {
      fill(c, star(cx, cy, h * 0.36, h * 0.24, 8, -Math.PI / 2 + Math.PI / 8), PAPER);
      fill(c, circle(cx, cy, h * 0.1), GOLD);
      fill(c, diamond(cx - t / 2, cy, 1.4, 1.4), GOLD);
    }
  },
  cap(c, x, w, y0, y1, right) {
    fill(c, rect(x, y0, w, y1 - y0));
    const edge = right ? x - 1.2 : x + w + 1.2;
    stroke(c, line(edge, y0, edge, y1), 0.5, GOLD);
    const cx = x + w / 2;
    const n = Math.max(1, Math.round((y1 - y0) / 15));
    const t = (y1 - y0) / n;
    for (let k = 0; k < n; k++) {
      const cy = y0 + t * (k + 0.5);
      fill(c, star(cx, cy, w * 0.36, w * 0.24, 8, -Math.PI / 2 + Math.PI / 8), PAPER);
      fill(c, circle(cx, cy, w * 0.1), GOLD);
    }
  },
  corner(c, x, y, w, h) {
    fill(c, rect(x, y, w, h));
    fill(c, star(x + w / 2, y + h / 2, Math.min(w, h) * 0.4, Math.min(w, h) * 0.18, 8), GOLD);
  },
};

const arabesque: Style = {
  band(c, x0, x1, y, h, top) {
    const o = top ? y + 0.8 : y + h - 0.8;
    stroke(c, line(x0, o, x1, o), 0.9);
    const t = tileFor(c, 16);
    const cy = y + h / 2 + (top ? 0.5 : -0.5);
    const amp = h * 0.24;
    // one S-curve per tile; continuous across sheets because tiles divide the width
    let d = '';
    for (const cx of tiles(x0, x1, t, MARGIN)) {
      const a = cx - t / 2, b = cx + t / 2;
      d += `M${f(a)} ${f(cy)}C${f(a + t * 0.25)} ${f(cy - amp * 1.6)} ${f(cx - t * 0.0)} ${f(cy - amp * 1.6)} ${f(cx)} ${f(cy)}`;
      d += `C${f(cx)} ${f(cy + amp * 1.6)} ${f(b - t * 0.25)} ${f(cy + amp * 1.6)} ${f(b)} ${f(cy)}`;
      fill(c, leaf(cx - t * 0.22, cy - amp * 0.9, t * 0.26, 1.5, -2.6), GOLD);
      fill(c, leaf(cx + t * 0.22, cy + amp * 0.9, t * 0.26, 1.5, 0.55), GOLD);
      fill(c, circle(cx, cy, 0.9));
    }
    stroke(c, d, 0.7);
  },
  cap(c, x, w, y0, y1, right) {
    const o = right ? x + w - 0.8 : x + 0.8;
    stroke(c, line(o, y0, o, y1), 0.9);
    const cx = x + w / 2 + (right ? -0.5 : 0.5), cy = (y0 + y1) / 2;
    // medallion: petals around a centre
    for (let k = 0; k < 8; k++) fill(c, leaf(cx, cy, 7.5, 2.4, (k * Math.PI) / 4), k % 2 ? GOLD : c.color);
    fill(c, circle(cx, cy, 1.8), PAPER);
    fill(c, circle(cx, cy, 1.1));
    for (const dy of [-1, 1]) {
      for (let k = 1, n = capCount(3, y1 - y0); k <= n; k++) {
        const yy = cy + dy * (14 + k * 12);
        fill(c, leaf(cx, yy, 5, 1.8, dy < 0 ? -Math.PI / 2 : Math.PI / 2), GOLD);
        fill(c, circle(cx, yy, 0.9));
      }
    }
  },
  corner(c, x, y, w, h) {
    const cx = x + w / 2, cy = y + h / 2;
    for (let k = 0; k < 4; k++) fill(c, leaf(cx, cy, Math.min(w, h) * 0.42, 1.8, Math.PI / 4 + (k * Math.PI) / 2), k % 2 ? GOLD : c.color);
    fill(c, circle(cx, cy, 1));
  },
};

/** Playful frame for children's rooms: stars, crescents and dots. */
const stars: Style = {
  band(c, x0, x1, y, h, top) {
    const t = tileFor(c, 18);
    const cy = y + h / 2;
    const dotY = top ? y + h - 1 : y + 1;
    for (let x = x0 + 1.5; x < x1; x += 3) fill(c, circle(x, dotY, 0.45));
    let k = 0;
    for (const cx of tiles(x0, x1, t, MARGIN)) {
      if (k++ % 2) {
        fill(c, circle(cx, cy - 0.6, h * 0.27), GOLD);
        fill(c, circle(cx + h * 0.12, cy - 1.6, h * 0.23), PAPER);
      } else {
        fill(c, star(cx, cy - 0.5, h * 0.3, h * 0.13, 5), c.color);
      }
      fill(c, star(cx - t / 2, cy - 2.5, 1.5, 0.6, 4), GOLD);
    }
  },
  cap(c, x, w, y0, y1, right) {
    const cx = x + w / 2;
    const dotX = right ? x + 1 : x + w - 1;
    for (let yy = y0 + 1.5; yy < y1; yy += 3) fill(c, circle(dotX, yy, 0.45));
    const n = Math.max(1, Math.round((y1 - y0) / 20));
    const t = (y1 - y0) / n;
    for (let k = 0; k < n; k++) {
      const cy = y0 + t * (k + 0.5);
      if (k % 2) fill(c, star(cx, cy, w * 0.3, w * 0.13, 5), GOLD);
      else fill(c, star(cx, cy, w * 0.3, w * 0.13, 5));
    }
  },
  corner(c, x, y, w, h) {
    fill(c, star(x + w / 2, y + h / 2, Math.min(w, h) * 0.42, Math.min(w, h) * 0.18, 5), GOLD);
  },
};

const STYLES: Record<Exclude<FrameStyle, 'none'>, Style> = { classic, geometric, arabesque, stars };

/** Frame primitives for sheet `index` of `count` (index 0 = rightmost on the wall). */
export function framePrims(style: FrameStyle, color: string, index: number, count: number, paper: Paper = LANDSCAPE): Prim[] {
  if (style === 'none') return [];
  const s = STYLES[style];
  const { band, cap } = FRAME_GEOMETRY[style];
  const c: Ctx = { color, prims: [], visW: paper.visW };
  const L = MARGIN, R = paper.w - MARGIN, T = MARGIN, B = paper.h - MARGIN;
  const rightEdge = index === 0;
  const leftEdge = index === count - 1;
  const x0 = leftEdge ? L + cap : L;
  const x1 = rightEdge ? R - cap : R;
  s.band(c, x0, x1, T, band, true);
  s.band(c, x0, x1, B - band, band, false);
  if (leftEdge) {
    s.cap(c, L, cap, T + band, B - band, false);
    s.corner(c, L, T, cap, band);
    s.corner(c, L, B - band, cap, band);
  }
  if (rightEdge) {
    s.cap(c, R - cap, cap, T + band, B - band, true);
    s.corner(c, R - cap, T, cap, band);
    s.corner(c, R - cap, B - band, cap, band);
  }
  return c.prims;
}

export const FRAME_STYLES: FrameStyle[] = ['classic', 'geometric', 'arabesque', 'stars', 'none'];

export const FRAME_COLORS = ['#0f5132', '#7a5a14', '#1f3a68', '#7b2d42', '#1c1c1c'];
export const INK_COLORS = ['#111111', '#0f5132', '#1f3a68', '#5b3a0e'];
