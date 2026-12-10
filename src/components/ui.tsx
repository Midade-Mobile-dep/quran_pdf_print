import type { ReactNode } from 'react';

export function Step({ n, title, children, aside }: { n: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <header className="mb-5 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald text-[15px] font-semibold text-white">{n}</span>
        <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.01em]">{title}</h2>
        {aside && <div className="ms-auto">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-[14px] font-medium text-muted">
      {children}
    </label>
  );
}

export function Segmented<T extends string | number>({
  value, options, onChange, name,
}: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1 rounded-xl bg-ground p-1 ring-1 ring-line">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`min-h-11 flex-1 rounded-lg px-2 text-[15px] sm:px-3 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-gold ${
              active ? 'bg-emerald text-white shadow-sm' : 'text-ink hover:bg-surface'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Slider with a number box and unit, both editable. */
export function RangeField({
  id, label, value, min, max, step = 1, unit, onChange, format,
}: {
  id: string; label: string; value: number; min: number; max: number; step?: number; unit?: string;
  onChange: (v: number) => void; format: (n: number) => string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[14px] font-medium text-muted">{label}</label>
        <span className="whitespace-nowrap text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-emerald-ink">
          {format(value)}
          {unit && <span className="ms-1 text-[15px] font-medium text-muted">{unit}</span>}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" aria-label="−" onClick={() => onChange(clamp(value - step))} className="stepper">−</button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value)))}
          className="range flex-1"
          style={{ ['--pct' as string]: `${pct}%` }}
        />
        <button type="button" aria-label="+" onClick={() => onChange(clamp(value + step))} className="stepper">+</button>
      </div>
    </div>
  );
}

/** Big − value + counter for small whole numbers; the value reads as a phrase («4 كلمات»). */
export function Stepper({
  id, label, value, min, max, onChange, text,
}: { id: string; label: string; value: number; min: number; max: number; onChange: (v: number) => void; text: (n: number) => string }) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div>
      <div id={id} className="mb-2 text-[14px] font-medium text-muted">{label}</div>
      <div role="group" aria-labelledby={id} className="flex items-center gap-2 rounded-xl bg-ground p-1 ring-1 ring-line">
        <button type="button" aria-label="−" disabled={value <= min} onClick={() => set(value - 1)} className="stepper-btn">−</button>
        <output aria-live="polite" className="flex-1 text-center text-[22px] font-semibold tabular-nums text-emerald-ink">{text(value)}</output>
        <button type="button" aria-label="+" disabled={value >= max} onClick={() => set(value + 1)} className="stepper-btn">+</button>
      </div>
    </div>
  );
}

export function Swatches({ colors, value, onChange, name }: { colors: string[]; value: string; onChange: (c: string) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2.5">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`size-11 rounded-full ring-offset-2 ring-offset-surface transition focus-visible:outline-2 focus-visible:outline-gold ${
            c === value ? 'ring-2 ring-gold' : 'ring-1 ring-line hover:scale-105'
          }`}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}
