/**
 * P4-S12-B · Dot-matrix lettering. Glyphs are stored as bits (see
 * scripts/build-print-glyphs.py) and drawn as SVG paths, so a face shows the same dots on
 * screen, in an exported file and on paper without any installed font.
 */
export interface GlyphSetData {
  readonly width: number;
  readonly height: number;
  readonly baseline: number;
  /** Code points in base 36, each as the difference from the one before. */
  readonly codes: string;
  /** Base64 of the packed rows, whole bytes per glyph. */
  readonly bits: string;
}

export interface Bitmap {
  readonly width: number;
  readonly height: number;
  /** One byte per dot, row by row. */
  readonly dots: Uint8Array;
}

export interface GlyphSet {
  readonly width: number;
  readonly height: number;
  readonly baseline: number;
  readonly glyph: (char: string) => Bitmap | null;
}

export function decodeGlyphSet(data: GlyphSetData): GlyphSet {
  const { width, height, baseline } = data;
  const index = new Map<number, number>();
  let code = 0;
  for (const [position, delta] of data.codes.split(' ').entries()) {
    code += Number.parseInt(delta, 36);
    index.set(code, position);
  }
  const bytesPerGlyph = Math.ceil((width * height) / 8);
  const packed = Uint8Array.from(atob(data.bits), (char) => char.charCodeAt(0));
  const cache = new Map<number, Bitmap>();
  return {
    width,
    height,
    baseline,
    glyph(char) {
      const key = char.codePointAt(0) ?? 0;
      const position = index.get(key);
      if (position === undefined) {
        return null;
      }
      const known = cache.get(key);
      if (known !== undefined) {
        return known;
      }
      const dots = new Uint8Array(width * height);
      const start = position * bytesPerGlyph;
      for (let i = 0; i < dots.length; i += 1) {
        dots[i] = ((packed[start + (i >> 3)] ?? 0) >> (7 - (i & 7))) & 1;
      }
      const bitmap = { width, height, dots };
      cache.set(key, bitmap);
      return bitmap;
    },
  };
}

/** Repeats or drops whole rows and columns, as the printer does for tall and wide type. */
export function stretch(source: Bitmap, width: number, height: number): Bitmap {
  const dots = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(source.height - 1, Math.floor(((y + 0.5) * source.height) / height));
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(source.width - 1, Math.floor(((x + 0.5) * source.width) / width));
      dots[y * width + x] = source.dots[sy * source.width + sx] ?? 0;
    }
  }
  return { width, height, dots };
}

/** Reduces by covered area, keeping strokes that nearest-dot sampling would lose. */
export function reduce(source: Bitmap, width: number, height: number, threshold = 0.42): Bitmap {
  const dots = new Uint8Array(width * height);
  const stepX = source.width / width;
  const stepY = source.height / height;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let covered = 0;
      for (let sy = Math.floor(y * stepY); sy < Math.min(source.height, (y + 1) * stepY); sy += 1) {
        const shareY = Math.min(sy + 1, (y + 1) * stepY) - Math.max(sy, y * stepY);
        for (
          let sx = Math.floor(x * stepX);
          sx < Math.min(source.width, (x + 1) * stepX);
          sx += 1
        ) {
          if (source.dots[sy * source.width + sx] === 1) {
            covered += shareY * (Math.min(sx + 1, (x + 1) * stepX) - Math.max(sx, x * stepX));
          }
        }
      }
      dots[y * width + x] = covered / (stepX * stepY) >= threshold ? 1 : 0;
    }
  }
  return { width, height, dots };
}

/** Thickens upright strokes by one dot, but never closes a one-dot gap. */
export function thickenUprights(source: Bitmap): Bitmap {
  const { width, height } = source;
  const dots = source.dots.slice();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      const at = y * width + x;
      const empty = source.dots[at + 1] === 0 && (x + 2 >= width || source.dots[at + 2] === 0);
      if (source.dots[at] === 1 && empty) {
        dots[at + 1] = 1;
      }
    }
  }
  return { width, height, dots };
}

/** Path data for the set dots, one rectangle per run, equal runs in following rows merged. */
export function bitmapPath(bitmap: Bitmap, left: number, top: number): string {
  const { width, height, dots } = bitmap;
  const open = new Map<number, { readonly length: number; readonly from: number }>();
  let path = '';
  const close = (key: number, until: number) => {
    const run = open.get(key);
    if (run !== undefined) {
      const x = Math.round((left + (key >> 10)) * 10) / 10;
      const y = Math.round((top + run.from) * 10) / 10;
      path += `M${x} ${y}h${run.length}v${until - run.from}h-${run.length}z`;
      open.delete(key);
    }
  };
  for (let y = 0; y <= height; y += 1) {
    const seen = new Set<number>();
    for (let x = 0; y < height && x < width; x += 1) {
      if (dots[y * width + x] !== 1) {
        continue;
      }
      const start = x;
      while (x < width && dots[y * width + x] === 1) {
        x += 1;
      }
      const key = (start << 10) | (x - start);
      seen.add(key);
      if (!open.has(key)) {
        open.set(key, { length: x - start, from: y });
      }
    }
    for (const key of [...open.keys()]) {
      if (!seen.has(key)) {
        close(key, y);
      }
    }
  }
  return path;
}
