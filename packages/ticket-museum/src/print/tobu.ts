import type { PrintedTicketEndpoint, PrintedTicketFace } from '@senkiro/contracts';
import { MUSEUM_MARK } from '../guard.ts';
import { reduce } from './glyphs.ts';
import { grainGround } from './ground.ts';
import { type CharStyle, dateParts, groupYen, museumMark, recorded, Strip } from './press.ts';
import { stopoverLine } from './printed-face.ts';
import { SQUARE_INK as INK, type SquareGlyphs, sizedType, spread, stretched } from './square.ts';

/**
 * Tobu short-distance ticket from a vending machine, 57.5 × 30 mm, measured on Morii's 2026
 * ticket (P4-S12-B). The photograph is small, so places are good to about half a millimetre.
 * Left out: the boxed 省略, a round seal and the time at the right edge, none of which the
 * data can account for.
 */
export function drawTobuFace(face: PrintedTicketFace, glyphs: SquareGlyphs, uid: string) {
  const tiny: CharStyle = { set: glyphs.latin, shape: (b) => reduce(b, 13, 15, 0.36) };
  const out: string[] = [];
  const field = (name: Parameters<Strip['field']>[0], label: string, draw: (s: Strip) => void) => {
    const strip = new Strip(INK);
    draw(strip);
    out.push(strip.field(name, label));
  };
  const carrier = recorded(face.carrierLabel);
  if (carrier !== null) {
    field('carrier', carrier, (s) => {
      const pitch = Math.min(16.5, 74 / carrier.length);
      s.char('(', 38, 9, 42, tiny);
      s.run(carrier, 47, pitch, 43, sizedType(glyphs, Math.floor(pitch), 15));
      s.char(')', 47 + carrier.length * pitch, 9, 42, tiny);
    });
  }
  if (recorded(face.discount) === 'student') {
    field('discount', '社学', (s) => {
      s.frame(59, 68, 37, 37, 2, 2);
      s.run('社学', 61, 16.5, 98, sizedType(glyphs, 17, 28));
    });
  }
  function roman(s: Strip, value: PrintedTicketEndpoint, x: number, y: number) {
    if (value.roman !== null) {
      s.run(value.roman, x, Math.min(7.6, 190 / value.roman.length), y, tiny);
    }
  }
  const origin = recorded(face.origin);
  const destination = recorded(face.destination);
  if (origin !== null || destination !== null) {
    const label = [origin && `${origin.name}から`, destination && `${destination.name}ゆき`];
    field('route', label.filter((v) => v !== null).join(' '), (s) => {
      if (origin !== null) {
        roman(s, origin, 148, 39);
        spread(s, origin.name, 162, 113, 67, (w) => sizedType(glyphs, w + 1, 31), 28);
        s.run('から', 294, 14.5, 65, sizedType(glyphs, 15, 16));
      }
      if (destination !== null) {
        roman(s, destination, 124, 88);
        spread(s, destination.name, 147, 145, 132, (w) => sizedType(glyphs, w + 1, 46, 0.45), 42);
        s.run('ゆき', 316, 24, 129, sizedType(glyphs, 22, 23));
      }
    });
  }
  field('title', '円', (s) => {
    s.char('円', 254, 21, 158, sizedType(glyphs, 21, 23));
  });
  const price = recorded(face.amountYen);
  if (price !== null) {
    const value = groupYen(price).replace(',', '');
    field('amount', `${groupYen(price)}円`, (s) => {
      s.run(value, 254 - value.length * 17, 17, 157, stretched(glyphs.digit, 20, 26));
    });
  }
  const date = (s: Strip, iso: string, baseline: number) => {
    const { y, m, d } = dateParts(iso);
    const two = (value: number) => String(value).padStart(2, ' ');
    s.run(String(y), 13, 7.6, baseline, {
      set: glyphs.serial,
      shape: (b) => reduce(b, 10, 23, 0.4),
    });
    const large = stretched(glyphs.digit, 18, 29);
    s.run(`${two(m)} ${two(d)}`, 55, 12.6, baseline, large);
  };
  const from = recorded(face.validFrom);
  const to = recorded(face.validTo);
  // The machine sells for the day only; any other period has no wording on record.
  if (from !== null && from === to) {
    field('validity', `Date ${from} 当日限り有効`, (s) => {
      s.run('Date', 14, 7.6, 149, tiny);
      date(s, from, 177);
      s.run('当日限り有効', 124, 15.5, 176, sizedType(glyphs, 16, 16));
    });
  }
  const stopover = stopoverLine(face);
  if (stopover !== null) {
    field('stopover', stopover, (s) => {
      const pitch = Math.min(15, 190 / stopover.length);
      s.run(stopover, 31, pitch, 196, sizedType(glyphs, Math.floor(pitch), 16));
    });
  }
  const issue = recorded(face.issues)?.[0] ?? null;
  if (issue !== null) {
    field('issue', [issue.issuedOn, issue.serial].filter((v) => v !== null).join(' '), (s) => {
      if (issue.issuedOn !== null) {
        date(s, issue.issuedOn, 220);
      }
    });
    // The number runs up the right edge.
    const upright = new Strip(INK);
    upright.run(issue.serial, 0, 17, 0, stretched(glyphs.digit, 20, 29));
    out.push(
      `<g transform="translate(430 206) rotate(-90)">${upright.field('issue', issue.serial)}</g>`,
    );
  }

  const mark = new Strip(INK);
  const letters = MUSEUM_MARK.replace(/[^A-Z]/g, '');
  const narrow: CharStyle = { set: glyphs.latin, shape: (b) => reduce(b, 15, 24, 0.38) };
  const at = mark.run(letters, 216, 9.4, 218, narrow);
  const end = mark.run(
    MUSEUM_MARK.slice(letters.length),
    at + 1,
    18.5,
    219,
    sizedType(glyphs, 19, 23),
  );
  mark.run('発行', end + 2, 18.5, 219, sizedType(glyphs, 19, 23));

  const ground = `sk-grain-${uid}`;
  return {
    defs: grainGround(ground, '#d9b877', '#ecd9a4'),
    ground: `<rect width="460" height="240" fill="#f3e3b8"/><rect width="460" height="240" fill="url(#${ground})"/>`,
    fields: out.join('') + museumMark(mark, `${MUSEUM_MARK}発行`),
  };
}
