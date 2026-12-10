import { useTranslation } from 'react-i18next';
import { numberFmt } from '../i18n';
import { FRAME_COLORS, FRAME_STYLES, framePrims, INK_COLORS, PAPER } from '../lib/frames';
import { MARGIN, VIS_H, VIS_W } from '../lib/layout';
import type { Design, FrameStyle, SplitMode } from '../lib/types';
import { Label, RangeField, Segmented, Swatches } from './ui';

export type SplitSettings = {
  kind: SplitMode['kind'];
  perSheet: number;
  wallCm: number;
  sheets: number;
  lines: 'auto' | number;
};

export function toMode(s: SplitSettings): SplitMode {
  if (s.kind === 'words') return { kind: 'words', perSheet: s.perSheet };
  if (s.kind === 'wall') return { kind: 'wall', widthCm: s.wallCm };
  return { kind: 'sheets', count: s.sheets };
}

export function SplitControls({ value, onChange }: { value: SplitSettings; onChange: (v: SplitSettings) => void }) {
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

export function DesignControls({ value, onChange }: { value: Design; onChange: (d: Design) => void }) {
  const { t } = useTranslation();
  const set = (p: Partial<Design>) => onChange({ ...value, ...p });
  return (
    <div className="grid gap-6">
      <div>
        <Label>{t('frame')}</Label>
        <div role="radiogroup" aria-label={t('frame')} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,124px),1fr))] gap-2">
          {FRAME_STYLES.map((f) => (
            <FrameOption key={f} style={f} color={value.frameColor} active={value.frame === f} onClick={() => set({ frame: f })} label={t(`frames.${f}`)} />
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

function FrameOption({ style, color, active, onClick, label }: { style: FrameStyle; color: string; active: boolean; onClick: () => void; label: string }) {
  const prims = framePrims(style, color, 0, 1);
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
      <svg viewBox={`${MARGIN} ${MARGIN} ${VIS_W} ${VIS_H}`} className="block w-full rounded-md bg-white">
        {prims.map((p, i) => (
          <path key={i} d={p.d} fill={p.fill ? (p.fill === PAPER ? '#fff' : p.fill) : 'none'} stroke={p.stroke} strokeWidth={p.sw} />
        ))}
        <rect x={110} y={92} width={77} height={8} rx={4} fill="#d9d9d9" />
        <rect x={125} y={108} width={47} height={8} rx={4} fill="#e6e6e6" />
      </svg>
      <span className="mt-1.5 block">{label}</span>
    </button>
  );
}
