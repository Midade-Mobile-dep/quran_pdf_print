import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AyahPicker } from './components/AyahPicker';
import { Collections } from './components/Collections';
import { DesignControls, toMode, WallSize, WordsSlider, type SplitSettings } from './components/Controls';
import { WallPreview } from './components/WallPreview';
import { applyLang, numberFmt, type Lang } from './i18n';
import { FRAME_GEOMETRY } from './lib/frames';
import { layout as computeLayout } from './lib/layout';
import { glyphMetrics, loadSurahs, pendingFontPages, prepareGlyphs, selectionWords, trimWords } from './lib/quran';
import { trackExport } from './lib/stats';
import type { Design, Selection, Surah, Word } from './lib/types';

type Settings = { sel: Selection; split: SplitSettings; design: Design };

const DEFAULTS: Settings = {
  sel: { surah: 2, from: 255, to: 255 },
  split: { words: 'auto', wallW: 1.2, wallH: 1.5 },
  design: { frame: 'classic', frameColor: '#0f5132', inkColor: '#111111', showRef: true },
};
const STORE = 'settings-v2';
const FONT_BYTES = 330_000; // average size of one page font, for the progress bar
const BRAND = `${import.meta.env.BASE_URL}brand/ayati-mark.png`;

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? '');
    return { sel: { ...DEFAULTS.sel, ...s.sel }, split: { ...DEFAULTS.split, ...s.split }, design: { ...DEFAULTS.design, ...s.design } };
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
  const [menu, setMenu] = useState(false);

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
        footer: design.showRef ? 7 : 0,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shown.length, shown[0], shown[shown.length - 1], split.words, split.wallW, design.frame, design.showRef],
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
  const widthM = layout.panelW / 1000;
  const letterCm = (layout.fontSize * 0.8) / 10; // approx. alif height
  const tooWide = layout.panelW > split.wallW * 1000 + 1;
  const pagesText = t('pagesN', { count: n }).replace(String(n), num(n));

  const download = async () => {
    if (!words || busy) return;
    setBusy(true);
    try {
      const { buildPdf, renderLabel } = await import('./lib/pdf');
      const lbl = label ? await renderLabel(label, rtl, design.inkColor) : undefined;
      const bytes = await buildPdf(layout, design, refLabel, lbl);
      const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ayati-${sel.surah}-${sel.from}${sel.to > sel.from ? `-${sel.to}` : ''}-${n}pages.pdf`;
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

  // Phones: a slim preview bar once the main preview scrolls away.
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewVisible, setPreviewVisible] = useState(true);
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPreviewVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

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

  const go = (id: string) => {
    setMenu(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (id === 'step-ayah') setTimeout(() => document.getElementById('surah')?.focus({ preventScroll: true }), 400);
  };

  const ready = status === 'ready' && n > 0;
  const navItems: { id: string; label: string; action?: () => void }[] = [
    { id: 'top', label: t('nav.home') },
    { id: 'step-ayah', label: t('nav.browse') },
    { id: 'customize', label: t('nav.customize') },
    { id: 'ideas', label: t('nav.ideas') },
    { id: 'pdf', label: t('nav.pdf'), action: download },
  ];

  const downloadButton = (
    <button
      type="button"
      onClick={download}
      disabled={!ready || busy}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald px-4 text-[15px] font-semibold text-white transition hover:bg-emerald-deep active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
    >
      <DownloadIcon />
      {busy ? t('generating') : t('previewAndDownload')}
    </button>
  );

  return (
    <div id="top" className="min-h-full pb-24 lg:pb-0">
      {/* ---------- Navbar ---------- */}
      <header className="sticky top-0 z-40 bg-emerald-deep text-white shadow-[0_1px_0_rgba(255,255,255,.06)]">
        <nav className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-[max(16px,3vw)] min-[1300px]:px-0">
          <a href="#top" onClick={(e) => (e.preventDefault(), go('top'))} className="flex shrink-0 items-center gap-2.5">
            <img src={BRAND} alt="" className="h-11 w-auto" />
            <span className="text-[22px] font-bold leading-none">{t('brand')}</span>
          </a>
          <span className="hidden h-7 w-px bg-white/15 lg:block" />
          <ul className="hidden items-center gap-1 lg:flex">
            {navItems.map((it) => (
              <li key={it.id}>
                <a
                  href={`#${it.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    if (it.action) it.action();
                    else go(it.id);
                  }}
                  className={`relative block rounded-md px-3 py-2 text-[14px] font-medium transition-colors ${
                    it.id === 'customize' ? 'text-gold' : 'text-white/85 hover:text-white'
                  }`}
                  aria-current={it.id === 'customize' ? 'page' : undefined}
                >
                  {it.label}
                  {it.id === 'customize' && <span className="absolute inset-x-3 -bottom-[13px] h-[3px] rounded-full bg-gold" />}
                </a>
              </li>
            ))}
          </ul>
          <div className="ms-auto flex items-center gap-2">
            <button
              type="button"
              onClick={switchLang}
              lang={lang === 'ar' ? 'en' : 'ar'}
              className="flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-[14px] font-medium text-white/90 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-gold"
            >
              <GlobeIcon />
              {t('langSwitch')}
            </button>
            <button
              type="button"
              onClick={() => setDialog('guide')}
              className="hidden min-h-10 items-center gap-2 rounded-lg bg-gold px-4 text-[14px] font-semibold text-[#1b1406] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:flex"
            >
              <PrinterIcon />
              {t('printGuide')}
            </button>
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              aria-expanded={menu}
              aria-label={t('menu')}
              className="grid size-11 place-items-center rounded-lg hover:bg-white/10 lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </nav>
        {menu && (
          <ul className="border-t border-white/10 px-4 pb-3 lg:hidden">
            {navItems.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => (it.action ? (setMenu(false), it.action()) : go(it.id))}
                  className={`flex min-h-12 w-full items-center text-start text-[16px] font-medium ${it.id === 'customize' ? 'text-gold' : 'text-white/90'}`}
                >
                  {it.label}
                </button>
              </li>
            ))}
            <li className="sm:hidden">
              <button type="button" onClick={() => (setMenu(false), setDialog('guide'))} className="flex min-h-12 w-full items-center gap-2 text-[16px] font-medium text-white/90">
                <PrinterIcon />
                {t('printGuide')}
              </button>
            </li>
          </ul>
        )}
        {/* slim preview for phones once the main one is out of view */}
        {ready && (
          <div className={`overflow-hidden bg-[var(--wall)] transition-[max-height] duration-300 lg:hidden ${previewVisible ? 'max-h-0' : 'max-h-20'}`} aria-hidden>
            <div className="mx-auto h-16 max-w-xl px-3 py-1.5">
              <WallPreview layout={layout} design={design} label={label} rtl={rtl} compact scaleText="" />
            </div>
          </div>
        )}
      </header>

      {/* ---------- Tool ---------- */}
      <main id="customize" className="mx-auto max-w-[1240px] scroll-mt-20 px-[max(16px,3vw)] pt-7 pb-10 min-[1300px]:px-0">
        <h1 className="text-[clamp(24px,3.2vw,34px)] font-bold leading-[1.2] tracking-[-0.015em]">{t('pageTitle')}</h1>
        <p className="mt-1.5 max-w-[70ch] text-[15px] text-muted">{t('tagline')}</p>

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Controls panel (first column = right side in Arabic) */}
          <section className="order-2 rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:order-1">
            <div className="grid gap-6">
              <PanelStep id="step-ayah" n={num(1)} title={t('step1')}>
                {surahs.length > 0 && <AyahPicker surahs={surahs} sel={sel} onChange={setSel} words={words} />}
              </PanelStep>
              <PanelStep n={num(2)} title={t('step2')}>
                <WallSize value={split} onChange={(s) => setSettings((x) => ({ ...x, split: s }))} />
              </PanelStep>
              <PanelStep n={num(3)} title={t('step3')}>
                <WordsSlider value={split.words} onChange={(w) => setSettings((x) => ({ ...x, split: { ...x.split, words: w } }))} />
              </PanelStep>
              <PanelStep n={num(4)} title={t('step4')}>
                <DesignControls value={design} onChange={(d) => setSettings((x) => ({ ...x, design: d }))} />
              </PanelStep>
              <div className="hidden lg:block">{downloadButton}</div>
            </div>
          </section>

          {/* Preview card */}
          <section className="order-1 overflow-hidden rounded-2xl border border-line bg-surface lg:sticky lg:top-24 lg:order-2" ref={previewRef}>
            <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
              <WallIcon />
              <h2 className="text-[15px] font-semibold leading-snug">
                {t('previewTitle', { pages: pagesText, width: num(widthM, 2) })}
              </h2>
            </div>
            <div className={`relative bg-[var(--wall)] ${shown.length ? '' : 'min-h-[200px]'}`}>
              {shown.length > 0 && (
                <WallPreview
                  layout={layout}
                  design={design}
                  wallMm={split.wallW * 1000}
                  label={label}
                  rtl={rtl}
                  tight={narrow}
                  scaleText={t('scale')}
                  caption={(i) => t('pageOf', { n: num(i + 1), total: num(n) })}
                />
              )}
              {status !== 'ready' && (
                <div className="absolute inset-0 grid place-items-center bg-[var(--wall)]/75 backdrop-blur-[1px]">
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
            <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-3 text-[13px]">
              <Stat icon={<PagesIcon />} k={t('statPages')} v={`${pagesText} A4`} />
              <Stat k={t('statWidth')} v={`${num(widthM, 2)} ${t('meter')}`} />
              <Stat k={t('statLetters')} v={`≈ ${num(letterCm, 1)} ${t('cm')}`} />
              <Stat k={t('statQuality')} v={t('vector')} />
              {tooWide ? (
                <span className="ms-auto rounded-full bg-[#b3261e]/10 px-3 py-1 font-semibold text-[#b3261e]">
                  {t('tooWide', { w: num(widthM, 2) })}
                </span>
              ) : (
                <span className="ms-auto rounded-full bg-emerald px-3 py-1 font-semibold text-white">{t('ready')}</span>
              )}
            </dl>
          </section>
        </div>
      </main>

      {/* ---------- Ideas gallery ---------- */}
      <section id="ideas" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto max-w-[1240px] px-[max(16px,3vw)] py-10 min-[1300px]:px-0">
          <h2 className="text-[28px] font-bold tracking-[-0.015em]">{t('ideasTitle')}</h2>
          <p className="mt-1 mb-5 text-[15px] text-muted">{t('ideasSub')}</p>
          <Collections
            sel={sel}
            surahs={surahs}
            onPick={(s) => {
              setSel(s);
              go('customize');
            }}
          />
        </div>
      </section>

      <footer className="bg-emerald-deep text-white/75">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-3 px-[max(16px,3vw)] py-6 text-[13px] min-[1300px]:px-0">
          <span className="flex items-center gap-2 text-[16px] font-bold text-white">
            <img src={BRAND} alt="" className="h-8 w-auto" />
            {t('brand')}
          </span>
          <span className="flex-1">{t('footer')}</span>
          <span className="basis-full">{t('respect')}</span>
        </div>
      </footer>

      {/* Fixed download bar for phones and tablets */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="shrink-0 text-[13px] leading-tight text-muted">
            <div className="text-[15px] font-semibold text-ink">{pagesText}</div>
            {num(widthM, 2)} {t('meter')}
          </div>
          <div className="flex-1">{downloadButton}</div>
        </div>
      </div>

      {dialog && <InfoDialog kind={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

function PanelStep({ id, n, title, children }: { id?: string; n: string; title: string; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24">
      <h3 className="mb-3 flex items-center gap-2.5 text-[16px] font-semibold">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald text-[13px] font-semibold text-white">{n}</span>
        {title}
      </h3>
      {children}
    </div>
  );
}

function Stat({ k, v, icon }: { k: string; v: string; icon?: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      {icon}
      <dt className="text-muted">{k}</dt>
      <dd className="font-semibold tabular-nums">{v}</dd>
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
      className="m-auto w-[min(92vw,460px)] rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/50"
    >
      <div className="p-6">
        <div className={`mb-4 grid size-12 place-items-center rounded-full ${kind === 'done' ? 'bg-emerald text-white' : 'bg-gold text-[#1b1406]'}`}>
          {kind === 'done' ? (
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : (
            <PrinterIcon />
          )}
        </div>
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

const icon = 'size-[18px] shrink-0';
function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}
function PrinterIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7z" />
    </svg>
  );
}
function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </svg>
  );
}
function WallIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-emerald-ink" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="M8 5v14M16 5v14" />
    </svg>
  );
}
function PagesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden>
      <path d="M7 3h8l4 4v14H7z" />
      <path d="M15 3v4h4M4 6v15h11" />
    </svg>
  );
}
