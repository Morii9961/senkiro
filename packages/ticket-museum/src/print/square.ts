import { type Bitmap, type GlyphSet, reduce, stretch } from './glyphs.ts';
import type { CharStyle, Strip } from './press.ts';

/** Lettering shared by the faces of private railways (P4-S12-B). */
export interface SquareGlyphs {
  readonly station: GlyphSet;
  readonly medium: GlyphSet;
  readonly company: GlyphSet;
  readonly latin: GlyphSet;
  readonly small: GlyphSet;
  readonly digit: GlyphSet;
  readonly tall: GlyphSet;
  readonly serial: GlyphSet;
}

export const SQUARE_INK = '#2b2a28';

/** The two middle sizes hold only common characters; others are reduced from the station size. */
export function withFallback(set: GlyphSet, larger: GlyphSet): GlyphSet {
  return {
    ...set,
    glyph(char) {
      const known = set.glyph(char);
      if (known !== null) {
        return known;
      }
      const source = larger.glyph(char);
      return source === null ? null : reduce(source, set.width, set.height, 0.42);
    },
  };
}

/** Any character of the station size, reduced to a cell of `width` × `height` dots. */
export function sizedType(
  glyphs: SquareGlyphs,
  width: number,
  height: number,
  threshold = 0.4,
): CharStyle {
  return { set: glyphs.station, shape: (b: Bitmap) => reduce(b, width, height, threshold) };
}

export function stretched(set: GlyphSet, width: number, height: number): CharStyle {
  return { set, shape: (b: Bitmap) => stretch(b, width, height) };
}

/** Sets a name across `span`, first and last character at its ends. */
export function spread(
  s: Strip,
  name: string,
  x: number,
  span: number,
  baseline: number,
  style: (width: number) => CharStyle,
  size: number,
): void {
  const chars = [...name];
  const step = chars.length > 1 ? span / (chars.length - 1) : 0;
  const width = step > 0 && step < size ? Math.max(8, Math.floor(step)) : size;
  chars.forEach((char, i) => {
    const centre = x + (chars.length > 1 ? i * step : span / 2);
    s.char(char, centre - width / 2, width, baseline, style(width));
  });
}
