import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { normalize, search } from './search';
import type { Surah } from './types';

const root = path.resolve(__dirname, '../..');
const hasData = fs.existsSync(path.join(root, 'public/data/search.json'));
let surahs: Surah[] = [];

beforeAll(() => {
  if (!hasData) return;
  globalThis.fetch = (async (url: string) =>
    new Response(fs.readFileSync(path.join(root, 'public', String(url).replace(/^\//, ''))))) as typeof fetch;
  surahs = JSON.parse(fs.readFileSync(path.join(root, 'public/data/surahs.json'), 'utf8'));
});

describe('normalize', () => {
  it('ignores harakat and letter variants', () => {
    expect(normalize('وَشِفَاءٌ لِّمَا فِي الصُّدُورِ')).toBe(normalize('وشفاء لما في الصدور'));
    expect(normalize('ٱلرَّحْمَٰنِ')).toBe('الرحمن');
    expect(normalize('هدى')).toBe(normalize('هُدًى'));
    expect(normalize('٢٥٥')).toBe('255');
  });
});

describe.runIf(hasData)('search', () => {
  it('finds a phrase typed without harakat and maps it to mushaf words', async () => {
    const { hits } = await search('وشفاء لما في الصدور', surahs);
    const h = hits.find((x) => x.kind === 'ayah' && x.surah === 10 && x.ayah === 57);
    expect(h).toMatchObject({ from: 7, to: 10, whole: false });
  });

  it('accepts references in several forms', async () => {
    for (const q of ['2:255', '٢:٢٥٥', 'البقرة 255', 'al-baqarah 255']) {
      const { hits } = await search(q, surahs);
      expect(hits[0]).toMatchObject({ kind: 'ayah', surah: 2, ayah: 255, whole: true });
    }
  });

  it('finds well-known names', async () => {
    const presets = [{ sel: { surah: 2, from: 255, to: 255 }, names: ['آية الكرسي'], title: 'آية الكرسي' }];
    const { hits } = await search('اية الكرسي', surahs, presets);
    expect(hits[0]).toMatchObject({ kind: 'preset', sel: { surah: 2, from: 255 } });
  });

  it('suggests a surah by name', async () => {
    const { hits } = await search('يونس', surahs);
    expect(hits[0]).toEqual({ kind: 'surah', surah: 10 });
  });

  it('falls back to ayat containing every word', async () => {
    const { hits, total } = await search('الصدور شفاء', surahs);
    expect(total).toBeGreaterThan(0);
    expect(hits.some((h) => h.kind === 'ayah' && h.surah === 10 && h.ayah === 57)).toBe(true);
  });
});
