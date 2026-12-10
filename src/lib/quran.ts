import fontkit from '@pdf-lib/fontkit';
import type { GlyphInfo, RawWord, Selection, Surah, Word } from './types';
import type { Metrics } from './layout';

const BASE = import.meta.env?.BASE_URL ?? "/";

let surahList: Promise<Surah[]> | null = null;
export function loadSurahs(): Promise<Surah[]> {
  surahList ??= fetch(`${BASE}data/surahs.json`).then((r) => {
    if (!r.ok) throw new Error('surahs');
    return r.json();
  });
  surahList.catch(() => (surahList = null));
  return surahList;
}

const verseCache = new Map<number, Promise<RawWord[][]>>();
export function loadSurah(id: number): Promise<RawWord[][]> {
  let p = verseCache.get(id);
  if (!p) {
    p = fetch(`${BASE}data/surahs/${id}.json`).then((r) => {
      if (!r.ok) throw new Error(`surah ${id}`);
      return r.json();
    });
    p.catch(() => verseCache.delete(id));
    verseCache.set(id, p);
  }
  return p;
}

const HIZB = '۞';

/**
 * A word as printed on the panel. QPC data prefixes the first word of a hizb quarter with
 * the ۞ marker (its own glyph, then a space); it is a reading aid, not part of the ayah, so
 * it is dropped here and never reaches the preview, the PDF or the word chips.
 */
export function toWord([glyph, page, type, text]: RawWord, ayah: number): Word {
  if (text.startsWith(HIZB)) {
    glyph = [...glyph].slice(1).join('').replace(/^ +/, '');
    text = text.slice(HIZB.length).trimStart();
  }
  return { glyph, page, end: type === 'e', text, ayah };
}

/** All raw words of the selected ayahs, before word trimming. */
export async function selectionWords(sel: Selection): Promise<Word[]> {
  const verses = await loadSurah(sel.surah);
  const out: Word[] = [];
  for (let a = sel.from; a <= sel.to; a++) {
    for (const raw of verses[a - 1] ?? []) out.push(toWord(raw, a));
  }
  return out;
}

export function trimWords(words: Word[], sel: Selection): Word[] {
  const start = Math.max(0, sel.wordStart ?? 0);
  const end = Math.min(words.length - 1, sel.wordEnd ?? words.length - 1);
  return words.slice(start, end + 1);
}

// ---- fonts -------------------------------------------------------------

type Font = ReturnType<typeof fontkit.create>;
const fontCache = new Map<number, Promise<Font>>();

