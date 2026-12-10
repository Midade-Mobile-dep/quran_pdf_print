import type { Selection, Surah } from './types';

/**
 * Search over the imlaei (modern spelling) text. Each entry's words line up 1:1 with the
 * mushaf words of that ayah (ayah-end marker excluded), so a matched phrase maps straight to
 * word indices for printing just that phrase.
 */
type Entry = { surah: number; ayah: number; words: string[]; norm: string; starts: number[] };

export type Hit =
  | { kind: 'ayah'; surah: number; ayah: number; words: string[]; from: number; to: number; whole: boolean }
  | { kind: 'surah'; surah: number }
  | { kind: 'preset'; sel: Selection; title: string };

/** Well-known names and curated items, searchable by title. */
export type Preset = { sel: Selection; names: string[]; title: string };

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

/** Strip tashkeel and Quranic marks, unify letter variants, so typed text matches with or without harakat. */
export function normalize(s: string): string {
  return s
    .replace(DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^\p{L}\p{N}\s:]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

let index: Promise<Entry[]> | null = null;

export function loadSearchIndex(): Promise<Entry[]> {
  index ??= fetch(`${import.meta.env?.BASE_URL ?? '/'}data/search.json`)
    .then((r) => {
      if (!r.ok) throw new Error('search index');
      return r.json() as Promise<[number, number, string][]>;
    })
    .then((rows) =>
      rows.map(([surah, ayah, text]) => {
        const words = text.split('|');
        const starts: number[] = [];
        let norm = '';
        for (const w of words) {
          if (norm) norm += ' ';
          starts.push(norm.length);
          norm += normalize(w);
        }
        return { surah, ayah, words, norm, starts };
      }),
    );
  index.catch(() => (index = null));
  return index;
}

/** Word indices covered by the character range [a, b) of an entry's normalized text. */
function wordRange(e: Entry, a: number, b: number): [number, number] {
  let from = 0;
  let to = 0;
  for (let i = 0; i < e.starts.length; i++) {
    if (e.starts[i] <= a) from = i;
    if (e.starts[i] < b) to = i;
  }
  return [from, to];
}

const surahNames = (s: Surah) => [normalize(s.ar), normalize(s.en), normalize(`سوره ${s.ar}`)];

function findSurah(q: string, surahs: Surah[]): Surah[] {
  if (!q) return [];
  const exact = surahs.filter((s) => surahNames(s).some((n) => n === q));
  if (exact.length) return exact;
  return surahs.filter((s) => surahNames(s).some((n) => n.includes(q) || n.replace(/^(ال|al-?)/, '').startsWith(q)));
}

export const MAX_HITS = 40;

export async function search(raw: string, surahs: Surah[], presets: Preset[] = []): Promise<{ hits: Hit[]; total: number }> {
  const q = normalize(raw);
  if (q.length < 2) return { hits: [], total: 0 };
  const seen = new Set<string>();
  const presetHits: Hit[] = presets
    .filter((p) => p.names.some((n) => normalize(n).includes(q)))
    .filter((p) => {
      const k = `${p.sel.surah}:${p.sel.from}-${p.sel.to}:${p.sel.wordStart ?? ''}-${p.sel.wordEnd ?? ''}`;
      return !seen.has(k) && seen.add(k);
    })
    .slice(0, 5)
    .map((p) => ({ kind: 'preset', sel: p.sel, title: p.title }));
  const entries = await loadSearchIndex();
  const ayahHit = (e: Entry, from = 0, to = e.words.length - 1): Hit => ({
    kind: 'ayah', surah: e.surah, ayah: e.ayah, words: e.words, from, to, whole: from === 0 && to === e.words.length - 1,
  });
  const entry = (s: number, a: number) => entries.find((e) => e.surah === s && e.ayah === a);

  // 1. references: "2:255", "2 255", "البقرة 255", "al-baqarah 255"
  const ref = q.match(/^(\d{1,3})\s*[: ]\s*(\d{1,3})$/);
  if (ref) {
    const e = entry(Number(ref[1]), Number(ref[2]));
    return e ? { hits: [ayahHit(e)], total: 1 } : { hits: [], total: 0 };
  }
  const named = q.match(/^(.+?)\s*:?\s*(\d{1,3})$/);
  if (named) {
    const hits = findSurah(named[1].trim(), surahs)
      .map((s) => entry(s.id, Number(named[2])))
      .filter((e): e is Entry => !!e)
      .map((e) => ayahHit(e));
    if (hits.length) return { hits, total: hits.length };
  }

  // 2. surah names
  const surahHits: Hit[] = findSurah(q, surahs).slice(0, 5).map((s) => ({ kind: 'surah', surah: s.id }));

  // 3. phrase in the text; if none, ayat containing every typed word
  const hits: Hit[] = [];
  let total = 0;
  for (const e of entries) {
    const i = e.norm.indexOf(q);
    if (i < 0) continue;
    total++;
    if (hits.length < MAX_HITS) {
      const [from, to] = wordRange(e, i, i + q.length);
      hits.push(ayahHit(e, from, to));
    }
  }
  if (total === 0) {
    const terms = q.split(' ').filter((t) => t.length > 1);
    if (terms.length > 1) {
      for (const e of entries) {
        if (!terms.every((t) => e.norm.includes(t))) continue;
        total++;
        if (hits.length < MAX_HITS) hits.push(ayahHit(e));
      }
    }
  }
  return { hits: [...presetHits, ...surahHits, ...hits], total: total + surahHits.length + presetHits.length };
}
