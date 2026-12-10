import { memo } from 'react';
import { framePrims, PAPER } from '../lib/frames';
import type { Paper, SheetLayout } from '../lib/layout';
import { glyphInfo } from '../lib/quran';
import type { Design } from '../lib/types';

type Props = { sheet: SheetLayout; count: number; paper: Paper; design: Design; label?: string; rtl?: boolean };

/** Everything printed on one sheet, in sheet coordinates (mm). Mirrors lib/pdf.ts. */
export const SheetArt = memo(function SheetArt({ sheet, count, paper, design, label, rtl }: Props) {
  const prims = framePrims(design.frame, design.frameColor, sheet.index, count, paper);
  const showLabel = label && sheet.index === count - 1;
  return (
    <g>
      {prims.map((p, i) => (
        <path
          key={i}
          d={p.d}
          fill={p.fill ? (p.fill === PAPER ? '#fff' : p.fill) : 'none'}
          stroke={p.stroke}
          strokeWidth={p.sw}
        />
      ))}
      {sheet.glyphs.map((g, i) => {
        const info = glyphInfo(g.word);
        return (
          <path
            key={i}
            d={info.d}
            fill={design.inkColor}
            transform={`translate(${g.x.toFixed(2)} ${g.baseline.toFixed(2)}) scale(${(g.size / info.upm).toFixed(5)})`}
          />
        );
      })}
      {showLabel && (
        <text
          x={sheet.box.x}
          y={sheet.box.y + sheet.box.h + 3 + 2.7}
          fontSize={3.6}
          fill={design.inkColor}
          dominantBaseline="middle"
          fontFamily={rtl ? 'IBM Plex Sans Arabic' : 'IBM Plex Sans'}
          fontWeight={500}
          direction={rtl ? 'rtl' : 'ltr'}
          textAnchor={rtl ? 'end' : 'start'}
        >
          {label}
        </text>
      )}
    </g>
  );
});
