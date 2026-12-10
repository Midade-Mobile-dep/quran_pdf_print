import { useTranslation } from 'react-i18next';
import { numberFmt } from '../i18n';
import { FRAME_COLORS, FRAME_STYLES, framePrims, INK_COLORS, PAPER } from '../lib/frames';
import { MARGIN, PORTRAIT_GAIN, type Layout, type Paper } from '../lib/layout';
import type { Design, FrameStyle, Orientation, SplitMode } from '../lib/types';
import { Label, RangeField, Segmented, Stepper, Swatches } from './ui';

export type SplitSettings = {
  kind: SplitMode['kind'];
  perSheet: number;
  wallCm: number;
  sheets: number;
  lines: 'auto' | number;
  orientation: Orientation;
};

export function toMode(s: SplitSettings): SplitMode {
  if (s.kind === 'words') return { kind: 'words', perSheet: s.perSheet };
  if (s.kind === 'wall') return { kind: 'wall', widthCm: s.wallCm };
  return { kind: 'sheets', count: s.sheets };
}

/** A tiny sheet with n text lines (0 = automatic). */
function LinesIcon({ n }: { n: number }) {
  const rows = n === 1 ? [11] : n === 2 ? [8.5, 13.5] : [7, 11, 15];
  return (
    <svg viewBox="0 0 28 22" className="h-[22px] w-7" aria-hidden>
      <rect x={1} y={1} width={26} height={20} rx={2} fill="none" stroke="currentColor" strokeWidth={1.6} />
      {n === 0 ? (
        // a sparkle: the best line count is picked for you
        <path d="M14 4.5c.5 3.6 2.4 5.5 6 6-3.6.5-5.5 2.4-6 6-.5-3.6-2.4-5.5-6-6 3.6-.5 5.5-2.4 6-6Z" fill="currentColor" />
      ) : (
        rows.map((y) => <line key={y} x1={6} x2={22} y1={y} y2={y} stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />)
      )}
    </svg>
  );
}

/** One line under the controls that says what they produce: «٦ أوراق — في كل ورقة ٤ كلمات في سطرين». */
function SplitSummary({ layout }: { layout: Layout }) {
  const { t, i18n } = useTranslation();
  const num = (n: number) => numberFmt(i18n.language, n);
  const plural = (key: string, n: number) => t(key, { count: n }).replace(String(n), num(n));
  const counts = layout.sheets.map((s) => s.glyphs.filter((g) => !g.word.end).length);
  if (!counts.length) return null;
  const lo = Math.min(...counts);
  const hi = Math.max(...counts);
  const words = lo === hi ? plural('wordsN', hi) : plural('wordsN', hi).replace(num(hi), t('wordsRange', { a: num(lo), b: num(hi) }));
  return (
    <p aria-live="polite" className="rounded-xl bg-emerald/[0.07] px-4 py-3 text-[15px] font-medium leading-relaxed text-emerald-ink">
      {t('summary', { sheets: plural('sheetsN', layout.sheets.length), words, lines: plural('onLinesN', layout.lines) })}
    </p>
  );
}

export function SplitControls({ value, onChange, layout }: { value: SplitSettings; onChange: (v: SplitSettings) => void; layout?: Layout }) {
  const { t, i18n } = useTranslation();
  const num = (n: number) => numberFmt(i18n.language, n);
  const plural = (key: string, n: number) => t(key, { count: n }).replace(String(n), num(n));
  const set = (p: Partial<SplitSettings>) => onChange({ ...value, ...p });
  return (
    <div className="grid gap-6">
      <Segmented
        name={t('step2')}
        value={value.kind}
        onChange={(kind) => set({ kind })}
        options={[
          { value: 'wall', label: t('modeWall') },
          { value: 'words', label: t('modeWords') },
          { value: 'sheets', label: t('modeSheets') },
        ]}
      />
      {value.kind === 'words' && (
        <Stepper id="perSheet" label={t('perSheet')} value={value.perSheet} min={1} max={12} onChange={(perSheet) => set({ perSheet })} text={(n) => plural('wordsN', n)} />
      )}
      {value.kind === 'wall' && (
        <RangeField id="wallCm" label={t('wallWidth')} value={value.wallCm} min={30} max={800} step={10} unit={t('cm')} onChange={(wallCm) => set({ wallCm })} format={num} />
      )}
      {value.kind === 'sheets' && (
        <Stepper id="sheets" label={t('sheetCount')} value={value.sheets} min={1} max={24} onChange={(sheets) => set({ sheets })} text={(n) => plural('sheetsN', n)} />
      )}
      <div>
        <Label>{t('lines')}</Label>
        <Segmented
          name={t('lines')}
          value={value.lines}
          onChange={(lines) => set({ lines })}
          options={(['auto', 1, 2, 3] as const).map((n) => ({
            value: n,
            label: (
              <span className="flex flex-col items-center gap-1 whitespace-nowrap py-1.5 text-[12.5px] leading-tight sm:text-[13px]">
                <LinesIcon n={n === 'auto' ? 0 : n} />
                {t(`lineOpts.${n}`)}
              </span>
            ),
          }))}
        />
      </div>
      {layout && <SplitSummary layout={layout} />}
    </div>
  );
}

