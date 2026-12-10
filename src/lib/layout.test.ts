import { describe, expect, it } from 'vitest';
import { layout, sheetCountFor, tokenize, VIS_W, type Metrics } from './layout';
import type { Word } from './types';

const w = (text: string, _adv = 1, end = false, ayah = 1): Word => ({ glyph: text, page: 1, end, text, ayah });
const metric = (word: Word): Metrics => ({ adv: (word as Word & { adv?: number }).adv ?? (word.end ? 0.5 : 1), minY: -0.3, maxY: 0.9 });
const frame = { band: 12, cap: 18 };

// 7 words + end marker, like a short ayah
const ayah: Word[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((t) => w(t)).concat([w('#', 0.5, true)]);

describe('tokenize', () => {
  it('keeps the ayah-end marker attached to the previous word', () => {
    const tokens = tokenize(ayah, metric);
    expect(tokens).toHaveLength(7);
    expect(tokens[6].words.map((x) => x.text)).toEqual(['g', '#']);
  });
});

describe('sheetCountFor', () => {
  it('words per sheet rounds up', () => {
    expect(sheetCountFor({ kind: 'words', perSheet: 2 }, 7)).toBe(4);
    expect(sheetCountFor({ kind: 'words', perSheet: 3 }, 7)).toBe(3);
  });
  it('wall width divides by the trimmed sheet width', () => {
    expect(sheetCountFor({ kind: 'wall', widthCm: (VIS_W * 5) / 10 }, 20)).toBe(5);
    expect(sheetCountFor({ kind: 'wall', widthCm: 10 }, 20)).toBe(1);
  });
  it('never more sheets than words', () => {
    expect(sheetCountFor({ kind: 'sheets', count: 12 }, 7)).toBe(7);
  });
});

describe('layout', () => {
  it('never splits a word and keeps reading order across sheets', () => {
    const l = layout({ words: ayah, metric, mode: { kind: 'sheets', count: 3 }, frame });
    expect(l.sheets).toHaveLength(3);
    const order = l.sheets.flatMap((s) => s.glyphs.map((g) => g.word.text));
    expect(order).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', '#']);
    // the end marker is on the same sheet as its word
    const last = l.sheets[2].glyphs.map((g) => g.word.text);
    expect(last.slice(-2)).toEqual(['g', '#']);
  });

  it('uses one font size and one baseline for every sheet', () => {
    const l = layout({ words: ayah, metric, mode: { kind: 'words', perSheet: 2 }, frame, lines: 1 });
    const sizes = new Set(l.sheets.flatMap((s) => s.glyphs.map((g) => g.size)));
    const baselines = new Set(l.sheets.flatMap((s) => s.glyphs.map((g) => g.baseline.toFixed(6))));
    expect(sizes.size).toBe(1);
    expect(baselines.size).toBe(1);
  });

  it('writes right-to-left inside a sheet and fits the text box', () => {
    const l = layout({ words: ayah, metric, mode: { kind: 'sheets', count: 2 }, frame, lines: 1 });
    for (const s of l.sheets) {
      for (let i = 1; i < s.glyphs.length; i++) expect(s.glyphs[i].x).toBeLessThan(s.glyphs[i - 1].x);
      const left = Math.min(...s.glyphs.map((g) => g.x));
      const right = Math.max(...s.glyphs.map((g) => g.x + metric(g.word).adv * g.size));
      expect(left).toBeGreaterThanOrEqual(s.box.x - 1e-6);
      expect(right).toBeLessThanOrEqual(s.box.x + s.box.w + 1e-6);
      const bl = s.glyphs.map((g) => g.baseline);
      const top = Math.min(...bl) - 0.9 * l.fontSize;
      const bottom = Math.max(...bl) + 0.3 * l.fontSize;
      expect(top).toBeGreaterThanOrEqual(s.box.y - 1e-6);
      expect(bottom).toBeLessThanOrEqual(s.box.y + s.box.h + 1e-6);
    }
  });

  it('balances by width, not by word count', () => {
    const words = [w('wide', 6), w('x'), w('y'), w('z'), w('q')].map((x, i) => ({ ...x, adv: i === 0 ? 6 : 1 }));
    const l = layout({ words, metric, mode: { kind: 'sheets', count: 2 }, frame, lines: 1 });
    expect(l.sheets[0].glyphs.map((g) => g.word.text)).toEqual(['wide']);
    expect(l.sheets[1].glyphs).toHaveLength(4);
  });

  it('adds lines on a sheet when that makes the letters larger', () => {
    const long = Array.from({ length: 40 }, (_, i) => w(String(i)));
    const one = layout({ words: long, metric, mode: { kind: 'sheets', count: 2 }, frame, lines: 1 });
    const auto = layout({ words: long, metric, mode: { kind: 'sheets', count: 2 }, frame });
    expect(auto.lines).toBeGreaterThan(1);
    expect(auto.fontSize).toBeGreaterThan(one.fontSize);
    const order = auto.sheets.flatMap((s) => s.glyphs.map((g) => g.word.text));
    expect(order).toEqual(long.map((x) => x.text));
  });
});
