import { MARGIN, SHEET_H, VIS_H, VIS_W, type Layout } from '../lib/layout';
import type { Design } from '../lib/types';
import { SheetArt } from './SheetArt';

type Props = {
  layout: Layout;
  design: Design;
  wallMm?: number; // wall width when the user gave one
  label?: string;
  rtl: boolean;
  compact?: boolean;
  tight?: boolean; // small screens: less wall around the panel
  scaleText: string; // e.g. "50 cm"
};

/** The finished panel on a wall, drawn to true scale. Sheets run right-to-left. */
export function WallPreview({ layout, design, wallMm, label, rtl, compact, tight, scaleText }: Props) {
  const n = layout.sheets.length;
  const panelW = Math.max(layout.panelW, VIS_W);
  const side = compact ? panelW * 0.04 : tight ? Math.max(60, panelW * 0.05) : Math.max(160, panelW * 0.1);
  const W = Math.max(tight ? 0 : (wallMm ?? 0), panelW + side * 2);
  const top = compact ? 40 : tight ? Math.max(70, panelW * 0.06) : Math.max(100, VIS_H * 0.45);
  const bottom = compact ? 40 : tight ? Math.max(130, panelW * 0.12) : Math.max(170, VIS_H * 0.7);
  const H = VIS_H + top + bottom;
  const px = (W - panelW) / 2;
  const scaleLen = W > 3000 ? 1000 : 500;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={compact ? 'block h-full w-full' : 'block h-auto max-h-[400px] w-full'}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={label}
    >
      <defs>
        <pattern id="plaster" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" style={{ fill: 'var(--wall)' }} />
          <circle cx="12" cy="18" r="1.6" style={{ fill: 'var(--wall-fleck)' }} />
          <circle cx="44" cy="40" r="1.2" style={{ fill: 'var(--wall-fleck)' }} />
          <circle cx="30" cy="8" r="0.9" style={{ fill: 'var(--wall-fleck)' }} />
        </pattern>
        <clipPath id="vis">
          <rect x={MARGIN} y={MARGIN} width={VIS_W} height={VIS_H} />
        </clipPath>
      </defs>
      <rect width={W} height={H} fill="url(#plaster)" />
      {!compact && <rect y={H - 26} width={W} height={26} style={{ fill: 'var(--skirting)' }} />}
      {/* flat shadow under the panel */}
      <rect x={px + 6} y={top + 8} width={panelW} height={VIS_H} fill="#000" opacity={0.08} />
      <g className="panel-fade" key={`${n}-${layout.fontSize.toFixed(2)}`}>
        {layout.sheets.map((s) => {
          const x = px + (n - 1 - s.index) * VIS_W;
          return (
            <g key={s.index} transform={`translate(${x - MARGIN} ${top - MARGIN})`}>
              <g clipPath="url(#vis)">
                <rect x={MARGIN} y={MARGIN} width={VIS_W} height={SHEET_H - 2 * MARGIN} fill="#fff" />
                <SheetArt sheet={s} count={n} design={design} label={label} rtl={rtl} />
              </g>
              {s.index > 0 && (
                <line x1={MARGIN + VIS_W} y1={MARGIN} x2={MARGIN + VIS_W} y2={MARGIN + VIS_H} stroke="#000" strokeOpacity={0.07} strokeWidth={0.8} />
              )}
            </g>
          );
        })}
      </g>
      {!compact && (
        <g transform={`translate(${side * 0.35} ${H - 70})`} style={{ fill: 'var(--wall-ink)', stroke: 'var(--wall-ink)' }}>
          <line x1={0} y1={0} x2={scaleLen} y2={0} strokeWidth={4} />
          <line x1={0} y1={-12} x2={0} y2={12} strokeWidth={4} />
          <line x1={scaleLen} y1={-12} x2={scaleLen} y2={12} strokeWidth={4} />
          <text x={scaleLen / 2} y={-22} textAnchor="middle" fontSize={W / 55} stroke="none" fontWeight={500}>
            {scaleText}
          </text>
        </g>
      )}
    </svg>
  );
}

/** One sheet as printed: paper, trim marks, number. */
export function SheetThumb({ layout, index, design, label, rtl, caption }: {
  layout: Layout; index: number; design: Design; label?: string; rtl: boolean; caption: string;
}) {
  const s = layout.sheets[index];
  const n = layout.sheets.length;
  return (
    <figure className="min-w-0">
      <svg viewBox="0 0 297 210" className="block w-full rounded-[3px] bg-white shadow-[0_1px_0_rgba(0,0,0,.08),0_0_0_1px_rgba(0,0,0,.08)]">
        <rect x={MARGIN} y={MARGIN} width={VIS_W} height={VIS_H} fill="none" stroke="#bbb" strokeWidth={0.6} strokeDasharray="3 3" />
        <SheetArt sheet={s} count={n} design={design} label={label} rtl={rtl} />
      </svg>
      <figcaption className="mt-1.5 text-center text-[13px] text-muted tabular-nums">{caption}</figcaption>
    </figure>
  );
}
