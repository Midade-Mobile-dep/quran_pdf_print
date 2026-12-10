import { useRef } from 'react';
import { MARGIN, type Layout } from '../lib/layout';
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
  /** dimension labels drawn on the panel, e.g. { w: "112 cm", h: "19 cm" } */
  dims?: { w: string; h: string };
};

/** The finished panel on a wall, drawn to true scale. Sheets run right-to-left. */
export function WallPreview({ layout, design, wallMm, label, rtl, compact, tight, dims }: Props) {
  const n = layout.sheets.length;
  const { paper } = layout;
  const VIS_W = paper.visW, VIS_H = paper.visH;
  // Play the turn animation for a moment after the orientation changes (not on first render).
  const turn = useRef<{ o: string; until: number }>({ o: paper.orientation, until: 0 });
  if (turn.current.o !== paper.orientation) turn.current = { o: paper.orientation, until: performance.now() + 450 };
  const turning = performance.now() < turn.current.until;
  const panelW = Math.max(layout.panelW, VIS_W);
  const side = compact ? panelW * 0.04 : tight ? Math.max(90, panelW * 0.08) : Math.max(160, panelW * 0.1);
  const W = Math.max(tight ? 0 : (wallMm ?? 0), panelW + side * 2);
  // wall below the panel; sized from the landscape height so a tall portrait panel isn't pushed down
  const floor = Math.min(VIS_H, 194);
  const fs = Math.max(18, W / (tight ? 25 : 48), tight ? 0 : (VIS_H + floor) / 22); // dimension label size, in wall millimetres
  // On wide screens the orientation switch floats over the top-left of the wall (~70px tall);
  // the preview is about W/1200 mm per px there, so keep the width line clear of it.
  const top = compact ? 40 : Math.max(tight ? 90 : 110, fs * 2.8, tight ? 0 : W * 0.06 + fs * 1.6);
  const bottom = compact ? 40 : Math.max(tight ? 60 : 90, floor * (tight ? 0.3 : 0.45), tight ? 0 : W * 0.035);
  const H = VIS_H + top + bottom;
  const px = (W - panelW) / 2;
  const sw = Math.max(1.4, W / 900); // dimension line width
  const gap = fs * 0.9; // distance between the panel and its dimension line
  const tick = fs * 0.35;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={compact ? 'block h-full w-full' : 'block h-auto max-h-[400px] w-full'}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={dims ? `${label ?? ''} ${dims.w} × ${dims.h}` : label}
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
      {/* flat shadow under the panel */}
      <rect x={px + 6} y={top + 8} width={panelW} height={VIS_H} fill="#000" opacity={0.08} />
      <g className="panel-fade" key={`${n}-${layout.fontSize.toFixed(2)}`}>
        {layout.sheets.map((s) => {
          const x = px + (n - 1 - s.index) * VIS_W;
          return (
            <g key={s.index} transform={`translate(${x - MARGIN} ${top - MARGIN})`}>
              <g className={turning ? 'sheet-turn' : undefined}>
              <g clipPath="url(#vis)">
                <rect x={MARGIN} y={MARGIN} width={VIS_W} height={VIS_H} fill="#fff" />
                <SheetArt sheet={s} count={n} paper={paper} design={design} label={label} rtl={rtl} />
              </g>
              {s.index > 0 && (
                <line x1={MARGIN + VIS_W} y1={MARGIN} x2={MARGIN + VIS_W} y2={MARGIN + VIS_H} stroke="#000" strokeOpacity={0.07} strokeWidth={0.8} />
              )}
              </g>
            </g>
          );
        })}
      </g>
      {!compact && dims && (
        <g style={{ stroke: 'var(--wall-ink)', fill: 'var(--wall-ink)' }} strokeWidth={sw} strokeLinecap="round">
          {/* width: above the panel */}
          <DimLine x1={px} y1={top - gap} x2={px + panelW} y2={top - gap} tick={tick} />
          <line x1={px} y1={top - gap - tick} x2={px} y2={top - 3} strokeOpacity={0.35} />
          <line x1={px + panelW} y1={top - gap - tick} x2={px + panelW} y2={top - 3} strokeOpacity={0.35} />
          <DimLabel x={px + panelW / 2} y={top - gap} fs={fs} text={dims.w} />
          {/* height: beside the panel, on the side where the text starts */}
          {(() => {
            const x = rtl ? px + panelW + gap : px - gap;
            const edge = rtl ? px + panelW + 3 : px - 3;
            return (
              <>
                <DimLine x1={x} y1={top} x2={x} y2={top + VIS_H} tick={tick} />
                <line x1={edge} y1={top} x2={x + (rtl ? tick : -tick)} y2={top} strokeOpacity={0.35} />
                <line x1={edge} y1={top + VIS_H} x2={x + (rtl ? tick : -tick)} y2={top + VIS_H} strokeOpacity={0.35} />
                <DimLabel x={x} y={top + VIS_H / 2} fs={fs * 0.9} text={dims.h} vertical />
              </>
            );
          })()}
        </g>
      )}
    </svg>
  );
}

/** A dimension line with end ticks. */
function DimLine({ x1, y1, x2, y2, tick }: { x1: number; y1: number; x2: number; y2: number; tick: number }) {
  const horizontal = y1 === y2;
  return (
    <>
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      {horizontal ? (
        <>
          <line x1={x1} y1={y1 - tick} x2={x1} y2={y1 + tick} />
          <line x1={x2} y1={y2 - tick} x2={x2} y2={y2 + tick} />
        </>
      ) : (
        <>
          <line x1={x1 - tick} y1={y1} x2={x1 + tick} y2={y1} />
          <line x1={x2 - tick} y1={y2} x2={x2 + tick} y2={y2} />
        </>
      )}
    </>
  );
}

/** Label sitting on a dimension line, on a patch of wall colour so the line breaks around it. */
function DimLabel({ x, y, fs, text, vertical }: { x: number; y: number; fs: number; text: string; vertical?: boolean }) {
  const w = text.length * fs * 0.56 + fs * 0.8;
  const h = fs * 1.35;
  return (
    <g transform={`translate(${x} ${y})${vertical ? ' rotate(-90)' : ''}`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} style={{ fill: 'var(--wall)', stroke: 'none' }} />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={fs}
        fontWeight={600}
        style={{ stroke: 'none', fill: 'var(--wall-ink)' }}
        className="tabular-nums"
      >
        {text}
      </text>
    </g>
  );
}

/** One sheet as printed: paper, trim marks, number. */
export function SheetThumb({ layout, index, design, label, rtl, caption }: {
  layout: Layout; index: number; design: Design; label?: string; rtl: boolean; caption: string;
}) {
  const s = layout.sheets[index];
  const n = layout.sheets.length;
  const { paper } = layout;
  return (
    <figure className="min-w-0">
      <svg viewBox={`0 0 ${paper.w} ${paper.h}`} className="block w-full rounded-[3px] bg-white shadow-[0_1px_0_rgba(0,0,0,.08),0_0_0_1px_rgba(0,0,0,.08)]">
        <rect x={MARGIN} y={MARGIN} width={paper.visW} height={paper.visH} fill="none" stroke="#bbb" strokeWidth={0.6} strokeDasharray="3 3" />
        <SheetArt sheet={s} count={n} paper={paper} design={design} label={label} rtl={rtl} />
      </svg>
      <figcaption className="mt-1.5 text-center text-[13px] text-muted tabular-nums">{caption}</figcaption>
    </figure>
  );
}
