import { useTranslation } from 'react-i18next';
import { numberFmt } from '../i18n';
import { FRAME_COLORS, FRAME_STYLES, framePrims, INK_COLORS, PAPER } from '../lib/frames';
import { MARGIN, PORTRAIT_GAIN, type Layout, type Paper } from '../lib/layout';
import type { Design, FrameStyle, Orientation, SplitMode } from '../lib/types';
import { Label, RangeField, Segmented, Swatches } from './ui';

export type SplitSettings = {
  kind: SplitMode['kind'];
  perSheet: number;
  wallCm: number;
  sheets: number;
  lines: 'auto' | number;
  orientation: 'auto' | Orientation;
};

export function toMode(s: SplitSettings): SplitMode {
  if (s.kind === 'words') return { kind: 'words', perSheet: s.perSheet };
  if (s.kind === 'wall') return { kind: 'wall', widthCm: s.wallCm };
  return { kind: 'sheets', count: s.sheets };
}

export function SplitControls({ value, onChange, layout }: { value: SplitSettings; onChange: (v: SplitSettings) => void; layout?: Layout }) {
  const { t, i18n } = useTranslation();
  const num = (n: number) => numberFmt(i18n.language, n);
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
        <RangeField id="perSheet" label={t('perSheet')} value={value.perSheet} min={1} max={12} onChange={(perSheet) => set({ perSheet })} format={num} />
      )}
      {value.kind === 'wall' && (
        <RangeField id="wallCm" label={t('wallWidth')} value={value.wallCm} min={30} max={800} step={10} unit={t('cm')} onChange={(wallCm) => set({ wallCm })} format={num} />
      )}
      {value.kind === 'sheets' && (
        <RangeField id="sheets" label={t('sheetCount')} value={value.sheets} min={1} max={24} onChange={(sheets) => set({ sheets })} format={num} />
      )}
      <div>
        <Label>{t('orientation')}</Label>
        <Segmented
          name={t('orientation')}
          value={value.orientation}
          onChange={(orientation) => set({ orientation })}
          options={[
            { value: 'auto', label: t('auto') },
            { value: 'landscape', label: <OrientLabel o="landscape" text={t('landscape')} /> },
            { value: 'portrait', label: <OrientLabel o="portrait" text={t('portrait')} /> },
          ]}
        />
        <OrientHint value={value.orientation} layout={layout} onPick={(orientation) => set({ orientation })} />
      </div>
      <div>
        <Label>{t('lines')}</Label>
        <Segmented
          name={t('lines')}
          value={value.lines}
          onChange={(lines) => set({ lines })}
          options={[
            { value: 'auto', label: t('auto') },
            { value: 1, label: num(1) },
            { value: 2, label: num(2) },
            { value: 3, label: num(3) },
          ]}
        />
      </div>
    </div>
  );
}

/** Tiny sheet outline next to the orientation name. */
function OrientLabel({ o, text }: { o: Orientation; text: string }) {
  const [w, h] = o === 'portrait' ? [11, 15] : [15, 11];
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
        <rect x={(16 - w) / 2} y={(16 - h) / 2} width={w} height={h} rx={1.5} fill="none" stroke="currentColor" strokeWidth={1.6} />
      </svg>
      {text}
    </span>
  );
}

/** Explains what auto chose, or suggests the other orientation when it gives clearly larger letters. */
function OrientHint({ value, layout, onPick }: { value: SplitSettings['orientation']; layout?: Layout; onPick: (o: Orientation) => void }) {
  const { t, i18n } = useTranslation();
  if (!layout?.alt || !layout.sheets.length) return null;
  const pct = (g: number) => numberFmt(i18n.language, Math.round((g - 1) * 100));
  const picked = layout.paper.orientation;
  const { orientation: other, gain } = layout.alt;
  if (value === 'auto') {
    const text = picked === 'portrait' ? t('pickedPortrait', { p: pct(1 / gain) }) : t('pickedLandscape');
    return <p className="mt-2 text-[13px] text-muted" aria-live="polite">{text}</p>;
  }
  if (gain < PORTRAIT_GAIN) return null;
  return (
    <button
      type="button"
      onClick={() => onPick(other)}
      className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-gold/15 px-3 text-[13px] font-medium text-ink transition-colors hover:bg-gold/25 focus-visible:outline-2 focus-visible:outline-gold"
    >
      {t(other === 'portrait' ? 'tryPortrait' : 'tryLandscape', { p: pct(gain) })}
    </button>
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
