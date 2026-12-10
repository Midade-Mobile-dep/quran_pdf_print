import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { MARGIN, type Layout } from './layout';
import { framePrims, PAPER } from './frames';
import { glyphInfo } from './quran';
import type { Design } from './types';

const MM = 72 / 25.4; // points per millimetre

function color(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export type RefLabel = { png: Uint8Array; w: number; h: number }; // w,h in mm

/** Reference text (e.g. surah name and ayah) rendered with the UI font so Arabic shapes correctly. */
export async function renderLabel(text: string, rtl: boolean, hex: string): Promise<RefLabel> {
  const fontFamily = rtl ? 'IBM Plex Sans Arabic' : 'IBM Plex Sans';
  await document.fonts.load(`500 40px "${fontFamily}"`).catch(() => undefined);
  const px = 64; // px per text height at ~300dpi for a 5mm label
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  ctx.font = `500 ${px}px "${fontFamily}", sans-serif`;
  const width = Math.ceil(ctx.measureText(text).width) + 8;
  c.width = width;
  c.height = Math.ceil(px * 1.5);
  ctx.font = `500 ${px}px "${fontFamily}", sans-serif`;
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hex;
  ctx.fillText(text, rtl ? width - 4 : 4, c.height / 2);
  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
  const h = 5.4;
  return { png: new Uint8Array(await blob.arrayBuffer()), w: (h * c.width) / c.height, h };
}

export async function buildPdf(layout: Layout, design: Design, title: string, label?: RefLabel): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator('Quran wall prints');
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const labelImg = label ? await doc.embedPng(label.png) : null;
  const count = layout.sheets.length;
  const markGray = rgb(0.72, 0.72, 0.72);
  const { w: SHEET_W, h: SHEET_H } = layout.paper;
  const H = SHEET_H * MM;

  for (const sheet of layout.sheets) {
    const page = doc.addPage([SHEET_W * MM, H]);
    const svg = (d: string, opts: { fill?: string; stroke?: string; sw?: number }) =>
      page.drawSvgPath(d, {
        x: 0,
        y: H,
        scale: MM,
        color: opts.fill ? color(opts.fill) : undefined,
        borderColor: opts.stroke ? color(opts.stroke) : undefined,
        borderWidth: opts.stroke ? opts.sw : undefined,
      });

    for (const p of framePrims(design.frame, design.frameColor, sheet.index, count, layout.paper)) {
      if (p.fill === PAPER) svg(p.d, { fill: '#ffffff' });
      else svg(p.d, p);
    }

    const ink = color(design.inkColor);
    for (const g of sheet.glyphs) {
      const info = glyphInfo(g.word);
      page.drawSvgPath(info.d, {
        x: g.x * MM,
        y: H - g.baseline * MM,
        scale: (g.size / info.upm) * MM,
        color: ink,
      });
    }

    if (labelImg && label && sheet.index === count - 1) {
      // bottom-left of the leftmost sheet, inside the reserved footer
      const x = sheet.box.x;
      const y = sheet.box.y + sheet.box.h + 3;
      page.drawImage(labelImg, { x: x * MM, y: H - (y + label.h) * MM, width: label.w * MM, height: label.h * MM });
    }

    // trim marks in the margin at the corners of the visible panel
    const tick = (x1: number, y1: number, x2: number, y2: number) =>
      page.drawLine({ start: { x: x1 * MM, y: H - y1 * MM }, end: { x: x2 * MM, y: H - y2 * MM }, thickness: 0.4, color: markGray });
    for (const x of [MARGIN, SHEET_W - MARGIN]) {
      tick(x, 2, x, MARGIN - 2);
      tick(x, SHEET_H - MARGIN + 2, x, SHEET_H - 2);
    }
    for (const y of [MARGIN, SHEET_H - MARGIN]) {
      tick(2, y, MARGIN - 2, y);
      tick(SHEET_W - MARGIN + 2, y, SHEET_W - 2, y);
    }
    // sheet number, counted from the right
    const num = `${sheet.index + 1} / ${count}`;
    const size = 7;
    const tw = helv.widthOfTextAtSize(num, size);
    page.drawText(num, { x: (SHEET_W * MM - tw) / 2, y: (MARGIN / 2) * MM - size / 3, size, font: helv, color: markGray });
  }
  return doc.save();
}
