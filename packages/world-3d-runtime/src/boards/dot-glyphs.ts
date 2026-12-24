import { SIGN_FONT } from '../led-surface.ts';

/**
 * Characters for a matrix of diodes. A real matrix has fonts drawn dot by dot, with strokes one
 * diode wide and every character in a cell of its own. Shrinking an outline font to 16 dots gives
 * grey blots instead, so each glyph is drawn large, thinned to its centre lines, and a diode is
 * lit where a line runs through it.
 */
export interface DotGlyph {
  readonly w: number;
  readonly h: number;
  /** Lit diodes, as `y * w + x`. */
  readonly lit: readonly number[];
}

/** Canvas pixels per diode while a glyph is being thinned. */
const FINE = 8;
/** Pixels of centre line that light a diode: less is only a line cutting a corner. */
const ENOUGH = 4;
/** Letters and digits stand taller in their cells than an outline font sets them. */
const LATIN_SCALE = 1.1;

/** Small characters that thinning cannot settle, drawn by hand: `#` is a lit diode. */
const BY_HAND: Readonly<Record<string, readonly string[]>> = {
  方: ['...#...', '#######', '..#....', '..####.', '..#..#.', '.#...#.', '#..##..'],
  面: ['#######', '...#...', '#######', '#.#.#.#', '#.#.#.#', '#.#.#.#', '#######'],
  経: ['.#.####', '#.#..#.', '.#..#.#', '###....', '.#.####', '###..#.', '.#.####'],
  由: ['...#...', '...#...', '#######', '#..#..#', '#######', '#..#..#', '#######'],
};

/** One without a foot, as matrix clocks set it. */
const TALL_ONE = ['..#', '###', ...Array.from({ length: 12 }, () => '..#')];

/** Five by seven dots per letter, for two lines in the height of one. */
const SMALL_LATIN: Readonly<Record<string, string>> = {
  A: '0e11111f111111',
  B: '1e11111e11111e',
  C: '0e11101010110e',
  D: '1e11111111111e',
  E: '1f10101e10101f',
  F: '1f10101e101010',
  G: '0e11101711110f',
  H: '1111111f111111',
  I: '0e04040404040e',
  J: '0702020202120c',
  K: '11121418141211',
  L: '1010101010101f',
  M: '111b1515111111',
  N: '11191915131311',
  O: '0e11111111110e',
  P: '1e11111e101010',
  Q: '0e11111115120d',
  R: '1e11111e141211',
  S: '0f10100e01011e',
  T: '1f040404040404',
  U: '1111111111110e',
  V: '11111111110a04',
  W: '1111111515150a',
  X: '11110a040a1111',
  Y: '1111110a040404',
  Z: '1f01020408101f',
  a: '00000e010f110f',
  b: '1010161911111e',
  c: '00000e1010110e',
  d: '01010d1311110f',
  e: '00000e111f100e',
  f: '0609081c080808',
  g: '000f11110f010e',
  h: '10101619111111',
  i: '04000c0404040e',
  j: '0200060202120c',
  k: '10101214181412',
  l: '0c04040404040e',
  m: '00001a15151111',
  n: '00001619111111',
  o: '00000e1111110e',
  p: '00001e111e1010',
  q: '00000d130f0101',
  r: '00001619101010',
  s: '00000e100e011e',
  t: '08081c08080906',
  u: '0000111111130d',
  v: '00001111110a04',
  w: '0000111115150a',
  x: '0000110a040a11',
  y: '000011110f010e',
  z: '00001f0204081f',
  0: '0e11131519110e',
  1: '040c040404040e',
  2: '0e11010204081f',
  3: '1f02040201110e',
  4: '02060a121f0202',
  5: '1f101e0101110e',
  6: '0608101e11110e',
  7: '1f010204080808',
  8: '0e11110e11110e',
  9: '0e11110f01020c',
  '-': '0000001f000000',
  '.': '00000000000c0c',
  ',': '000000000c0408',
  '/': '00010204081000',
  '&': '0c12140815120d',
  "'": '0c040800000000',
  '・': '0000000c0c0000',
  '(': '02040808080402',
  ')': '08040202020408',
};

