// Raw word from data files: [glyph char, mushaf page (font), type 'w' | 'e', uthmani text]
export type RawWord = [string, number, 'w' | 'e', string];

export type Surah = {
  id: number;
  ar: string;
  en: string;
  enMeaning: string;
  arMeaning: string;
  verses: number;
  place: string;
};

export type Word = {
  glyph: string;
  page: number;
  end: boolean; // ayah-end marker (number ornament)
  text: string;
  ayah: number;
};

/** Glyph metrics in font units (y-up, as in the font). */
export type GlyphInfo = {
  d: string; // SVG path data in font units, already flipped to y-down
  adv: number;
  minY: number;
  maxY: number;
  minX: number;
  maxX: number;
  upm: number;
};

export type Selection = {
  surah: number;
  from: number;
  to: number;
  /** optional word trimming over the selected ayahs, 0-based token indices (inclusive) */
  wordStart?: number;
  wordEnd?: number;
};

export type SplitMode =
  | { kind: 'words'; perSheet: number }
  | { kind: 'wall'; widthCm: number }
  | { kind: 'sheets'; count: number };

export type Orientation = 'landscape' | 'portrait';
export type FrameStyle = 'none' | 'classic' | 'geometric' | 'arabesque' | 'stars';

export type Design = {
  frame: FrameStyle;
  frameColor: string;
  inkColor: string;
  showRef: boolean;
};
