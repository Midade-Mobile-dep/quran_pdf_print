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

/** All raw words of the selected ayahs, before word trimming. */
export async function selectionWords(sel: Selection): Promise<Word[]> {
  const verses = await loadSurah(sel.surah);
  const out: Word[] = [];
  for (let a = sel.from; a <= sel.to; a++) {
    for (const [glyph, page, type, text] of verses[a - 1] ?? []) {
      out.push({ glyph, page, end: type === 'e', text, ayah: a });
    }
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

function pathToD(commands: { command: string; args: number[] }[]): string {
  // font units are y-up; flip to y-down so the path can be placed at a baseline directly
  let d = '';
  for (const { command, args } of commands) {
    const a = args.map((v, i) => (i % 2 === 1 ? -v : v)).map((v) => Math.round(v * 10) / 10);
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

/** Load every font the words need; returns a lookup for glyph outlines and metrics. */
export async function prepareGlyphs(words: Word[], onBytes?: (n: number) => void) {
  const pages = [...new Set(words.map((w) => w.page))];
  const fonts = new Map(await Promise.all(pages.map(async (p) => [p, await loadPageFont(p, onBytes)] as const)));
  for (const w of words) {
    const key = `${w.page}:${w.glyph}`;
    if (glyphCache.has(key)) continue;
    const font = fonts.get(w.page)!;
    const g = font.glyphForCodePoint(w.glyph.codePointAt(0)!);
    glyphCache.set(key, {
      d: pathToD((g.path as unknown as { commands: { command: string; args: number[] }[] }).commands),
      adv: g.advanceWidth,
      minY: g.bbox.minY,
      maxY: g.bbox.maxY,
      minX: g.bbox.minX,
      maxX: g.bbox.maxX,
      upm: font.unitsPerEm,
    });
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
