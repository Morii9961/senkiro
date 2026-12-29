import type { PrintedTicketFace } from '@senkiro/contracts';
import { MUSEUM_MARK } from '../guard.ts';
import { reduce } from './glyphs.ts';
import { columnGround } from './ground.ts';
import { type CharStyle, dateParts, groupYen, museumMark, recorded, Strip } from './press.ts';
import { stopoverLine } from './printed-face.ts';
import { type SquareGlyphs, sizedType, spread, stretched } from './square.ts';

const INK = '#1f2022';

/** Shinano Railway fare ticket from the counter, measured on Morii's 2026 ticket (P4-S12-B). */
export function drawShinanoFace(face: PrintedTicketFace, glyphs: SquareGlyphs, uid: string) {
  const latin: CharStyle = { set: glyphs.latin };
  const digit = stretched(glyphs.digit, 21, 33);
  const out: string[] = [];
  const field = (name: Parameters<Strip['field']>[0], label: string, draw: (s: Strip) => void) => {
    const strip = new Strip(INK);
    draw(strip);
    out.push(strip.field(name, label));
  };

  field('title', '乗車券', (s) => {
    s.run('乗車券', 16, 50.5, 65, sizedType(glyphs, 25, 24));
    s.rect(32, 70, 123, 1);
  });
  const carrier = recorded(face.carrierLabel);
  if (carrier !== null) {
    field('carrier', carrier, (s) => {
      const pitch = Math.min(14.4, 130 / carrier.length);
      const left = 332 - (carrier.length * pitch) / 2;
      s.char('(', left - 11, 11, 61, latin);
      s.run(carrier, left, pitch, 63, sizedType(glyphs, 16, 26));
      s.char(')', left + carrier.length * pitch, 11, 61, latin);
    });
  }
  const origin = recorded(face.origin);
  const destination = recorded(face.destination);
  const large = (width: number) =>
    width === 63 ? stretched(glyphs.station, 65, 66) : sizedType(glyphs, width, 66);
  if (origin !== null || destination !== null) {
    field('route', `${origin?.name ?? ''} → ${destination?.name ?? ''}`, (s) => {
      if (origin !== null) {
        spread(s, origin.name, 65, 196, 160, large, 63);
      }
      if (destination !== null) {
        spread(s, destination.name, 404, 194, 160, large, 63);
      }
      s.add('M301 129h57l-12 -9l3 -3l17 14l-17 14l-3 -3l12 -9h-57z');
    });
  }
  const via = recorded(face.via);
  if (via !== null && via.length > 0) {
    const value = `(${via.join('・')})`;
    field('via', `経由:${value}`, (s) => {
      s.run('経由', 32, 17, 194, sizedType(glyphs, 18, 26));
      s.char(':', 68, 10, 193, latin);
      const pitch = Math.min(27.5, 520 / value.length);
      const kanji = sizedType(glyphs, Math.floor(pitch) + 1, 31);
      let at = 102;
      for (const char of value) {
        const bracket = char === '(' || char === ')';
        const cell = bracket ? pitch * 0.6 : pitch;
        s.char(char, at, cell, 196, bracket ? stretched(glyphs.latin, 24, 32) : kanji);
        at += cell;
      }
    });
  }
  const from = recorded(face.validFrom);
  const days = recorded(face.validityDays);
  // Both or nothing: half a period would read as a rule nobody recorded.
  if (from !== null && days !== null) {
    const { m, d } = dateParts(from);
    const two = (value: number) => String(value).padStart(2, ' ');
    field('validity', `${two(m)}月${two(d)}日から${days}日間有効`, (s) => {
      const figure = stretched(glyphs.tall, 34, 53);
      const kanji = sizedType(glyphs, 30, 44, 0.45);
      const small = sizedType(glyphs, 32, 32, 0.45);
      s.run(two(m), 50, 32, 273, figure);
      s.char('月', 118, 32, 271, kanji);
      s.run(two(d), 150, 32, 273, figure);
      s.char('日', 215, 32, 271, kanji);
      s.run('から', 253, 32, 270, small);
      const count = String(days);
      const start = count.length > 2 ? 318 : 326;
      const end = s.run(count, start, count.length > 2 ? 20 : 32, 273, figure);
      s.run('日間', end + 2, 30, 271, kanji);
      s.run('有効', end + 66, 32, 270, small);
    });
  }
  const stopover = stopoverLine(face);
  if (stopover !== null) {
    field('stopover', stopover, (s) => {
      const pitch = Math.min(32.6, 520 / stopover.length);
      s.run(stopover, 51, pitch, 320, sizedType(glyphs, Math.floor(pitch) + 1, 36, 0.45));
    });
  }
  const price = recorded(face.amountYen);
  if (price !== null) {
    const value = groupYen(price);
    field('amount', `${value}円`, (s) => {
      s.run(value, 604 - value.length * 22.5, 22.5, 351, stretched(glyphs.digit, 29, 40));
      s.char('円', 606, 26, 351, sizedType(glyphs, 26, 28));
    });
  }
  const issue = recorded(face.issues)?.[0] ?? null;
  if (issue !== null) {
    const label = [`№${issue.serial}`, issue.issuedOn].filter((v) => v !== null).join(' ');
    field('issue', label, (s) => {
      const left = 634 - issue.serial.length * 16.5;
      s.char('N', left - 34, 17, 65, stretched(glyphs.latin, 21, 32));
      s.char('o', left - 17, 14, 59, { set: glyphs.latin, shape: (b) => reduce(b, 20, 21, 0.35) });
      s.rect(Math.round(left - 15), 64, 10, 2);
      s.run(issue.serial, left, 16.5, 65, digit);
      if (issue.issuedOn !== null) {
        const { y, m, d } = dateParts(issue.issuedOn);
        const two = (value: number) => (value < 10 ? `-${value}` : String(value));
        s.run(`${y}.${two(m)}.${two(d)}`, 34, 16.4, 422, digit);
      }
    });
  }

  // Where the real ticket names the station that sold it.
  const mark = new Strip(INK);
  const letters = MUSEUM_MARK.replace(/[^A-Z]/g, '');
  const narrow: CharStyle = { set: glyphs.latin, shape: (b) => reduce(b, 17, 28, 0.38) };
  const at = mark.run(letters, 470, 10.5, 420, narrow);
  const end = mark.run(
    MUSEUM_MARK.slice(letters.length),
    at + 1,
    16,
    421,
    sizedType(glyphs, 17, 26),
  );
  mark.run('発行', end + 8, 20, 421, sizedType(glyphs, 21, 26));

  const ground = `sk-column-${uid}`;
  return {
    defs: columnGround(ground, '#b9d9e6', '#d6d9da'),
    ground: `<rect width="680" height="460" fill="#f3f3f0"/><rect width="680" height="460" fill="url(#${ground})"/>`,
    fields: out.join('') + museumMark(mark, `${MUSEUM_MARK}発行`),
  };
}
