import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { COLLECTIONS } from '../data/collections';
import { numberFmt } from '../i18n';
import type { Selection, Surah } from '../lib/types';

const same = (a: Selection, b: Selection) =>
  a.surah === b.surah && a.from === b.from && a.to === b.to && a.wordStart === b.wordStart && a.wordEnd === b.wordEnd;

export function Collections({ sel, onPick, surahs }: { sel: Selection; onPick: (s: Selection) => void; surahs: Surah[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as 'ar' | 'en';
  const [tab, setTab] = useState(COLLECTIONS[0].id);
  const col = COLLECTIONS.find((c) => c.id === tab)!;
  const num = (n: number) => numberFmt(lang, n);

  return (
    <div>
      <h3 className="mb-3 text-[14px] font-medium text-muted">{t('collections')}</h3>
      <div className="-mx-1 -mt-1 mb-2 flex gap-1.5 overflow-x-auto px-1 py-1" role="tablist">
        {COLLECTIONS.map((c) => (
          <button
            key={c.id}
            role="tab"
            type="button"
            aria-selected={c.id === tab}
            onClick={() => setTab(c.id)}
            className={`min-h-10 shrink-0 rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-gold ${
              c.id === tab ? 'bg-ink text-ground' : 'bg-ground text-ink ring-1 ring-line hover:ring-ink/30'
            }`}
          >
            {c[lang]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-2">
        {col.items.map((it) => {
          const active = same(it.sel, sel);
          const s = surahs.find((x) => x.id === it.sel.surah);
          const ref = `${s ? (lang === 'ar' ? s.ar : s.en) : ''} ${num(it.sel.surah)}:${num(it.sel.from)}${it.sel.to > it.sel.from ? `–${num(it.sel.to)}` : ''}`;
          return (
            <button
              key={it.en}
              type="button"
              onClick={() => onPick(it.sel)}
              aria-pressed={active}
              className={`flex min-h-16 flex-col items-start justify-center gap-0.5 rounded-xl px-3.5 py-2.5 text-start transition focus-visible:outline-2 focus-visible:outline-gold ${
                active ? 'bg-emerald text-white' : 'bg-ground ring-1 ring-line hover:ring-emerald/50'
              }`}
            >
              <span className="text-[15px] font-semibold leading-snug">{it[lang]}</span>
              <span className={`text-[13px] ${active ? 'text-white/75' : 'text-muted'}`}>{ref}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