export function loadPageFont(page: number, onBytes?: (n: number) => void): Promise<Font> {
  let p = fontCache.get(page);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${BASE}fonts/qpc-v2/p${page}.ttf`);
      if (!res.ok || !res.body) throw new Error(`font ${page}`);
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
        onBytes?.(value.length);
      }
      const buf = new Uint8Array(size);
      let o = 0;
      for (const c of chunks) {
        buf.set(c, o);
        o += c.length;
      }
      return fontkit.create(buf);
    })();
    p.catch(() => fontCache.delete(page));
    fontCache.set(page, p);
  }
  return p;
}

const glyphCache = new Map<string, GlyphInfo>();

type PathCommand = { command: string; args: number[] };

function pathToD(commands: PathCommand[], dx = 0, dy = 0): string {
  // font units are y-up; flip to y-down so the path can be placed at a baseline directly
  let d = '';
  for (const { command, args } of commands) {
    const a = args.map((v, i) => (i % 2 === 1 ? -(v + dy) : v + dx)).map((v) => Math.round(v * 10) / 10);
    switch (command) {
      case 'moveTo': d += `M${a[0]} ${a[1]}`; break;
      case 'lineTo': d += `L${a[0]} ${a[1]}`; break;
      case 'quadraticCurveTo': d += `Q${a[0]} ${a[1]} ${a[2]} ${a[3]}`; break;
      case 'bezierCurveTo': d += `C${a[0]} ${a[1]} ${a[2]} ${a[3]} ${a[4]} ${a[5]}`; break;
      case 'closePath': d += 'Z'; break;
    }
  }
  return d;
}

/**
 * One positioned glyph of a word, in font units and visual (left-to-right) order, as the
 * font's own layout places it (advance, kerning and mark offsets). A space has no outline.
 */
export type GlyphPart = {
  commands: PathCommand[];
  bbox: { minX: number; minY: number; maxX: number; maxY: number } | null;
  xAdvance: number;
  xOffset: number;
  yOffset: number;
};

/** Width given to a space inside a word (the page fonts have no space glyph), in em. */
export const SPACE_EM = 0.25;

/**
 * Join the glyphs of one word into a single outline. A QPC word may be several glyphs: the
 * word and a pause mark drawn over it, or two short words. Parts come left to right; each
 * is drawn at the pen plus its offset, then the pen moves by its advance.
 */
export function composeGlyphs(parts: GlyphPart[], upm: number): GlyphInfo {
  let pen = 0;
  let d = '';
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of parts) {
    if (p.bbox) {
      const x = pen + p.xOffset, y = p.yOffset;
      d += pathToD(p.commands, x, y);
      minX = Math.min(minX, x + p.bbox.minX);
      maxX = Math.max(maxX, x + p.bbox.maxX);
      minY = Math.min(minY, y + p.bbox.minY);
      maxY = Math.max(maxY, y + p.bbox.maxY);
    }
    pen += p.xAdvance;
  }
  if (!d) throw new Error('word has no outline');
  return { d, adv: pen, minX, maxX, minY, maxY, upm };
}

/**
 * The glyphs of a word laid out by its page font (right-to-left text, returned in visual
 * order with the font's kerning applied, the way a browser draws it). Throws if any
 * character has no real glyph.
 */
export function wordParts(font: Font, glyph: string): GlyphPart[] {
  // fontkit's layout() also takes script, language and direction; its typings only list two args
  const layout = font.layout as unknown as (s: string, f?: undefined, sc?: undefined, l?: undefined, dir?: 'rtl') => ReturnType<Font['layout']>;
  const run = layout.call(font, glyph, undefined, undefined, undefined, 'rtl');
  return run.glyphs.map((g, k) => {
    const pos = run.positions[k];
    const cp = g.codePoints[0];
    if (cp === 0x20) return { commands: [], bbox: null, xAdvance: font.unitsPerEm * SPACE_EM, xOffset: 0, yOffset: 0 };
    const commands = (g.path as unknown as { commands: PathCommand[] }).commands;
    if (!g.id || !commands.length) throw new Error(`missing glyph U+${(cp ?? 0).toString(16)}`);
    return {
      commands,
      bbox: { minX: g.bbox.minX, minY: g.bbox.minY, maxX: g.bbox.maxX, maxY: g.bbox.maxY },
      xAdvance: pos.xAdvance,
      xOffset: pos.xOffset,
      yOffset: pos.yOffset,
    };
  });
}

/** Load every font the words need; returns a lookup for glyph outlines and metrics. */
export async function prepareGlyphs(words: Word[], onBytes?: (n: number) => void) {
  const pages = [...new Set(words.map((w) => w.page))];
  const fonts = new Map(await Promise.all(pages.map(async (p) => [p, await loadPageFont(p, onBytes)] as const)));
  for (const w of words) {
    const key = `${w.page}:${w.glyph}`;
    if (glyphCache.has(key)) continue;
    const font = fonts.get(w.page)!;
    glyphCache.set(key, composeGlyphs(wordParts(font, w.glyph), font.unitsPerEm));
  }
}

export function glyphInfo(w: Word): GlyphInfo {
  const g = glyphCache.get(`${w.page}:${w.glyph}`);
  if (!g) throw new Error('glyph not prepared');
  return g;
}

export function glyphMetrics(w: Word): Metrics {
  const g = glyphInfo(w);
  return { adv: g.adv / g.upm, minY: g.minY / g.upm, maxY: g.maxY / g.upm, minX: g.minX / g.upm, maxX: g.maxX / g.upm };
}

/** Rough total bytes to fetch for fonts not yet loaded (for progress). */
export function pendingFontPages(words: Word[]): number[] {
  return [...new Set(words.map((w) => w.page))].filter((p) => !fontCache.has(p));
}
