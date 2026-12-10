import { useTranslation } from 'react-i18next';
import { numberFmt } from '../i18n';
import { FRAME_COLORS, FRAME_STYLES, INK_COLORS } from '../lib/frames';
import type { Design, SplitMode } from '../lib/types';
import { Label } from './ui';

export type WordsPerPage = 1 | 2 | 3 | 'auto';
export type SplitSettings = { words: WordsPerPage; wallW: number; wallH: number }; // wall in metres

export function toMode(s: SplitSettings): SplitMode {
  return s.words === 'auto' ? { kind: 'wall', widthCm: s.wallW * 100 } : { kind: 'words', perSheet: s.words };
}

/** Step 2: wall width and height in metres. */
export function WallSize({ value, onChange }: { value: SplitSettings; onChange: (v: SplitSettings) => void }) {
  const { t } = useTranslation();
  const field = (id: string, key: 'wallW' | 'wallH', label: string, max: number) => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0.3}
          max={max}
          step={0.1}
          value={value[key]}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v) && v > 0) onChange({ ...value, [key]: Math.min(max, v) });
          }}
          className="field pe-10 tabular-nums"
        />
        <span className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-[14px] text-muted">{t('m')}</span>
      </div>
    </div>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      {field('wallW', 'wallW', t('width'), 12)}
      {field('wallH', 'wallH', t('height'), 6)}
    </div>
  );
}

const STOPS: WordsPerPage[] = [1, 2, 3, 'auto'];

/** Step 3: a 4-stop slider, like a stepped track with labels under each stop. */
export function WordsSlider({ value, onChange }: { value: WordsPerPage; onChange: (v: WordsPerPage) => void }) {
  const { t } = useTranslation();
  const i = STOPS.indexOf(value);
  const pct = (i / (STOPS.length - 1)) * 100;
  return (
    <div>
      <input
        type="range"
        min={0}
        max={STOPS.length - 1}
        step={1}
        value={i}
        aria-label={t('step3')}
        aria-valuetext={t(`split.${value}`)}
        onChange={(e) => onChange(STOPS[Number(e.target.value)])}
        className="range w-full"
        style={{ ['--pct' as string]: `${pct}%` }}
      />
      <div className="mt-1 grid grid-cols-4 gap-1 text-center">
        {STOPS.map((s) => (
          <button
            key={String(s)}
            type="button"
            onClick={() => onChange(s)}
            className={`min-h-11 rounded-lg px-1 text-[13px] leading-tight transition-colors ${
              s === value ? 'font-semibold text-emerald-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {t(`split.${s}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Step 4: orientation, ornament style, colours. */
export function DesignControls({ value, onChange }: { value: Design; onChange: (d: Design) => void }) {
  const { t } = useTranslation();
  const set = (p: Partial<Design>) => onChange({ ...value, ...p });
  return (
    <div className="grid gap-4">
      <div>
        <Label htmlFor="orientation">{t('orientation')}</Label>
        <select id="orientation" className="field" defaultValue="landscape">
          <option value="landscape">{t('landscape')}</option>
        </select>
      </div>
      <div>
        <Label>{t('frameStyle')}</Label>
        <div role="radiogroup" aria-label={t('frameStyle')} className="flex flex-wrap gap-2">
          {FRAME_STYLES.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={value.frame === f}
              onClick={() => set({ frame: f })}
              className={`min-h-11 rounded-lg px-3 text-[13px] font-medium transition focus-visible:outline-2 focus-visible:outline-gold ${
                value.frame === f ? 'bg-emerald/10 text-emerald-ink ring-2 ring-emerald' : 'bg-ground ring-1 ring-line hover:ring-emerald/50'
              }`}
            >
              {t(`frames.${f}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <ColorRow label={t('frameColor')} colors={FRAME_COLORS} value={value.frameColor} onChange={(frameColor) => set({ frameColor })} />
        <ColorRow label={t('inkColor')} colors={INK_COLORS} value={value.inkColor} onChange={(inkColor) => set({ inkColor })} />
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[14px]">
        <input type="checkbox" id="showRef" className="size-5 accent-emerald" checked={value.showRef} onChange={(e) => set({ showRef: e.target.checked })} />
        {t('showRef')}
      </label>
    </div>
  );
}

function ColorRow({ label, colors, value, onChange }: { label: string; colors: string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === value}
            aria-label={c}
            onClick={() => onChange(c)}
            className={`size-9 rounded-full ring-offset-2 ring-offset-surface transition focus-visible:outline-2 focus-visible:outline-gold ${
              c === value ? 'ring-2 ring-gold' : 'ring-1 ring-line'
            }`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

export const fmtMeters = (lang: string, mm: number) => numberFmt(lang, mm / 1000, 2);