const ACCENTED = /[\u0300-\u036f]/g;
const isHalf = (character: string): boolean => /[\u0020-\u024f\uff61-\uff9f・]/.test(character);

function fromRows(rows: readonly string[], w: number, h: number, cell = w): DotGlyph {
  const width = rows[0]?.length ?? 0;
  const x0 = Math.floor((w - width) / 2);
  const y0 = Math.floor((h - rows.length) / 2);
  const lit: number[] = [];
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < width; x += 1) {
      const at = x + x0;
      if (row[x] === '#' && at >= 0 && at < w) {
        lit.push((y + y0) * cell + at);
      }
    }
  }
  return { w: cell, h, lit };
}

/** Fewer columns for the same letter: gives up the one that differs least from its neighbour. */
function narrowed(rows: readonly string[], width: number): readonly string[] {
  let out = rows;
  while ((out[0]?.length ?? 0) > width) {
    const n = (out[0] as string).length;
    let best = 0;
    let cost = Number.POSITIVE_INFINITY;
    for (let x = 0; x < n - 1; x += 1) {
      const differ = out.filter((r) => r[x] !== r[x + 1]).length;
      if (differ < cost) {
        cost = differ;
        best = x;
      }
    }
    out = out.map((r) => {
      const merged = r[best] === '#' || r[best + 1] === '#' ? '#' : '.';
      return r.slice(0, best) + merged + r.slice(best + 2);
    });
  }
  return out;
}