function SheetIcon({ o }: { o: Orientation }) {
  const [w, h] = o === 'portrait' ? [12, 16] : [16, 12];
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
      <rect x={(20 - w) / 2} y={(20 - h) / 2} width={w} height={h} rx={1.5} fill="none" stroke="currentColor" strokeWidth={1.8} />
    </svg>
  );
}

/**
 * Landscape / portrait switch that sits on the wall preview. When the other orientation
 * gives clearly larger letters, a gold pill offers it (nothing changes on its own).
 */
export function OrientationToggle({ value, onChange, layout, compact = false }: {
  value: Orientation; onChange: (o: Orientation) => void; layout?: Layout;
  /** icons only and no suggestion, for the slim sticky bar */
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const alt = layout?.sheets.length ? layout.alt : undefined;
  const offer = !compact && alt && alt.gain >= PORTRAIT_GAIN ? alt : undefined;
  const pct = (g: number) => numberFmt(i18n.language, Math.round((g - 1) * 100));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label={t('orientation')} className="inline-flex rounded-full bg-white/90 p-1 shadow-sm ring-1 ring-black/10 backdrop-blur-sm">
        {(['landscape', 'portrait'] as const).map((o) => {
          const active = o === value;
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={active}
              title={t(o === 'portrait' ? 'portraitLong' : 'landscapeLong')}
              aria-label={compact ? t(o) : undefined}
              onClick={() => onChange(o)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full text-[14px] ${compact ? 'w-10 justify-center' : 'px-3'} font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-gold ${
                active ? 'bg-emerald text-white' : 'text-[#2b2b2b] hover:bg-black/5'
              }`}
            >
              <SheetIcon o={o} />
              {!compact && t(o)}
            </button>
          );
        })}
      </div>
      {offer && (
        <button
          type="button"
          onClick={() => onChange(offer.orientation)}
          className="panel-fade min-h-9 rounded-full bg-gold px-3.5 text-[13px] font-semibold text-[#1b1406] shadow-sm transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald"
        >
          {t(offer.orientation === 'portrait' ? 'offerPortrait' : 'offerLandscape', { p: pct(offer.gain) })}
        </button>
      )}
    </div>
  );
}

export function DesignControls({ value, onChange, paper }: { value: Design; onChange: (d: Design) => void; paper: Paper }) {
  const { t } = useTranslation();
  const set = (p: Partial<Design>) => onChange({ ...value, ...p });
  return (
    <div className="grid gap-6">
      <div>
        <Label>{t('frame')}</Label>
        <div role="radiogroup" aria-label={t('frame')} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,124px),1fr))] gap-2">
          {FRAME_STYLES.map((f) => (
            <FrameOption key={f} paper={paper} style={f} color={value.frameColor} active={value.frame === f} onClick={() => set({ frame: f })} label={t(`frames.${f}`)} />
          ))}
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <Label>{t('frameColor')}</Label>
          <Swatches name={t('frameColor')} colors={FRAME_COLORS} value={value.frameColor} onChange={(frameColor) => set({ frameColor })} />
        </div>
        <div>
          <Label>{t('inkColor')}</Label>
          <Swatches name={t('inkColor')} colors={INK_COLORS} value={value.inkColor} onChange={(inkColor) => set({ inkColor })} />
        </div>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
        <input type="checkbox" id="showRef" className="size-5 accent-emerald" checked={value.showRef} onChange={(e) => set({ showRef: e.target.checked })} />
        {t('showRef')}
      </label>
    </div>
  );
}

function FrameOption({ style, color, active, onClick, label, paper }: { style: FrameStyle; color: string; active: boolean; onClick: () => void; label: string; paper: Paper }) {
  const prims = framePrims(style, color, 0, 1, paper);
  const cx = MARGIN + paper.visW / 2, cy = MARGIN + paper.visH / 2;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`rounded-xl p-2 text-[14px] font-medium transition focus-visible:outline-2 focus-visible:outline-gold ${
        active ? 'bg-emerald/10 ring-2 ring-emerald' : 'bg-ground ring-1 ring-line hover:ring-emerald/50'
      }`}
    >
      <svg viewBox={`${MARGIN} ${MARGIN} ${paper.visW} ${paper.visH}`} className="block w-full rounded-md bg-white">
        {prims.map((p, i) => (
          <path key={i} d={p.d} fill={p.fill ? (p.fill === PAPER ? '#fff' : p.fill) : 'none'} stroke={p.stroke} strokeWidth={p.sw} />
        ))}
        <rect x={cx - 38.5} y={cy - 9} width={77} height={8} rx={4} fill="#d9d9d9" />
        <rect x={cx - 23.5} y={cy + 7} width={47} height={8} rx={4} fill="#e6e6e6" />
      </svg>
      <span className="mt-1.5 block">{label}</span>
    </button>
  );
}
