import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AyahPicker } from './components/AyahPicker';
import { Collections } from './components/Collections';
import { SearchBox } from './components/SearchBox';
import { DesignControls, OrientationToggle, SplitControls, toMode, type SplitSettings } from './components/Controls';
import { Step } from './components/ui';
import { SheetThumb, WallPreview } from './components/WallPreview';
import { applyLang, numberFmt, type Lang } from './i18n';
import { FRAME_GEOMETRY } from './lib/frames';
import { layout as computeLayout } from './lib/layout';
import { glyphMetrics, loadSurahs, pendingFontPages, prepareGlyphs, selectionWords, trimWords } from './lib/quran';
import { trackExport } from './lib/stats';
import type { Design, Orientation, Selection, Surah, Word } from './lib/types';

type Settings = { sel: Selection; split: SplitSettings; design: Design };

const DEFAULTS: Settings = {
  // Yunus 10:57, «قد جاءتكم موعظة من ربكم وشفاء لما في الصدور»
  sel: { surah: 10, from: 57, to: 57, wordStart: 2, wordEnd: 10 },
  split: { kind: 'wall', perSheet: 2, wallCm: 120, sheets: 4, lines: 'auto', orientation: 'landscape' },
  design: { frame: 'classic', frameColor: '#0f5132', inkColor: '#111111', showRef: true },
};
const STORE = 'settings-v3'; // bumped so visitors start on the new default ayah
const FONT_BYTES = 330_000; // average size of one page font, for the progress bar
const BRAND = `${import.meta.env.BASE_URL}brand/ayati-mark.png`;
/** Full logo (printer and numbered pages) for large spots, always on emerald. */
const BRAND_FULL = `${import.meta.env.BASE_URL}brand/ayati-full.png`;

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? '');
    const design = { ...DEFAULTS.design, ...s.design };
    if (!(design.frame in FRAME_GEOMETRY)) design.frame = DEFAULTS.design.frame; // a style that no longer exists
    const split = { ...DEFAULTS.split, ...s.split };
    if (split.orientation !== 'portrait') split.orientation = 'landscape';
    return { sel: { ...DEFAULTS.sel, ...s.sel }, split, design };
  } catch {
    return DEFAULTS;
  }
}

const selKey = (s: Selection) => `${s.surah}:${s.from}-${s.to}`;