const isSlim = (character: string): boolean => /[il1I.,'・()]/.test(character);

function smallLatin(character: string, w: number, h: number): DotGlyph | null {
  const plain = character.normalize('NFD').replace(ACCENTED, '');
  const hex = SMALL_LATIN[plain];
  if (!hex || h < 7) {
    return null;
  }
  const rows = Array.from({ length: 7 }, (_, y) => {
    const bits = Number.parseInt(hex.slice(y * 2, y * 2 + 2), 16);
    return Array.from({ length: 5 }, (_, x) => (bits & (16 >> x) ? '#' : '.')).join('');
  });
  const slim = isSlim(character) ? rows.map((r) => r.slice(1, 4)) : rows;
  return fromRows(narrowed(slim, Math.max(2, w - 1)), w - 1, h, w);
}

/** Zhang and Suen's thinning: peels an outline until only its centre lines are left. */
export function thin(ink: Uint8Array, w: number, h: number): void {
  const doomed: number[] = [];
  for (let changed = true; changed; ) {
    changed = false;
    for (const pass of [0, 1]) {
      doomed.length = 0;
      for (let y = 1; y < h - 1; y += 1) {
        for (let x = 1; x < w - 1; x += 1) {
          const i = y * w + x;
          if (!ink[i]) {
            continue;
          }
          const n = ink[i - w] as number;
          const ne = ink[i - w + 1] as number;
          const e = ink[i + 1] as number;
          const se = ink[i + w + 1] as number;
          const s = ink[i + w] as number;
          const sw = ink[i + w - 1] as number;
          const west = ink[i - 1] as number;
          const nw = ink[i - w - 1] as number;
          const count = n + ne + e + se + s + sw + west + nw;
          if (count < 2 || count > 6) {
            continue;
          }
          const steps =
            Number(!n && ne) +
            Number(!ne && e) +
            Number(!e && se) +
            Number(!se && s) +
            Number(!s && sw) +
            Number(!sw && west) +
            Number(!west && nw) +
            Number(!nw && n);
          const open =
            pass === 0
              ? !(n && e && s) && !(e && s && west)
              : !(n && e && west) && !(n && s && west);
          if (steps === 1 && open) {
            doomed.push(i);
          }
        }
      }
      for (const i of doomed) {
        ink[i] = 0;
      }
      changed ||= doomed.length > 0;
    }
  }
}

let sheet: CanvasRenderingContext2D | null = null;

function draw(character: string, w: number, h: number, weight: number): DotGlyph {
  const W = (w + 2) * FINE;
  const H = (h + 2) * FINE;
  sheet ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const c = sheet as CanvasRenderingContext2D;
  c.canvas.width = Math.max(c.canvas.width, W);
  c.canvas.height = Math.max(c.canvas.height, H);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#000000';
  c.fillRect(0, 0, W, H);
  const latin = isHalf(character);
  const size = h * FINE * (latin ? LATIN_SCALE : 1);
  c.font = `${weight} ${size}px ${SIGN_FONT}`;
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const advance = c.measureText(character).width;
  c.setTransform(Math.min(1, (w * FINE) / advance), 0, 0, 1, W / 2, FINE);
  c.fillText(character, 0, h * FINE * (latin ? (/[gjpqy]/.test(character) ? 0.82 : 0.9) : 0.875));
  c.setTransform(1, 0, 0, 1, 0, 0);
  const { data } = c.getImageData(0, 0, W, H);
  const ink = new Uint8Array(W * H);
  for (let i = 0; i < ink.length; i += 1) {
    ink[i] = (data[i * 4] as number) > 127 ? 1 : 0;
  }
  const covered = new Uint16Array(w * h);
  const lined = new Uint16Array(w * h);
  const count = (into: Uint16Array) => {
    for (let y = 0; y < h * FINE; y += 1) {
      for (let x = 0; x < w * FINE; x += 1) {
        if (ink[(y + FINE) * W + x + FINE]) {
          const cell = Math.floor(y / FINE) * w + Math.floor(x / FINE);
          into[cell] = (into[cell] as number) + 1;
        }
      }
    }
  };
  count(covered);
  thin(ink, W, H);
  count(lined);
  // Solid shapes such as arrows have no centre line worth showing.
  const on = Array.from(
    covered,
    (n, i) => (lined[i] as number) >= ENOUGH || n >= FINE * FINE * 0.92,
  );
  const near = (i: number, flags: readonly boolean[]) =>
    [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1].some((d) => flags[i + d]);
  // Nor has the dot of an i: its fullest diode stands for it.
  for (const [i, n] of covered.entries()) {
    if (n >= FINE * 2.5 && !near(i, on)) {
      on[i] = true;
    }
  }
  return { w, h, lit: on.flatMap((lit, i) => (lit ? [i] : [])) };
}

const known = new Map<string, DotGlyph>();

/** Glyphs drawn before the web font arrived are of another font. */
export const forgetDotGlyphs = (): void => known.clear();

export function dotGlyph(character: string, w: number, h: number, weight: number): DotGlyph {
  const key = `${character}|${w}|${h}|${weight}`;
  let glyph = known.get(key);
  if (!glyph) {
    const byHand = h < 12 ? BY_HAND[character] : undefined;
    if (character === ':') {
      const dots = ['##', '##', '..', '..', '..', '..', '##', '##'];
      glyph = fromRows(dots, w, h);
    } else if (character === '・') {
      glyph = fromRows(['##', '##'], w, h);
    } else if (character === '1' && h === 16) {
      glyph = fromRows(TALL_ONE, w, h);
    } else if (byHand) {
      glyph = fromRows(byHand, w, h);
    } else {
      glyph = (h < 12 && smallLatin(character, w, h)) || draw(character, w, h, weight);
    }
    known.set(key, glyph);
  }
  return glyph;
}

export interface DotCell {
  readonly character: string;
  readonly x: number;
  readonly w: number;
}

/** One cell per character: full or half the height wide, all narrowed alike when space is short. */
export function dotCells(text: string, h: number, room: number, halfW = h / 2): readonly DotCell[] {
  const natural = [...text].map((c) => {
    if (!isHalf(c)) {
      return h;
    }
    return h < 12 ? (isSlim(c) ? 4 : 6) : halfW;
  });
  const total = natural.reduce((sum, w) => sum + w, 0);
  const narrow = Math.min(1, room / total);
  let at = 0;
  return [...text].map((character, i) => {
    const x = Math.round(at);
    at += (natural[i] as number) * narrow;
    return { character, x, w: Math.max(1, Math.round(at) - x) };
  });
}
