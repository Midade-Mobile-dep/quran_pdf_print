// Smoke test: build PDFs from real data in Node (fetch is mapped to ./public).
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
globalThis.fetch = (async (url: string) => {
  const file = path.join(root, 'public', String(url).replace(/^\//, ''));
  const buf = fs.readFileSync(file);
  return new Response(buf);
}) as typeof fetch;

const { selectionWords, trimWords, prepareGlyphs, glyphMetrics } = await import('../src/lib/quran.ts');
const { layout } = await import('../src/lib/layout.ts');
const { FRAME_GEOMETRY } = await import('../src/lib/frames.ts');
const { buildPdf } = await import('../src/lib/pdf.ts');

const cases = [
  { name: 'kursi', sel: { surah: 2, from: 255, to: 255 }, mode: { kind: 'sheets', count: 4 }, frame: 'classic' },
  { name: 'ikhlas', sel: { surah: 112, from: 1, to: 1 }, mode: { kind: 'words', perSheet: 1 }, frame: 'geometric' },
  { name: 'taha', sel: { surah: 20, from: 114, to: 114, wordStart: 13, wordEnd: 17 }, mode: { kind: 'wall', widthCm: 120 }, frame: 'arabesque' },
  { name: 'stars', sel: { surah: 94, from: 5, to: 6 }, mode: { kind: 'sheets', count: 2 }, frame: 'stars' },
  ...(['classic', 'geometric', 'arabesque', 'stars'] as const).map((frame) => ({
    name: `portrait-${frame}`, sel: { surah: 1, from: 2, to: 2 }, mode: { kind: 'sheets', count: 3 }, frame, orientation: 'portrait' as const,
  })),
  // words made of several glyphs: hizb marker (dropped), pause marks, two words in one glyph run
  { name: 'hijr49', sel: { surah: 15, from: 49, to: 49 }, mode: { kind: 'sheets', count: 2 }, frame: 'classic' },
  { name: 'nur35', sel: { surah: 24, from: 35, to: 35, wordStart: 0, wordEnd: 3 }, mode: { kind: 'sheets', count: 2 }, frame: 'classic' },
  { name: 'anfal6', sel: { surah: 8, from: 6, to: 6 }, mode: { kind: 'sheets', count: 3 }, frame: 'classic' },
  { name: 'baqarah2', sel: { surah: 2, from: 2, to: 2 }, mode: { kind: 'sheets', count: 2 }, frame: 'classic' },
  { name: 'portrait-kursi', sel: { surah: 2, from: 255, to: 255 }, mode: { kind: 'sheets', count: 4 }, frame: 'classic', orientation: 'portrait' as const },
];
for (const c of cases) {
  const words = trimWords(await selectionWords(c.sel as any), c.sel as any);
  await prepareGlyphs(words);
  const l = layout({ words, metric: glyphMetrics, mode: c.mode as any, frame: FRAME_GEOMETRY[c.frame], footer: 6, orientation: 'orientation' in c ? c.orientation : 'landscape' });
  const bytes = await buildPdf(l, { frame: c.frame, frameColor: '#0f5132', inkColor: '#111111', showRef: false }, c.name);
  fs.mkdirSync(path.join(root, '.tmp'), { recursive: true });
  fs.writeFileSync(path.join(root, '.tmp', `${c.name}.pdf`), bytes);
  console.log(c.name, l.paper.orientation, 'sheets', l.sheets.length, 'font mm', l.fontSize.toFixed(1), 'bytes', bytes.length);
}
