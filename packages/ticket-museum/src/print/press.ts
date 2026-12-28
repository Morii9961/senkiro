import type { FaceFieldValue } from '@senkiro/contracts';
import { escapeXml, MUSEUM_MARK } from '../guard.ts';
import { type Bitmap, bitmapPath, type GlyphSet, thickenUprights } from './glyphs.ts';

/** Every layout is drawn in printer dots: 8 per millimetre, so 85 × 57.5 mm is 680 × 460. */
export const DOTS_PER_MM = 8;

const FALLBACK_FONT = "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'BIZ UDGothic', sans-serif";

export type PrintedFieldName =
  | 'title'
  | 'carrier'
  | 'route'
  | 'via'
  | 'shinkansen'
  | 'markRow'
  | 'validity'
  | 'stopover'
  | 'travelDate'
  | 'departureTime'
  | 'arrivalTime'
  | 'train'
  | 'vehicle'
  | 'car'
  | 'seat'
  | 'smoking'
  | 'amount'
  | 'discount'
  | 'salesChannel'
  | 'cardPurchase'
  | 'issue'
  | 'rebooked'
  | 'product'
  | 'coverage'
  | 'remarks'
  | 'connection';

export interface CharStyle {
  readonly set: GlyphSet;
  /** Dots to add to the glyph's own baseline after `shape` changed its height. */
  readonly shape?: (bitmap: Bitmap) => Bitmap;
  readonly uprights?: 1 | 2;
}

/** Collects the marks of one field. Everything is a path unless a glyph is not in the set. */
export class Strip {
  private path = '';
  private extra = '';

  private readonly ink: string;

  constructor(ink: string) {
    this.ink = ink;
  }

  /** Prints one character centred in its cell. */
  char(char: string, cellX: number, cellWidth: number, baseline: number, style: CharStyle): void {
    if (char.trim() === '') {
      return;
    }
    const source = style.set.glyph(char);
    if (source === null) {
      const size = Math.min(cellWidth, style.set.height * 0.9);
      this.extra += `<text x="${(cellX + cellWidth / 2).toFixed(1)}" y="${baseline}" text-anchor="middle" font-family="${FALLBACK_FONT}" font-size="${size.toFixed(1)}" font-weight="500" fill="${this.ink}">${escapeXml(char)}</text>`;
      return;
    }
    let bitmap = style.shape === undefined ? source : style.shape(source);
    for (let i = 0; i < (style.uprights ?? 0); i += 1) {
      bitmap = thickenUprights(bitmap);
    }
    const ownBaseline = (style.set.baseline * bitmap.height) / style.set.height;
    this.path += bitmapPath(
      bitmap,
      Math.round(cellX + (cellWidth - bitmap.width) / 2),
      Math.round(baseline - ownBaseline),
    );
  }

  /** Prints a run on a fixed pitch and returns where the next cell starts. */
  run(text: string, x: number, pitch: number, baseline: number, style: CharStyle): number {
    let at = x;
    for (const char of text) {
      this.char(char, at, pitch, baseline, style);
      at += pitch;
    }
    return at;
  }

  rect(x: number, y: number, width: number, height: number): void {
    this.path += `M${x} ${y}h${width}v${height}h-${width}z`;
  }

  frame(x: number, y: number, width: number, height: number, side: number, edge: number): void {
    this.rect(x, y, width, edge);
    this.rect(x, y + height - edge, width, edge);
    this.rect(x, y, side, height);
    this.rect(x + width - side, y, side, height);
  }

  add(path: string): void {
    this.path += path;
  }

  raw(svg: string): void {
    this.extra += svg;
  }

  /** The finished field, readable by assistive technology and by tests. */
  field(name: PrintedFieldName, label: string): string {
    if (this.path === '' && this.extra === '') {
      return '';
    }
    return `<g data-print-field="${name}" aria-label="${escapeXml(label)}">${this.path === '' ? '' : `<path d="${this.path}" fill="${this.ink}"/>`}${this.extra}</g>`;
  }
}

/** `SENKIRO記念館`, drawn whatever the data says; the export guard looks for this group. */
export function museumMark(strip: Strip, label: string): string {
  return strip
    .field('title', label)
    .replace('data-print-field="title"', `data-museum-mark="${MUSEUM_MARK}"`);
}

export function recorded<T>(field: FaceFieldValue<T>): T | null {
  return field.status === 'missing' ? null : field.value;
}

/** `5` prints as a blank cell and a 5, as on the real tickets. */
export function padDay(value: number): string {
  return String(value).padStart(2, ' ');
}

export function dateParts(iso: string): {
  readonly y: number;
  readonly m: number;
  readonly d: number;
} {
  const [y = 0, m = 0, d = 0] = iso.split('-').map(Number);
  return { y, m, d };
}

export function groupYen(yen: number): string {
  return String(Math.trunc(yen)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
