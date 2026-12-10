import type { Orientation, SplitMode, Word } from './types';

/** All lengths in millimetres. Sheet = A4; these constants describe it in landscape. */
export const SHEET_W = 297;
export const SHEET_H = 210;
/** Unprintable/trim margin on every side; the visible panel is what remains after trimming. */
export const MARGIN = 8;
export const VIS_W = SHEET_W - 2 * MARGIN; // 281
export const VIS_H = SHEET_H - 2 * MARGIN; // 194
export const MAX_SHEETS = 40;

/** Sheet geometry for one orientation, in mm. */
export type Paper = { orientation: Orientation; w: number; h: number; visW: number; visH: number };

export function paperFor(o: Orientation): Paper {
  const [w, h] = o === 'portrait' ? [SHEET_H, SHEET_W] : [SHEET_W, SHEET_H];
  return { orientation: o, w, h, visW: w - 2 * MARGIN, visH: h - 2 * MARGIN };
}
export const LANDSCAPE = paperFor('landscape');
export const PORTRAIT = paperFor('portrait');
/** Auto picks portrait only when its letters are at least this much larger. */
export const PORTRAIT_GAIN = 1.1;

/** In em (font units / upm). minX/maxX: horizontal ink extent, which may overhang the advance (e.g. the tail of ر). */
export type Metrics = { adv: number; minY: number; maxY: number; minX?: number; maxX?: number };

/** Horizontal extent used for spacing: the advance box widened to the ink. */
export function inkSpan(m: Metrics): { left: number; right: number } {
  return { left: Math.min(0, m.minX ?? 0), right: Math.max(m.adv, m.maxX ?? m.adv) };
}
const spanWidth = (m: Metrics) => {
  const s = inkSpan(m);
  return s.right - s.left;
};

export type FrameGeometry = {
  band: number; // top & bottom band height (mm), inside the visible area
  cap: number; // end cap width (mm) on the outermost sheets
};

export type PlacedGlyph = { word: Word; x: number; baseline: number; size: number };

export type SheetLayout = {
  index: number; // 0 = first part of the text = rightmost sheet on the wall
  glyphs: PlacedGlyph[];
  /** text area, in sheet coordinates (mm, y-down, origin at the paper's top-left corner) */
  box: { x: number; y: number; w: number; h: number };
};

export type Layout = {
  sheets: SheetLayout[];
  fontSize: number; // mm per em
  lines: number; // lines per sheet
  /** finished panel after trimming side margins, in mm */
  panelW: number;
  panelH: number;
  paper: Paper;
  /** the other orientation and how much larger (>1) or smaller its letters would be */
  alt?: { orientation: Orientation; gain: number };
};

/** Gap between words, in em. */
export const WORD_GAP = 0.32;
/** Gap between a word and the ayah-end marker that follows it, in em. */
const END_GAP = 0.08;
/** Inner padding between frame and text, in mm. */
export const TEXT_PAD = 10;

export type Token = { words: Word[]; width: number }; // width in em

/** Group words into unbreakable tokens: an ayah-end marker sticks to the word before it. */
export function tokenize(words: Word[], metric: (w: Word) => Metrics): Token[] {
  const tokens: Token[] = [];
  for (const w of words) {
    const adv = spanWidth(metric(w));
    const last = tokens[tokens.length - 1];
    if (w.end && last) {
      last.words.push(w);
      last.width += END_GAP + adv;
    } else {
      tokens.push({ words: [w], width: adv });
    }
  }
  return tokens;
}

export function sheetCountFor(mode: SplitMode, tokenCount: number, paper: Paper = LANDSCAPE): number {
  let n: number;
  if (mode.kind === 'words') n = Math.ceil(tokenCount / Math.max(1, mode.perSheet));
  else if (mode.kind === 'wall') n = Math.round((mode.widthCm * 10) / paper.visW);
  else n = mode.count;
  return Math.max(1, Math.min(n, tokenCount, MAX_SHEETS));
}

