import { describe, expect, it } from 'vitest';
import { composeGlyphs, SPACE_EM, toWord, type GlyphPart } from './quran';

// A box glyph spanning x0..x1 in font units, with its advance and layout offsets.
const box = (x0: number, x1: number, xAdvance: number, y0 = 0, y1 = 500, xOffset = 0, yOffset = 0): GlyphPart => ({
  commands: [
    { command: 'moveTo', args: [x0, y0] },
    { command: 'lineTo', args: [x1, y0] },
    { command: 'lineTo', args: [x1, y1] },
    { command: 'closePath', args: [] },
  ],
  bbox: { minX: x0, minY: y0, maxX: x1, maxY: y1 },
  xAdvance,
  xOffset,
  yOffset,
});
const starts = (d: string) => [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

describe('composeGlyphs', () => {
  it('keeps a single glyph as it is', () => {
    const g = composeGlyphs([box(10, 990, 1000)], 1000);
    expect(g).toMatchObject({ adv: 1000, minX: 10, maxX: 990, minY: 0, maxY: 500 });
    expect(g.d.startsWith('M10 0')).toBe(true);
  });

  it('draws every part: a pause mark (visually first, zero advance) over the word', () => {
    // visual order from the font layout: [mark, word]
    const g = composeGlyphs([box(-300, 200, 0, 600, 900), box(0, 2000, 2000)], 1000);
    expect(g.adv).toBe(2000);
    expect(starts(g.d)).toHaveLength(2);
    expect(g.minX).toBe(-300);
    expect(g.maxY).toBe(900);
  });

  it('applies kerning: a negative advance pulls the next glyph left', () => {
    const g = composeGlyphs([box(0, 300, -616, 600, 900), box(0, 2639, 2639)], 1000);
    expect(starts(g.d).map((p) => p[0])).toEqual([0, -616]);
    expect(g.adv).toBe(2639 - 616);
  });

  it('places two words left to right in visual order and honours y offsets', () => {
    const g = composeGlyphs([box(0, 500, 500), box(0, 1000, 1000, 0, 500, 0, 40)], 1000);
    expect(g.adv).toBe(1500);
    expect(starts(g.d).map(([x, y]) => [x, y + 0])).toEqual([[0, 0], [500, -40]]); // y is flipped to y-down
    expect(g.maxX).toBe(1500);
    expect(g.maxY).toBe(540);
  });

  it('leaves room for a space but draws nothing for it', () => {
    const space: GlyphPart = { commands: [], bbox: null, xAdvance: 1000 * SPACE_EM, xOffset: 0, yOffset: 0 };
    const g = composeGlyphs([box(0, 400, 400), space, box(0, 800, 800)], 1000);
    expect(g.adv).toBe(400 + 250 + 800);
    expect(starts(g.d)).toHaveLength(2);
  });
});

describe('toWord', () => {
  it('drops the hizb marker (۞) and the space after it, keeping the word', () => {
    const w = toWord(['ﲘ ﲙ', 354, 'w', '۞ ٱللَّهُ'], 35);
    expect(w).toEqual({ glyph: 'ﲙ', page: 354, end: false, text: 'ٱللَّهُ', ayah: 35 });
    const v = toWord(['ﳂﳃ', 264, 'w', '۞ نَبِّئْ'], 49);
    expect(v.glyph).toBe('ﳃ');
    expect(v.text).toBe('نَبِّئْ');
  });

  it('keeps pause marks and ordinary words untouched', () => {
    const w = toWord(['ﲜﲝ', 354, 'w', 'وَٱلْأَرْضِ ۚ'], 35);
    expect(w.glyph).toBe('ﲜﲝ');
    expect(w.text).toBe('وَٱلْأَرْضِ ۚ');
  });
});
