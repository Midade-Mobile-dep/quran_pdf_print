// Checks every word of the Quran data against its page font: each character must have a real
// glyph, and the composed word must have an outline and a width. Run: npm run verify:glyphs
import fs from 'node:fs';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { composeGlyphs, toWord, wordParts } from '../src/lib/quran.ts';
import type { RawWord } from '../src/lib/types.ts';

const root = path.resolve(import.meta.dirname, '..');
// Words come in page order, so keeping the last two page fonts is enough (all 604 don't fit in memory).
const fonts = new Map<number, ReturnType<typeof fontkit.create>>();
const seenPages = new Set<number>();
const font = (p: number) => {
  let f = fonts.get(p);
  if (!f) {
    f = fontkit.create(fs.readFileSync(path.join(root, 'public/fonts/qpc-v2', `p${p}.ttf`)));
    fonts.set(p, f);
    seenPages.add(p);
    if (fonts.size > 2) fonts.delete(fonts.keys().next().value!);
  }
  return f;
};

let words = 0, multi = 0, hizb = 0, spacesLeft = 0;
const errors: string[] = [];
for (let s = 1; s <= 114; s++) {
  const verses: RawWord[][] = JSON.parse(fs.readFileSync(path.join(root, 'public/data/surahs', `${s}.json`), 'utf8'));
  verses.forEach((ayah, ai) =>
    ayah.forEach((raw, wi) => {
      words++;
      const where = `${s}:${ai + 1} word ${wi} «${raw[3]}»`;
      if (raw[3].startsWith('۞')) hizb++;
      const w = toWord(raw, ai + 1);
      if (w.text.includes('۞') || w.glyph.length === 0) errors.push(`${where}: hizb marker not removed cleanly`);
      if ([...w.glyph].length > 1) multi++;
      if (w.glyph.includes(' ')) spacesLeft++;
      try {
        const f = font(w.page);
        const g = composeGlyphs(wordParts(f, w.glyph), f.unitsPerEm);
        if (!(g.adv > 0) || !(g.maxX > g.minX) || !(g.maxY > g.minY)) errors.push(`${where}: empty or zero-width word`);
      } catch (e) {
        errors.push(`${where}: ${(e as Error).message}`);
      }
    }),
  );
}
console.log(`words ${words}, multi-glyph ${multi}, hizb markers removed ${hizb}, spaces left inside words ${spacesLeft}, pages ${seenPages.size}`);
if (errors.length) {
  console.error(`${errors.length} problem(s):\n` + errors.slice(0, 50).join('\n'));
  process.exit(1);
}
console.log('OK: every word has all its glyphs');
