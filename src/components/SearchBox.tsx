import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { numberFmt } from '../i18n';
import { ALIASES, COLLECTIONS } from '../data/collections';
import { loadSearchIndex, search, type Hit, type Preset } from '../lib/search';
import type { Selection, Surah } from '../lib/types';

type Props = { surahs: Surah[]; onPick: (s: Selection) => void };

/** Find an ayah by words from it (with or without harakat), by surah name, or by reference. */
export function SearchBox({ surahs, onPick }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const num = (n: number) => numberFmt(lang, n);
  const listId = useId();
  const [q, setQ] = useState('');
  const presets = (l: string): Preset[] =>
    [...ALIASES, ...COLLECTIONS.flatMap((c) => c.items.map((it) => ({ ...it, names: [it.ar, it.en] })))].map((p) => ({
      sel: p.sel,
      names: p.names,
      title: l === 'ar' ? p.ar : p.en,
    }));
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [res, setRes] = useState<{ hits: Hit[]; total: number } | null>(null);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setRes(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setState('loading');
      search(q, surahs, presets(lang))
        .then((r) => {
          if (cancelled) return;
          setRes(r);
          setActive(0);
          setState('idle');
        })
        .catch(() => !cancelled && setState('error'));
    }, 140);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, surahs]);

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const name = (id: number) => {
    const s = surahs.find((x) => x.id === id);
    return s ? (lang === 'ar' ? s.ar : s.en) : '';
  };

  const choose = (h: Hit, phraseOnly = false) => {
    if (h.kind === 'preset') onPick(h.sel);
    else if (h.kind === 'surah') onPick({ surah: h.surah, from: 1, to: 1 });
    else if (phraseOnly && !h.whole) {
      // keep the ayah-end marker only when the phrase reaches the end of the ayah
      const lastWord = h.to === h.words.length - 1;
      onPick({ surah: h.surah, from: h.ayah, to: h.ayah, wordStart: h.from, wordEnd: lastWord ? h.to + 1 : h.to });
    } else onPick({ surah: h.surah, from: h.ayah, to: h.ayah });
    setOpen(false);
  };

  const hits = res?.hits ?? [];
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(hits.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && hits[active]) {
      e.preventDefault();
      choose(hits[active]);
    } else if (e.key === 'Escape') setOpen(false);
  };

  const showPanel = open && q.trim().length >= 2;

  return (
    <div ref={boxRef} className="relative">
      <label htmlFor="ayah-search" className="sr-only">{t('searchLabel')}</label>
      <div className="relative">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-5 text-muted" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          id="ayah-search"
          type="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && hits[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder={t('searchPlaceholder')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            loadSearchIndex().catch(() => undefined); // warm the index while the user types
          }}
          onKeyDown={onKey}
          className="field min-h-[52px] ps-11 text-[16px]"
        />
      </div>

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_12px_32px_rgba(0,0,0,.14)]">
          <div className="flex items-center justify-between border-b border-line px-3.5 py-2 text-[13px] text-muted">
            <span>
              {state === 'loading' && !res
                ? t('searching')
                : state === 'error'
                  ? t('searchError')
                  : res && res.total > 0
                    ? t('resultsN', { count: res.total }).replace(String(res.total), num(res.total))
                    : res
                      ? t('noResults')
                      : t('searching')}
            </span>
            {res && res.total > hits.length && <span>{t('showingFirst', { n: num(hits.length) })}</span>}
          </div>
          <ul id={listId} role="listbox" className="max-h-[min(380px,55vh)] overflow-y-auto py-1">
            {hits.map((h, i) => (
              <li
                key={h.kind === 'preset' ? `p${i}` : h.kind === 'surah' ? `s${h.surah}` : `${h.surah}:${h.ayah}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                className={`flex items-start gap-2 px-3.5 py-2.5 ${i === active ? 'bg-ground' : ''}`}
              >
                <button type="button" onClick={() => choose(h)} className="min-w-0 flex-1 text-start">
                  {h.kind === 'preset' ? (
                    <span className="block">
                      <span className="block text-[15px] font-semibold">{h.title}</span>
                      <span className="text-[13px] text-muted">
                        {name(h.sel.surah)} · {num(h.sel.surah)}:{num(h.sel.from)}
                        {h.sel.to > h.sel.from ? `–${num(h.sel.to)}` : ''}
                      </span>
                    </span>
                  ) : h.kind === 'surah' ? (
                    <span className="text-[15px] font-semibold">
                      {t('surahResult', { name: name(h.surah) })}
                      <span className="ms-2 text-[13px] font-normal text-muted">{num(h.surah)}</span>
                    </span>
                  ) : (
                    <>
                      <span className="block text-[13px] font-medium text-emerald-ink">
                        {name(h.surah)} · {num(h.surah)}:{num(h.ayah)}
                      </span>
                      <Snippet h={h} />
                    </>
                  )}
                </button>
                {h.kind === 'ayah' && !h.whole && (
                  <button
                    type="button"
                    onClick={() => choose(h, true)}
                    className="mt-4 shrink-0 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-emerald-ink ring-1 ring-emerald/40 hover:bg-emerald hover:text-white"
                  >
                    {t('phraseOnly')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The ayah around the match, matched words highlighted. */
function Snippet({ h }: { h: Extract<Hit, { kind: 'ayah' }> }) {
  const ctx = 6;
  const a = h.whole ? 0 : Math.max(0, h.from - ctx);
  const b = h.whole ? Math.min(h.words.length - 1, 18) : Math.min(h.words.length - 1, h.to + ctx);
  return (
    <span dir="rtl" lang="ar" className="mt-0.5 block text-[16px] leading-relaxed">
      {a > 0 && '… '}
      {h.words.slice(a, b + 1).map((w, k) => {
        const i = a + k;
        const hit = !h.whole && i >= h.from && i <= h.to;
        return (
          <span key={i}>
            {hit ? <mark className="rounded bg-gold/35 px-0.5 text-ink">{w}</mark> : w}{' '}
          </span>
        );
      })}
      {b < h.words.length - 1 && '…'}
    </span>
  );
}