function lineWidth(tokens: Token[], i: number, j: number): number {
  // width (em) of tokens[i..j) laid on one line
  let w = 0;
  for (let k = i; k < j; k++) w += tokens[k].width;
  return w + WORD_GAP * Math.max(0, j - i - 1);
}

/**
 * Split tokens into `k` contiguous groups so the widest group (relative to the width
 * available on its sheet) is as narrow as possible. This lets one font size serve every
 * sheet while keeping it as large as possible.
 */
export function partition(
  tokens: Token[],
  k: number,
  avail: (sheet: number) => number,
  /** multiplier >= 1 discouraging group `s` from ending just before token j */
  penalty: (s: number, j: number) => number = () => 1,
): number[] {
  const n = tokens.length;
  k = Math.min(k, n);
  // dp[s][j] = best max ratio using sheets 0..s-1 covering tokens[0..j)
  const INF = Infinity;
  const dp: number[][] = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(INF));
  const cut: number[][] = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(0));
  dp[0][0] = 0;
  for (let s = 1; s <= k; s++) {
    const a = avail(s - 1);
    for (let j = s; j <= n - (k - s); j++) {
      for (let i = s - 1; i < j; i++) {
        if (dp[s - 1][i] === INF) continue;
        const v = Math.max(dp[s - 1][i], (lineWidth(tokens, i, j) / a) * penalty(s - 1, j));
        if (v < dp[s][j]) {
          dp[s][j] = v;
          cut[s][j] = i;
        }
      }
    }
  }
  const bounds: number[] = [n];
  let j = n;
  for (let s = k; s > 0; s--) {
    j = cut[s][j];
    bounds.unshift(j);
  }
  return bounds; // length k+1, bounds[s]..bounds[s+1] = tokens of sheet s
}

export type LayoutInput = {
  words: Word[];
  metric: (w: Word) => Metrics;
  mode: SplitMode;
  frame: FrameGeometry;
  /** lines per sheet; 'auto' picks the count that gives the largest letters */
  lines?: number | 'auto';
  /** extra space reserved at the bottom of the text box (for the reference label) */
  footer?: number;
  orientation?: Orientation | 'auto';
};

