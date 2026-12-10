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
  caption?: (index: number) => string; // label under each sheet
};

/** The finished panel on a wall, drawn to true scale. Sheets run right-to-left. */
export function WallPreview({ layout, design, wallMm, label, rtl, compact, tight, scaleText, caption }: Props) {
  const n = layout.sheets.length;
  const panelW = Math.max(layout.panelW, VIS_W);
  const side = compact ? panelW * 0.04 : tight ? Math.max(60, panelW * 0.05) : Math.max(160, panelW * 0.1);
  const W = Math.max(tight ? 0 : (wallMm ?? 0), panelW + side * 2);
  const top = compact ? 40 : tight ? Math.max(70, panelW * 0.06) : Math.max(100, VIS_H * 0.45);
  const bottom = compact ? 40 : tight ? Math.max(150, panelW * 0.14) : Math.max(190, VIS_H * 0.8);
  const floorH = compact ? 0 : bottom * 0.32;
  const H = VIS_H + top + bottom;
  const px = (W - panelW) / 2;
  const scaleLen = W > 3000 ? 1000 : 500;
  const capSize = Math.max(14, W / 70);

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
      {!compact && (
        <g>
          <rect y={H - floorH} width={W} height={floorH} style={{ fill: 'var(--floor)' }} />
          {Array.from({ length: Math.ceil(W / 180) }, (_, i) => (
            <line key={i} x1={i * 180 + ((i % 2) * 60)} y1={H - floorH} x2={i * 180 + ((i % 2) * 60)} y2={H} style={{ stroke: 'var(--floor-line)' }} strokeWidth={2} />
          ))}
          <rect y={H - floorH - 10} width={W} height={10} style={{ fill: 'var(--skirting)' }} />
        </g>
      )}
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
              {caption && !compact && (
                <text
                  x={MARGIN + VIS_W / 2}
                  y={MARGIN + VIS_H + capSize * 1.7}
                  textAnchor="middle"
                  fontSize={capSize}
                  style={{ fill: 'var(--wall-ink)' }}
                  fontWeight={500}
                >
                  {caption(s.index)}
                </text>
              )}
              {s.index > 0 && (
                <line x1={MARGIN + VIS_W} y1={MARGIN} x2={MARGIN + VIS_W} y2={MARGIN + VIS_H} stroke="#000" strokeOpacity={0.07} strokeWidth={0.8} />
              )}
            </g>
          );
        })}
      </g>
      {!compact && (
        <g transform={`translate(${side * 0.35} ${H - floorH - 22})`} style={{ fill: 'var(--wall-ink)', stroke: 'var(--wall-ink)' }}>
          <line x1={0} y1={0} x2={scaleLen} y2={0} strokeWidth={4} />
          <line x1={0} y1={-12} x2={0} y2={12} strokeWidth={4} />
          <line x1={scaleLen} y1={-12} x2={scaleLen} y2={12} strokeWidth={4} />
          <text x={scaleLen / 2} y={-16} textAnchor="middle" fontSize={capSize * 0.85} stroke="none" fontWeight={500}>
            {scaleText}
          </text>
        </g>
      )}
    </svg>
  );
}