export default function App() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const rtl = lang === 'ar';
  const num = (n: number, d = 0) => numberFmt(lang, n, d);

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const { sel, split, design } = settings;
  const setSel = (s: Selection) => setSettings((x) => ({ ...x, sel: s }));
  useEffect(() => localStorage.setItem(STORE, JSON.stringify(settings)), [settings]);

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [loaded, setLoaded] = useState<{ key: string; words: Word[] } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [progress, setProgress] = useState(0);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<null | 'done' | 'guide'>(null);

  useEffect(() => {
    loadSurahs().then(setSurahs).catch(() => setStatus('error'));
  }, [retry]);

  const key = selKey(sel);
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setProgress(0);
    (async () => {
      const words = await selectionWords(sel);
      const total = Math.max(1, pendingFontPages(words).length * FONT_BYTES);
      let got = 0;
      await prepareGlyphs(words, (n) => {
        got += n;
        if (!cancelled) setProgress(Math.min(99, Math.round((got / total) * 100)));
      });
      if (!cancelled) {
        setLoaded({ key, words });
        setStatus('ready');
      }
    })().catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);

  const words = loaded?.key === key ? loaded.words : null;
  const shown = words ? trimWords(words, sel) : loaded ? loaded.words : [];

  const layout = useMemo(
    () =>
      computeLayout({
        words: shown,
        metric: glyphMetrics,
        mode: toMode(split),
        frame: FRAME_GEOMETRY[design.frame],
        lines: split.lines,
        orientation: split.orientation,
        footer: design.showRef ? 7 : 0,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shown.length, shown[0], shown[shown.length - 1], split, design.frame, design.showRef],
  );

  const surah = surahs.find((s) => s.id === sel.surah);
  const ayahText = sel.to > sel.from ? `${num(sel.from)}–${num(sel.to)}` : num(sel.from);
  const refLabel = surah
    ? rtl
      ? t('refLabel', { surah: surah.ar, ayah: ayahText })
      : t('refLabel', { surah: surah.en, ayah: `${sel.surah}:${sel.to > sel.from ? `${sel.from}–${sel.to}` : sel.from}` })
    : '';
  const label = design.showRef ? refLabel : undefined;

  const n = layout.sheets.length;
  const panelCm = { w: layout.panelW / 10, h: layout.panelH / 10 };
  const wallMm = split.kind === 'wall' ? split.wallCm * 10 : undefined;

  const download = async () => {
    if (!words || busy) return;
    setBusy(true);
    try {
      const { buildPdf, renderLabel } = await import('./lib/pdf');
      const lbl = label ? await renderLabel(label, rtl, design.inkColor) : undefined;
      const bytes = await buildPdf(layout, design, `${refLabel}`, lbl);
      const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quran-${sel.surah}-${sel.from}${sel.to > sel.from ? `-${sel.to}` : ''}-${n}sheets.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      trackExport();
      setDialog('done');
    } finally {
      setBusy(false);
    }
  };

  // Mobile: show a slim preview bar once the main preview scrolls away.
  const heroRef = useRef<HTMLDivElement>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setHeroVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [zoom, setZoom] = useState(false);
  const setOrientation = (orientation: Orientation) => setSettings((x) => ({ ...x, split: { ...x.split, orientation } }));
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 640px)').matches);
  useEffect(() => {
    const mq = matchMedia('(max-width: 640px)');
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const switchLang = () => {
    const next: Lang = lang === 'ar' ? 'en' : 'ar';
    i18n.changeLanguage(next);
    applyLang(next);
  };

  const sheetsText = t('sheetsN', { count: n }).replace(String(n), num(n));
  const summary = (
    <dl className="grid grid-cols-2 gap-3">
      <Fact k={t('paper')} v={sheetsText} />
      <Fact k={t('panelSize')} v={`${num(panelCm.w)} × ${num(panelCm.h)} ${t('cm')}`} />
    </dl>
  );

  const ready = status === 'ready' && n > 0;
  const downloadButton = (
    <button
      type="button"
      onClick={download}
      disabled={!ready || busy}
      className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-gold px-5 text-[17px] font-semibold text-[#1b1406] shadow-[inset_0_-2px_0_rgba(0,0,0,.12)] transition hover:brightness-105 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
      </svg>
      {busy ? t('generating') : t('download')}
    </button>
  );

  return (
    <div className="min-h-full pb-28 lg:pb-0">
      {/* Slim sticky preview for phones */}
      {ready && (
        <div
          inert={heroVisible}
          className={`fixed inset-x-0 top-0 z-30 border-b border-white/10 bg-emerald-deep px-3 py-2 transition-transform duration-300 lg:hidden ${
            heroVisible ? '-translate-y-full' : 'translate-y-0'
          }`}
        >
          <div className="mx-auto flex h-16 max-w-xl items-center gap-2">
            <div aria-hidden className="h-full min-w-0 flex-1">
              <WallPreview layout={layout} design={design} label={label} rtl={rtl} compact />
            </div>
            <OrientationToggle value={split.orientation} onChange={setOrientation} compact />
          </div>
        </div>
      )}

      <header className="bg-emerald-deep text-white">
        <div className="band band-head mx-auto grid max-w-[1240px] gap-x-6 pb-0 md:grid-cols-[auto_minmax(0,1fr)]">
          {/* full logo anchors the header on tablets and up */}
          <img src={BRAND_FULL} alt={t('appName')} className="hidden h-[148px] w-auto self-center md:row-span-2 md:block lg:h-[160px]" />
          <div className="flex items-center gap-3 pt-1">
            <img src={BRAND} alt="" className="h-12 w-auto md:hidden" />
            <span className="text-[24px] font-bold leading-none md:hidden">{t('appName')}</span>
            <button
              type="button"
              onClick={() => setDialog('guide')}
              className="ms-auto flex min-h-11 items-center gap-2 rounded-full bg-gold px-4 text-[15px] font-semibold text-[#1b1406] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <PrinterIcon />
              <span className="max-sm:sr-only">{t('printGuide')}</span>
            </button>
            <button
              type="button"
              onClick={switchLang}
              className="min-h-11 rounded-full px-4 text-[15px] font-medium text-white/90 ring-1 ring-white/25 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-gold"
              lang={lang === 'ar' ? 'en' : 'ar'}
            >
              {t('langSwitch')}
            </button>
          </div>
          <div className="mt-5 md:mt-0">
            <h1 className="text-[clamp(32px,5vw,48px)] font-bold leading-[1.1] tracking-[-0.02em]">
              {surah ? (rtl ? `${surah.ar} ${ayahText}` : `${surah.en} ${sel.surah}:${sel.to > sel.from ? `${sel.from}–${sel.to}` : sel.from}`) : t('appName')}
            </h1>
            <p className="mt-2 max-w-[60ch] text-[16px] text-white/75">{t('tagline')}</p>
            <button
              type="button"
              onClick={() => setZoom((z) => !z)}
              className="mt-4 hidden min-h-11 rounded-full px-4 text-[14px] font-medium text-white/85 ring-1 ring-white/25 hover:bg-white/10 max-lg:inline-block"
            >
              {zoom ? '−' : '+'} {t('wallPreview')}
            </button>
          </div>
        </div>
        <div ref={heroRef} className="mx-auto mt-4 max-w-[1240px] px-[max(16px,5vw)] min-[1300px]:px-0">
          <div className="relative">
          {ready && (
            <div className="rounded-t-2xl bg-[var(--wall)] px-3 pt-3 sm:absolute sm:start-3 sm:top-3 sm:z-10 sm:bg-transparent sm:p-0">
              <OrientationToggle value={split.orientation} onChange={setOrientation} layout={layout} />
            </div>
          )}
          <div className={`relative sm:rounded-t-2xl ${ready ? '' : 'rounded-t-2xl'} ${zoom ? 'overflow-x-auto' : ''}`}>
            <div className={`relative min-h-[180px] w-full overflow-hidden bg-[var(--wall)] sm:rounded-t-2xl ${ready ? '' : 'rounded-t-2xl'} ${zoom ? 'min-w-[260%]' : ''}`}>
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-2.5 bg-[var(--skirting)]" />
              {shown.length > 0 && (
                <WallPreview
                  layout={layout}
                  design={design}
                  wallMm={wallMm}
                  label={label}
                  rtl={rtl}
                  tight={narrow && !zoom}
                  dims={{ w: `${num(panelCm.w)} ${t('cm')}`, h: `${num(panelCm.h)} ${t('cm')}` }}
                />
              )}
              {status !== 'ready' && (
                <div className="absolute inset-0 grid place-items-center bg-[var(--wall)]/70 backdrop-blur-[1px]">
                  {status === 'loading' ? (
                    <div className="w-60 text-center text-[15px] font-medium text-[var(--wall-ink)]">
                      {t('loadingFonts', { pct: num(progress) })}
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/10">
                        <div className="h-full rounded-full bg-emerald transition-[width]" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-sm px-4 text-center text-[15px] text-[var(--wall-ink)]">
                      <p>{t('loadError')}</p>
                      <button type="button" onClick={() => setRetry((r) => r + 1)} className="mt-3 min-h-11 rounded-lg bg-emerald px-5 font-medium text-white">
                        {t('retry')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </header>

      <main className="band mx-auto grid max-w-[1240px] gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="grid min-w-0 gap-6">
          <Step n={num(1)} title={t('step1')}>
            <div className="grid gap-7">
              {surahs.length > 0 && <SearchBox surahs={surahs} onPick={setSel} />}
              <Collections sel={sel} onPick={setSel} surahs={surahs} />
              {surahs.length > 0 && <AyahPicker surahs={surahs} sel={sel} onChange={setSel} words={words} />}
            </div>
          </Step>
          <Step n={num(2)} title={t('step2')}>
            <SplitControls value={split} layout={ready ? layout : undefined} onChange={(s) => setSettings((x) => ({ ...x, split: s }))} />
          </Step>
          <Step n={num(3)} title={t('step3')}>
            <DesignControls value={design} paper={layout.paper} onChange={(d) => setSettings((x) => ({ ...x, design: d }))} />
          </Step>
        </div>

        <aside className="grid min-w-0 gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-6">
          {summary}
          <div className="hidden lg:block">{downloadButton}</div>
          <div>
            <h2 className="mb-3 flex items-baseline justify-between text-[15px] font-semibold">
              {t('sheetsPreview')}
              <span className="text-[13px] font-normal text-muted">{t('rightToLeft')}</span>
            </h2>
            {ready && (
              <div dir="rtl" className={`grid max-h-[46vh] gap-3 overflow-y-auto pe-1 ${layout.paper.orientation === 'portrait' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {layout.sheets.map((s) => (
                  <SheetThumb key={s.index} layout={layout} index={s.index} design={design} label={label} rtl={rtl} caption={t('sheetN', { n: num(s.index + 1) })} />
                ))}
              </div>
            )}
          </div>
          <p className="text-[13px] leading-relaxed text-muted">{t('respect')}</p>
        </aside>
      </main>

      <footer className="bg-emerald-deep text-white/75">
        <div className="band mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-4 text-[14px]">
          <img src={BRAND_FULL} alt={t('appName')} className="h-36 w-auto" />
          <div className="grid max-w-[60ch] flex-1 gap-2">
            <p className="text-[18px] font-semibold text-white">{t('tagline')}</p>
            <p>{t('respect')}</p>
            <p className="text-[13px] text-white/60">{t('footer')}</p>
          </div>
        </div>
      </footer>

      {/* Fixed download bar for phones and tablets */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="shrink-0 text-[13px] leading-tight text-muted">
            <div className="text-[15px] font-semibold text-ink">{sheetsText}</div>
            {num(panelCm.w)} × {num(panelCm.h)} {t('cm')}
          </div>
          <div className="flex-1">{downloadButton}</div>
        </div>
      </div>

      {dialog && <InfoDialog kind={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted">{k}</dt>
      <dd className="mt-0.5 text-[16px] font-semibold leading-snug tabular-nums">{v}</dd>
    </div>
  );
}

function InfoDialog({ kind, onClose }: { kind: 'done' | 'guide'; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto max-h-[92svh] w-[min(92vw,460px)] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/50"
    >
      <div className="relative grid place-items-center bg-emerald-deep py-5">
        <img src={BRAND_FULL} alt="" className="h-40 w-auto" />
        {kind === 'done' && (
          <span className="absolute bottom-3 end-4 grid size-10 place-items-center rounded-full bg-gold text-[#1b1406]">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        )}
      </div>
      <div className="p-6 pt-5">
        <h2 className="text-[24px] font-bold tracking-[-0.01em]">{kind === 'done' ? t('doneTitle') : t('guideTitle')}</h2>
        <p className="mt-1 text-muted">{kind === 'done' ? t('doneBody') : t('guideBody')}</p>
        <ol className="mt-4 grid list-decimal gap-2 ps-5 text-[15px] marker:font-semibold marker:text-emerald-ink">
          <li>{t('tip1')}</li>
          <li>{t('tip2')}</li>
          <li>{t('tip3')}</li>
        </ol>
        <p className="mt-5 rounded-xl bg-gold/15 p-3 text-[14px] leading-relaxed">{t('respect')}</p>
        <form method="dialog" className="mt-5">
          <button className="min-h-12 w-full rounded-xl bg-emerald text-[16px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">
            {t('close')}
          </button>
        </form>
      </div>
    </dialog>
  );
}

function PrinterIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7z" />
    </svg>
  );
}