/** Text box of a sheet in sheet coordinates. Sheet 0 is the rightmost (end cap on its right). */
export function textBox(index: number, count: number, frame: FrameGeometry, footer = 0, paper: Paper = LANDSCAPE) {
  const rightEdge = index === 0;
  const leftEdge = index === count - 1;
  const x0 = MARGIN + (leftEdge ? frame.cap : 0) + TEXT_PAD;
  const x1 = paper.w - MARGIN - (rightEdge ? frame.cap : 0) - TEXT_PAD;
  const y0 = MARGIN + frame.band + TEXT_PAD;
  const y1 = paper.h - MARGIN - frame.band - TEXT_PAD - footer;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export const MAX_LINES = 4;
/** A portrait sheet is tall enough for more lines, like a page of the mushaf. */
export const MAX_LINES_PORTRAIT = 6;
/** How much smaller letters may get to avoid splitting an ayah across sheets. */
const AYAH_BREAK_PENALTY = 1.25;
/** Vertical distance between lines as a fraction of the glyph extent. */
const LINE_PITCH = 0.92;

type Plan = { lines: number; bounds: number[]; fontSize: number };

function plan(tokens: Token[], count: number, lines: number, boxes: ReturnType<typeof textBox>[], heightEm: number): Plan | null {
  const k = count * lines;
  if (k > tokens.length) return null;
  // Prefer to end a sheet at the end of an ayah, so an ayah isn't cut between sheets.
  const multiAyah = tokens.some((t, i) => i < tokens.length - 1 && t.words[t.words.length - 1].end);
  const endsAyah = (j: number) => tokens[j - 1].words[tokens[j - 1].words.length - 1].end;
  const bounds = partition(
    tokens,
    k,
    (l) => boxes[Math.floor(l / lines)].w,
    (l, j) => (multiAyah && l % lines === lines - 1 && j < tokens.length && !endsAyah(j) ? AYAH_BREAK_PENALTY : 1),
  );
  let fontSize = Infinity;
  for (let l = 0; l < k; l++) {
    fontSize = Math.min(fontSize, boxes[Math.floor(l / lines)].w / lineWidth(tokens, bounds[l], bounds[l + 1]));
  }
  const blockEm = heightEm * (1 + (lines - 1) * LINE_PITCH);
  for (const b of boxes) fontSize = Math.min(fontSize, b.h / blockEm);
  return { lines, bounds, fontSize };
}

export function layout(input: LayoutInput): Layout {
  const o = input.orientation ?? 'landscape';
  if (o !== 'auto') {
    const main = layoutFor(input, paperFor(o));
    const other = layoutFor(input, o === 'portrait' ? LANDSCAPE : PORTRAIT);
    return withAlt(main, other);
  }
  const land = layoutFor(input, LANDSCAPE);
  const port = layoutFor(input, PORTRAIT);
  return port.fontSize > land.fontSize * PORTRAIT_GAIN ? withAlt(port, land) : withAlt(land, port);
}

function withAlt(main: Layout, other: Layout): Layout {
  if (!main.fontSize || !other.fontSize) return main;
  return { ...main, alt: { orientation: other.paper.orientation, gain: other.fontSize / main.fontSize } };
}

function layoutFor(input: LayoutInput, paper: Paper): Layout {
  const { words, metric, mode, frame, footer = 0, lines = 'auto' } = input;
  const tokens = tokenize(words, metric);
  if (tokens.length === 0) return { sheets: [], fontSize: 0, lines: 1, panelW: 0, panelH: paper.visH, paper };
  const count = sheetCountFor(mode, tokens.length, paper);
  const boxes = Array.from({ length: count }, (_, i) => textBox(i, count, frame, footer, paper));

  // Vertical extent shared by all glyphs so baselines line up across sheets.
  let minY = Infinity;
  let maxY = -Infinity;
  for (const w of words) {
    const m = metric(w);
    minY = Math.min(minY, m.minY);
    maxY = Math.max(maxY, m.maxY);
  }
  const heightEm = maxY - minY;

  let best: Plan | null = null;
  const maxLines = paper.orientation === 'portrait' ? MAX_LINES_PORTRAIT : MAX_LINES;
  const tries = lines === 'auto' ? Array.from({ length: maxLines }, (_, i) => i + 1) : [Math.max(1, lines)];
  for (const L of tries) {
    const p = plan(tokens, count, Math.min(L, Math.floor(tokens.length / count)) || 1, boxes, heightEm);
    // a new line must enlarge the letters noticeably to be worth it
    if (p && (!best || p.fontSize > best.fontSize * 1.08)) best = p;
  }
  const { bounds, fontSize } = best!;
  const L = best!.lines;
  const pitch = heightEm * LINE_PITCH * fontSize;

  const sheets: SheetLayout[] = boxes.map((box, s) => {
    const glyphs: PlacedGlyph[] = [];
    const blockH = heightEm * fontSize + (L - 1) * pitch;
    // y-down: a glyph's top is baseline - maxY*size
    const firstBaseline = box.y + (box.h - blockH) / 2 + maxY * fontSize;
    for (let li = 0; li < L; li++) {
      const l = s * L + li;
      const group = tokens.slice(bounds[l], bounds[l + 1]);
      const width = lineWidth(tokens, bounds[l], bounds[l + 1]) * fontSize;
      const baseline = firstBaseline + li * pitch;
      let cursor = box.x + box.w / 2 + width / 2; // right edge, writing right-to-left
      group.forEach((t, ti) => {
        if (ti > 0) cursor -= WORD_GAP * fontSize;
        t.words.forEach((w, wi) => {
          if (wi > 0) cursor -= END_GAP * fontSize;
          const span = inkSpan(metric(w));
          const x = cursor - span.right * fontSize; // glyph origin
          glyphs.push({ word: w, x, baseline, size: fontSize });
          cursor = x + span.left * fontSize;
        });
      });
    }
    return { index: s, glyphs, box };
  });

  return { sheets, fontSize, lines: L, panelW: count * paper.visW, panelH: paper.visH, paper };
}
