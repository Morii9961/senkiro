import type { PrintedTicketFace } from '@senkiro/contracts';
import { MUSEUM_MARK } from '../guard.ts';
import { reduce } from './glyphs.ts';
import { waveGround } from './ground.ts';
import { type CharStyle, dateParts, groupYen, museumMark, recorded, Strip } from './press.ts';
import { SQUARE_INK as INK, type SquareGlyphs, sizedType, spread, stretched } from './square.ts';

/**
 * Odakyu area pass, measured on Morii's 2026 Hakone Freepass (P4-S12-B). Left out: the
 * cartoon bird, a company's character, and the marks whose meaning is not
 * known: 2ロ and 2船 in the upper corners, and two above the price (a black disc and a
 * reversed IC).
 */
export function drawHakoneFace(face: PrintedTicketFace, glyphs: SquareGlyphs, uid: string) {
  const latin: CharStyle = { set: glyphs.latin };
  const serial: CharStyle = { set: glyphs.serial };
  const row = sizedType(glyphs, 18, 20);
  const digit = stretched(glyphs.digit, 20, 25);
  const out: string[] = [];
  const field = (name: Parameters<Strip['field']>[0], label: string, draw: (s: Strip) => void) => {
    const strip = new Strip(INK);
    draw(strip);
    out.push(strip.field(name, label));
  };
  const spaced = (iso: string) => {
    const { y, m, d } = dateParts(iso);
    return `${y}. ${String(m).padStart(2, ' ')}. ${String(d).padStart(2, ' ')}`;
  };

  field('title', '運賃', (s) => {
    s.run('運', 53, 18, 411, row);
    s.run('賃', 99, 18, 411, row);
  });
  const coverage = recorded(face.coverage);
  if (coverage !== null) {
    field('coverage', coverage.join('・'), (s) => {
      const lines = Math.min(21.5, 62 / Math.max(3, Math.ceil(coverage.length / 3)));
      coverage.forEach((name, i) => {
        const x = [95, 271, 435][i % 3] ?? 95;
        const pitch = Math.min(16.4, 172 / name.length);
        s.run(name, x, pitch, 44 + Math.floor(i / 3) * lines, row);
      });
    });
  }
  const origin = recorded(face.origin);
  if (origin !== null) {
    field('route', `${origin.name}から`, (s) => {
      if (origin.roman !== null) {
        s.run(
          origin.roman.toUpperCase(),
          43,
          Math.min(15.8, 230 / origin.roman.length),
          122,
          latin,
        );
      }
      spread(s, origin.name, 52, 141, 142, (width) => sizedType(glyphs, width, 20), 18);
      s.run('から', 202, 20, 142, sizedType(glyphs, 21, 21));
    });
  }
  const product = recorded(face.product);
  if (product !== null) {
    field('product', [product.name, product.subtitle].filter((v) => v !== null).join(' '), (s) => {
      const chars = [...product.name];
      const pitch = Math.min(41.5, 560 / chars.length);
      const width = Math.min(41, Math.floor(pitch));
      const left = 346 - (chars.length * pitch) / 2;
      s.run(product.name, left, pitch, 212, sizedType(glyphs, width, 41, 0.45));
      if (product.subtitle !== null) {
        const value = `"${product.subtitle}"`;
        const step = Math.min(15.6, 560 / value.length);
        s.run(value, 340 - (value.length * step) / 2, step, 171, latin);
      }
    });
  }
  const from = recorded(face.validFrom);
  const to = recorded(face.validTo);
  // Both days or nothing: half a period would read as a rule nobody recorded.
  if (from !== null && to !== null) {
    const last = dateParts(to);
    const two = (value: number) => String(value).padStart(2, ' ');
    const until = `${last.y}.${two(last.m)}.${two(last.d)}`;
    field('validity', `Valid from ${spaced(from)}から to ${until}まで有効`, (s) => {
      s.run('Valid  from', 42, 15.2, 263, latin);
      s.run(spaced(from), 209, 13.9, 263, digit);
      s.run('から', 385, 19.5, 263, sizedType(glyphs, 21, 21));
      s.run('to', 148, 15.2, 321, latin);
      const large: CharStyle = {
        ...stretched(glyphs.tall, 35, 66),
        uprights: 1,
      };
      s.run(until, 186, 27.7, 322, large);
      s.run('まで有効', 480, 20, 320, sizedType(glyphs, 21, 22));
    });
  }
  const price = recorded(face.amountYen);
  if (price !== null) {
    const value = groupYen(price).replace(',', ', ');
    field('amount', `${groupYen(price)}円`, (s) => {
      s.run(value, 250 - value.length * 17.6, 17.6, 410, digit);
      s.char('円', 261, 19, 411, row);
    });
  }
  const issue = recorded(face.issues)?.[0] ?? null;
  if (issue !== null) {
    const label = [issue.serial, issue.machineCode, issue.issuedOn].filter((v) => v !== null);
    field('issue', label.join(' '), (s) => {
      s.run(issue.serial, 640 - issue.serial.length * 14.4, 14.4, 411, serial);
      if (issue.machineCode !== null) {
        s.run(issue.machineCode, 40, 11.6, 436, serial);
      }
      if (issue.issuedOn !== null) {
        s.run(spaced(issue.issuedOn), 186, 13.9, 432, digit);
      }
    });
  }

  // Bottom right, where the real ticket names the station that sold it.
  const mark = new Strip(INK);
  const letters = MUSEUM_MARK.replace(/[^A-Z]/g, '');
  const small: CharStyle = { set: glyphs.latin, shape: (b) => reduce(b, 18, 24, 0.4) };
  const at = mark.run(letters, 505, 11, 432, small);
  mark.run(MUSEUM_MARK.slice(letters.length), at + 2, 18, 433, row);

  const ground = `sk-wave-${uid}`;
  return {
    defs: waveGround(ground, '#dd8f98', '#d5ead2'),
    ground: `<rect width="680" height="460" fill="#f1efe2"/><rect width="680" height="460" fill="url(#${ground})"/>`,
    fields: out.join('') + museumMark(mark, MUSEUM_MARK),
  };
}
