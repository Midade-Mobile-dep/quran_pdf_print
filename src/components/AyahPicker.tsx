import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { numberFmt } from '../i18n';
import { glyphInfo } from '../lib/quran';
import type { Selection, Surah, Word } from '../lib/types';
import { Label } from './ui';

export const MAX_AYAHS = 10;

type Props = {
  surahs: Surah[];
  sel: Selection;
  onChange: (s: Selection) => void;
  words: Word[] | null; // all words of the selected ayahs (untrimmed), when loaded
};

export function AyahPicker({ surahs, sel, onChange, words }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const num = (n: number) => numberFmt(lang, n);
  const surah = surahs.find((s) => s.id === sel.surah);
  const verses = surah?.verses ?? 1;
  const [anchor, setAnchor] = useState<number | null>(null);

  const ayahOptions = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i).map((a) => (
      <option key={a} value={a}>{num(a)}</option>
    ));

  const trimmed = sel.wordStart !== undefined || sel.wordEnd !== undefined;
  const start = sel.wordStart ?? 0;
  const end = sel.wordEnd ?? (words ? words.length - 1 : 0);

  const tapWord = (i: number) => {
    if (!words) return;
    if (anchor === null) {
      setAnchor(i);
      onChange({ ...sel, wordStart: i, wordEnd: i });
    } else {
      setAnchor(null);
      const a = Math.min(anchor, i), b = Math.max(anchor, i);
      // a selection reaching the last word of an ayah keeps that ayah's number marker
      const bb = words[b + 1]?.end ? b + 1 : b;
      if (a === 0 && bb === words.length - 1) onChange({ surah: sel.surah, from: sel.from, to: sel.to });
      else onChange({ ...sel, wordStart: a, wordEnd: bb });
    }
  };

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Label htmlFor="surah">{t('searchAyah')}</Label>
          <select
            id="surah"
            className="field"
            value={sel.surah}
            onChange={(e) => {
              setAnchor(null);
              onChange({ surah: Number(e.target.value), from: 1, to: 1 });
            }}
          >
            {surahs.map((s) => (
              <option key={s.id} value={s.id}>
                {num(s.id)}. {lang === 'ar' ? s.ar : `${s.en} (${s.enMeaning})`}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="from">{t('fromAyah')}</Label>
          <select
            id="from"
            className="field tabular-nums"
            value={sel.from}
            onChange={(e) => {
              setAnchor(null);
              const from = Number(e.target.value);
              onChange({ surah: sel.surah, from, to: Math.min(Math.max(sel.to, from), from + MAX_AYAHS - 1, verses) });
            }}
          >
            {ayahOptions(1, verses)}
          </select>
        </div>
        <div>
          <Label htmlFor="to">{t('toAyah')}</Label>
          <select
            id="to"
            className="field tabular-nums"
            value={sel.to}
            onChange={(e) => {
              setAnchor(null);
              onChange({ surah: sel.surah, from: sel.from, to: Number(e.target.value) });
            }}
          >
            {ayahOptions(sel.from, Math.min(verses, sel.from + MAX_AYAHS - 1))}
          </select>
        </div>
      </div>
      {verses > MAX_AYAHS && sel.to - sel.from === MAX_AYAHS - 1 && (
        <p className="text-[13px] text-muted">{t('maxAyahs', { n: num(MAX_AYAHS) })}</p>
      )}

      <details className="group rounded-xl ring-1 ring-line open:p-2 [&:not([open])]:px-3" open={trimmed || undefined}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[14px] font-medium text-ink">
          <svg viewBox="0 0 20 20" className="size-4 text-muted transition group-open:rotate-90 rtl:-scale-x-100" fill="currentColor" aria-hidden>
            <path d="M7 4l6 6-6 6z" />
          </svg>
          {trimmed && words ? t('partSelected', { count: num(words.slice(start, end + 1).filter((w) => !w.end).length) }) : t('partOfAyah')}
        </summary>
        <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
          {trimmed && (
            <button
              type="button"
              className="min-h-9 rounded-lg px-3 text-[14px] font-medium text-emerald-ink underline-offset-4 hover:underline"
              onClick={() => {
                setAnchor(null);
                onChange({ surah: sel.surah, from: sel.from, to: sel.to });
              }}
            >
              {t('wholeSelection')}
            </button>
          )}
        </div>
        <div dir="rtl" className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto rounded-xl bg-ground p-2 ring-1 ring-line">
          {words
            ? words.map((w, i) => {
                if (w.end) return <AyahEnd key={i} word={w} on={!trimmed || (i >= start && i <= end)} />;
                const on = trimmed && i >= start && i <= end;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => tapWord(i)}
                    aria-pressed={on}
                    aria-label={w.text}
                    className={`grid min-h-11 place-items-center rounded-lg px-2 transition-colors focus-visible:outline-2 focus-visible:outline-gold ${
                      anchor === i ? 'bg-gold text-white' : on ? 'bg-emerald text-white' : trimmed ? 'bg-surface text-muted/70 ring-1 ring-line hover:text-ink' : 'bg-surface text-ink ring-1 ring-line hover:ring-emerald/60'
                    }`}
                  >
                    <GlyphSvg word={w} height={30} />
                  </button>
                );
              })
            : Array.from({ length: 8 }, (_, i) => <span key={i} className="h-11 w-16 animate-pulse rounded-lg bg-line/60" />)}
        </div>
        <p className="mt-2 text-[13px] text-muted">{t('wordsHint')}</p>
      </details>
    </div>
  );
}

function AyahEnd({ word, on }: { word: Word; on: boolean }) {
  return (
    <span className={`grid min-h-11 place-items-center px-1 ${on ? 'text-emerald-ink' : 'text-muted/60'}`}>
      <GlyphSvg word={word} height={26} />
    </span>
  );
}

export function GlyphSvg({ word, height }: { word: Word; height: number }) {
  const g = glyphInfo(word);
  const left = Math.min(0, g.minX), right = Math.max(g.adv, g.maxX);
  const top = -g.upm * 1.05, h = g.upm * 1.75; // generous fixed band so chips line up
  return (
    <svg viewBox={`${left} ${top} ${right - left} ${h}`} height={height} width={(height * (right - left)) / h} aria-hidden>
      <path d={g.d} fill="currentColor" />
    </svg>
  );
}
