// One-time data fetch: Quran word data (QPC V2 glyph codes) + per-page QPC V2 fonts.
// Usage: node scripts/fetch-data.mjs [--skip-fonts]
// Text & glyph data: Quran.com API v4. Fonts: King Fahd Glorious Quran Printing Complex (QPC V2), via Quran.com CDN.
import fs from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.quran.com/api/v4';
const FONT_URL = (p) => `https://static.qurancdn.com/fonts/quran/hafs/v2/ttf/p${p}.ttf`;
const ROOT = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const FONT_DIR = path.join(ROOT, 'public', 'fonts', 'qpc-v2');
const skipFonts = process.argv.includes('--skip-fonts');

async function getJson(url, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'quran-print-data-script' } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return await res.json();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

async function fetchChapters() {
  const [en, ar] = await Promise.all([
    getJson(`${API}/chapters?language=en`),
    getJson(`${API}/chapters?language=ar`),
  ]);
  return en.chapters.map((c, i) => ({
    id: c.id,
    ar: c.name_arabic,
    en: c.name_simple,
    enMeaning: c.translated_name.name,
    verses: c.verses_count,
    place: c.revelation_place,
    arMeaning: ar.chapters[i].translated_name.name,
  }));
}

// Per verse: array of words [glyph, page, type, uthmani]; type 'w' word | 'e' ayah-end marker
async function fetchChapter(id, versesCount) {
  const verses = [];
  const perPage = 50;
  for (let page = 1; (page - 1) * perPage < versesCount; page++) {
    const j = await getJson(
      `${API}/verses/by_chapter/${id}?words=true&word_fields=code_v2,v2_page,text_uthmani&fields=page_number&per_page=${perPage}&page=${page}`,
    );
    for (const v of j.verses) {
      verses[v.verse_number - 1] = v.words.map((w) => [
        w.code_v2,
        w.v2_page,
        w.char_type_name === 'end' ? 'e' : 'w',
        w.char_type_name === 'end' ? '' : w.text_uthmani,
      ]);
    }
  }
  if (verses.length !== versesCount || verses.some((v) => !v)) throw new Error(`incomplete chapter ${id}`);
  return verses;
}

async function main() {
  await fs.mkdir(path.join(DATA_DIR, 'surahs'), { recursive: true });
  const chapters = await fetchChapters();
  await fs.writeFile(path.join(DATA_DIR, 'surahs.json'), JSON.stringify(chapters));
  console.log('chapters:', chapters.length);

  let done = 0;
  await pool(chapters, 6, async (c) => {
    const file = path.join(DATA_DIR, 'surahs', `${c.id}.json`);
    try { await fs.access(file); done++; return; } catch {}
    const verses = await fetchChapter(c.id, c.verses);
    await fs.writeFile(file, JSON.stringify(verses));
    done++;
    if (done % 10 === 0) console.log(`surahs ${done}/114`);
  });

  if (skipFonts) return;
  await fs.mkdir(FONT_DIR, { recursive: true });
  const pages = Array.from({ length: 604 }, (_, i) => i + 1);
  let fdone = 0;
  await pool(pages, 8, async (p) => {
    const file = path.join(FONT_DIR, `p${p}.ttf`);
    try { await fs.access(file); fdone++; return; } catch {}
    for (let i = 0; ; i++) {
      try {
        const res = await fetch(FONT_URL(p));
        if (!res.ok) throw new Error(`${res.status}`);
        await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
        break;
      } catch (e) {
        if (i >= 4) throw new Error(`font p${p}: ${e.message}`);
        await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
      }
    }
    fdone++;
    if (fdone % 50 === 0) console.log(`fonts ${fdone}/604`);
  });
  console.log('done');
}

main().catch((e) => { console.error(e); process.exit(1); });
