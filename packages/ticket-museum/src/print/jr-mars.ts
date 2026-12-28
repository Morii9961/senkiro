import type {
  PrintedTicketEndpoint,
  PrintedTicketFace,
  PrintedTicketIssue,
} from '@senkiro/contracts';
import { MUSEUM_MARK } from '../guard.ts';
import { type Bitmap, type GlyphSet, reduce, stretch } from './glyphs.ts';
import { jrLetters, marsGround } from './ground.ts';
import {
  type CharStyle,
  dateParts,
  groupYen,
  museumMark,
  padDay,
  recorded,
  Strip,
} from './press.ts';
import { stopoverLine } from './printed-face.ts';

/**
 * JR 85 mm ticket, measured on three real tickets straightened to 85 × 57.5 mm (P4-S12-B).
 * Text sits on a pitch of 21.4 dots; station names use every second cell; figures and
 * punctuation of the condensed type take half a cell.
 */
export interface MarsGlyphs {
  readonly station: GlyphSet;
  readonly text: GlyphSet;
  /** Bold condensed type of the 学割 note. */
  readonly wide: GlyphSet;
  /** Figures of the small rows, 23 dots high, with thin letters. */
  readonly figure: GlyphSet;
  /** Figures of dates, prices, cars and seats, 28 dots high. */
  readonly large: GlyphSet;
  /** Half-width figures. */
  readonly half: GlyphSet;
  /** The C of the card mark. */
  readonly mark: GlyphSet;
  readonly yen: GlyphSet;
}

const INK = '#231a1c';
const PITCH = 21.4;
const HALF = PITCH / 2;
const STATION_PITCH = 43;
/** The three tickets are printed up to 1.4 mm apart on their stock; this is the middle. */
const DX = 4;
const DY = 4;
const X0 = 47 + DX;
const BAND = { top: 277, height: 66 } as const;

const TITLES: Partial<Record<PrintedTicketFace['kind'], string>> = {
  'jr-fare': '乗車券',
  'jr-ltd-exp-unreserved': '自由席特急券',
  'jr-ltd-exp-reserved': '特急券',
  'jr-reserved-seat': '指定席券',
};

const isDigit = (char: string) => /[0-9]/.test(char);
const isLatin = (char: string) => /[A-Za-z()\-,.:¥]/.test(char);
const isHalfWide = (char: string) => char === '(' || char === ')';

export function drawMarsFace(
  face: PrintedTicketFace,
  glyphs: MarsGlyphs,
  uid: string,
): { readonly defs: string; readonly ground: string; readonly fields: string } {
  const text: CharStyle = { set: glyphs.text, uprights: 1 };
  const figure: CharStyle = { set: glyphs.figure };
  const digit: CharStyle = { set: glyphs.large };
  const half: CharStyle = { set: glyphs.half, shape: serrate };
  const station: CharStyle = { set: glyphs.station };
  const scaled = (style: CharStyle, sx: number, sy: number): CharStyle => ({
    ...style,
    shape: (b: Bitmap) => stretch(b, Math.round(b.width * sx), Math.round(b.height * sy)),
  });
  const thinHalf: CharStyle = { ...figure, shape: (b) => stretch(b, 19, 25) };
  const title = scaled(text, 1, 1.33);
  const tall = scaled(text, 1, 1.22);
  const n = (cells: number) => X0 + cells * PITCH;
  const out: string[] = [];
  const field = (name: Parameters<Strip['field']>[0], label: string, draw: (s: Strip) => void) => {
    const strip = new Strip(INK);
    draw(strip);
    out.push(strip.field(name, label));
  };

  /** Mixed Japanese and figures on the full pitch: figures large, the rest small. */
  const mixed = (s: Strip, value: string, x: number, baseline: number, kanji = text) => {
    let at = x;
    for (const char of value) {
      const style = isDigit(char) ? digit : isLatin(char) ? figure : kanji;
      const base = isDigit(char) || isLatin(char) ? baseline : baseline - 2;
      s.char(char, at, PITCH, base, style);
      at += PITCH;
    }
    return at;
  };

  // Title, card mark and sales channel.
  const channel = recorded(face.salesChannel);
  if (channel !== null) {
    field('salesChannel', channel, (s) => {
      s.run(channel, X0, PITCH, 59 + DY, figure);
    });
  }
  const byCard = recorded(face.cardPurchase) === true;
  if (byCard) {
    field('cardPurchase', 'C制', (s) => {
      if (channel === null) {
        s.frame(X0 + 2, 70 + DY, 87, 46, 3, 2);
        s.char('C', X0 + 8, 36, 112 + DY, { set: glyphs.mark });
        s.char('制', X0 + 45, 40, 109 + DY, {
          ...station,
          shape: (b) => stretch(b, Math.round(b.width * 1.06), Math.round(b.height * 0.86)),
        });
      } else {
        smallCardMark(s, X0 + 2, 63 + DY, glyphs);
      }
    });
  }
  const marks = recorded(face.markRow);
  const name = TITLES[face.kind] ?? '';
  // 特急券 is set wider than 乗車券 on the reference tickets.
  const wide = name === '特急券';
  const titleStart = n(wide ? 8.6 : name.length > 3 ? 8.4 : 7);
  const titlePitch = PITCH * (wide ? 2.95 : 2);
  field('title', name, (s) => {
    // The printer centres a character in the first of its two cells.
    [...name].forEach((char, i) => {
      s.char(char, titleStart + i * titlePitch, PITCH, 83 + DY, title);
    });
    // The row of marks takes the place of the underline.
    if (marks === null) {
      s.rect(
        Math.round(titleStart + 2),
        94 + DY,
        Math.round((name.length - 1) * titlePitch + 21),
        4,
      );
    }
  });
  if (recorded(face.shinkansenSection) === true) {
    field('shinkansen', '（幹）', (s) => {
      s.char('(', n(16.6), HALF, 82 + DY, scaled(figure, 1, 1.2));
      s.char('幹', n(17.1), PITCH, 83 + DY, title);
      s.char(')', n(18.1), HALF, 82 + DY, scaled(figure, 1, 1.2));
    });
  }
  if (marks !== null) {
    field('markRow', `${marks.solid} + ${marks.dots}`, (s) => {
      for (let i = 0; i < marks.solid; i += 1) {
        s.rect(Math.round(n(4 + i) + 4), 94 + DY, 14, 22);
      }
      for (let i = 0; i < marks.dots; i += 1) {
        const x = Math.round(n(4 + marks.solid + i) + 9);
        s.rect(x, 104 + DY, 5, 2);
        s.rect(x + 1, 102 + DY, 3, 6);
      }
    });
  }

  // Route.
  const origin = recorded(face.origin);
  const destination = recorded(face.destination);
  if (origin !== null || destination !== null) {
    const label = `${origin?.name ?? ''} → ${destination?.name ?? ''}`;
    field('route', label, (s) => {
      if (origin !== null) {
        endpoint(s, origin, 45 + DX, station, text, figure);
      }
      if (destination !== null) {
        endpoint(s, destination, 363 + DX, station, text, figure);
      }
      const ax = 318 + DX;
      const ay = 157 + DY;
      s.add(
        `M${ax} ${ay - 4}h15v-6h2v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-2v-6h-15z`,
      );
    });
  }

  if (face.kind === 'jr-reserved-seat' || face.kind === 'jr-ltd-exp-reserved') {
    reservedRows();
  } else {
    fareRows();
  }

  function fareRows() {
    const via = recorded(face.via);
    if (via !== null && via.length > 0) {
      const value = `経由:${via.join('・')}`;
      field('via', value, (s) => {
        const separators = [...value].filter((c) => c === ':' || c === '・').length;
        const units = value.length - separators / 2;
        // Longer routes are condensed to the ticket's width; nothing is dropped.
        const pitch = Math.min(PITCH, (640 - X0) / units);
        let at = X0;
        for (const char of value) {
          const narrow = char === ':' || char === '・';
          const width = narrow ? pitch / 2 : pitch;
          if (char === '・') {
            s.rect(Math.round(at + width / 2) - 1, 200 + DY, 3, 3);
          } else {
            s.char(
              char,
              at,
              width,
              (narrow ? 207 : 209) + DY,
              narrow ? thinHalf : pitch < 17 ? scaled(text, pitch / PITCH, 1) : text,
            );
          }
          at += width;
        }
      });
    }
    const from = recorded(face.validFrom);
    const to = recorded(face.validTo);
    // Both days or nothing: half a period would read as a rule nobody recorded.
    if (from !== null && to !== null) {
      const day = (iso: string) => {
        const { m, d } = dateParts(iso);
        return `${padDay(m)}月${padDay(d)}日`;
      };
      const value = from === to ? `${day(from)}当日限り有効` : `${day(from)}から${day(to)}まで有効`;
      field('validity', value, (s) => {
        mixed(s, value, X0, 243 + DY);
      });
    }
    const stopover = stopoverLine(face);
    if (stopover !== null) {
      field('stopover', stopover, (s) => {
        s.run(stopover, n(1), PITCH, 272 + DY, text);
      });
    }
    amount(n(27), 243 + DY, 'right');
  }

  function reservedRows() {
    const date = recorded(face.travelDate);
    if (date !== null) {
      const { m, d } = dateParts(date);
      const value = `${padDay(m)}月${padDay(d)}日`;
      field('travelDate', value, (s) => {
        s.run(value.replace(/[月日]/g, ' '), X0, PITCH, 210 + DY, figure);
        s.run(value.replace(/[0-9]/g, ' '), X0, PITCH, 211 + DY, text);
      });
    }
    const departure = recorded(face.departureTime);
    if (departure !== null) {
      field('departureTime', `${departure}発`, (s) => {
        const at = figures(s, `(${departure}`, n(6.9), 210 + DY);
        s.char('発', at, PITCH, 209 + DY, text);
        s.char(')', at + PITCH, HALF, 210 + DY, figure);
      });
    }
    const arrival = recorded(face.arrivalTime);
    if (arrival !== null) {
      field('arrivalTime', `${arrival}着`, (s) => {
        s.char('(', n(15), HALF, 210 + DY, figure);
        s.run(arrival.padStart(5, ' '), n(15.5), HALF, 210 + DY, half);
        s.char('着', n(18), PITCH, 209 + DY, text);
        s.char(')', n(19), HALF, 210 + DY, figure);
      });
    }
    const train = recorded(face.trainName);
    if (train !== null) {
      field('train', train, (s) => {
        const pitch = Math.min(PITCH, (n(14.6) - X0) / train.length);
        let at = X0;
        for (const char of train) {
          const last = char === '号';
          if (isDigit(char)) {
            s.char(char, at, pitch, 245 + DY, digit);
          } else if (isLatin(char)) {
            s.char(char, at, pitch, 243 + DY, {
              ...figure,
              shape: (b) => stretch(b, 22, 37),
              uprights: 1,
            });
          } else {
            s.char(char, at, pitch, last ? 244 + DY : 243 + DY, last ? text : tall);
          }
          at += pitch;
        }
      });
    }
    const car = recorded(face.car);
    if (car !== null) {
      field('car', `${car}号車`, (s) => {
        mixed(s, `${car.padStart(1)}号車`, n(16 - car.length), 243 + DY);
      });
    }
    const seat = recorded(face.seat);
    if (seat !== null) {
      const match = /^(\d{1,2})([A-Z])$/.exec(seat);
      const value = match === null ? `${seat}番` : `${match[1]}番${match[2]}席`;
      field('seat', value, (s) => {
        let at = n(18 + (match?.[1]?.length === 1 ? 1 : 0));
        for (const char of value) {
          const large = /[0-9A-Z]/.test(char);
          const letter = /[A-Z]/.test(char);
          s.char(
            char,
            at,
            PITCH,
            large ? 243 + DY : 241 + DY,
            letter ? scaled(digit, 0.8, 1) : large ? digit : text,
          );
          at += PITCH;
        }
      });
    }
    if (recorded(face.smokingRule) === 'non-smoking') {
      field('smoking', '禁煙', (s) => {
        s.raw(noSmokingSign(577, 226 + DY));
      });
    }
    amount(X0, 282 + DY, 'left');
  }

  function amount(edge: number, baseline: number, side: 'left' | 'right') {
    const value = recorded(face.amountYen);
    if (value === null) {
      return;
    }
    const grouped = groupYen(value);
    field('amount', `¥${grouped}`, (s) => {
      let at = side === 'left' ? edge : edge - (grouped.length + 1) * PITCH;
      s.char('¥', at, PITCH, baseline, { set: glyphs.yen });
      for (const char of grouped) {
        at += PITCH;
        s.char(char, at, PITCH, baseline - (char === ',' ? 2 : 0), char === ',' ? figure : digit);
      }
    });
  }

  if (recorded(face.discount) === 'student') {
    field('discount', '証明書 学割 を携帯して下さい', (s) => {
      const bold: CharStyle = { ...scaled({ set: glyphs.wide }, 1, 1.18), uprights: 2 };
      s.run('証明書', 470 + DX, 22.9, 340 + DY, bold);
      s.frame(552 + DX, 317 + DY, 69, 28, 3, 1);
      s.run('学割', 557 + DX, 29, 340 + DY, bold);
      let at = 466 + DX;
      for (const char of 'を携帯して下さい') {
        s.char(char, at, 19.7, 370 + DY, char === 'を' ? { ...bold, uprights: 1 } : bold);
        at += char === '携' || char === '帯' ? 23 : 19.2;
      }
    });
  }

  if (recorded(face.rebooked) === true) {
    field('rebooked', '乗変', (s) => {
      s.frame(573, 314 + DY, 45, 33, 2, 2);
      s.run('乗変', 575, 20.5, 340 + DY, scaled(text, 1, 1.12));
    });
  }

  const issues = recorded(face.issues) ?? [];
  const sideCode = issues[0]?.sideCode ?? null;
  issues.forEach((issue, index) => {
    const last = index === issues.length - 1;
    const label = [
      issue.issuedOn,
      last ? null : issue.office,
      issue.machineCode,
      issue.serial,
      issue.controlCode,
      issue.sideCode,
    ]
      .filter((part) => part !== null)
      .join(' ');
    field('issue', label, (s) => {
      if (issues.length === 1) {
        singleIssue(s, issue);
      } else {
        collectedIssue(s, issue, last);
      }
      if (index === 0 && sideCode !== null) {
        s.run(sideCode, n(23.8), PITCH, 206 + DY, figure);
      }
    });
  });

  const mark = new Strip(INK);
  const markX = issues.length === 2 ? 239 + DX + 5.2 * PITCH : n(8.8);
  const markY = (issues.length === 2 ? 431 : 369) + DY;
  const suffix = issues.length === 2 ? '' : '発行';
  // Latin letters at half width, like the date beside them: the name has to fit the row.
  const latin = MUSEUM_MARK.replace(/[^A-Z]/g, '');
  const kanjiX = mark.run(latin, markX, HALF, markY, half);
  mark.run(`${MUSEUM_MARK.slice(latin.length)}${suffix}`, kanjiX + 2, PITCH, markY + 1, text);

  function issueDate(iso: string): string {
    const { y, m, d } = dateParts(iso);
    const two = (v: number) => (v < 10 ? `-${v}` : String(v));
    return `${y}.${two(m)}.${two(d)}`;
  }

  function singleIssue(s: Strip, issue: PrintedTicketIssue) {
    if (issue.issuedOn !== null) {
      s.run(issueDate(issue.issuedOn), X0 - 1, HALF, 369 + DY, half);
    }
    s.run(issue.serial, X0, PITCH, 401 + DY, figure);
    let at = n(8.8);
    if (issue.machineCode !== null) {
      at = figures(s, issue.machineCode, at, 401 + DY);
    }
    if (issue.controlCode !== null) {
      s.run(issue.controlCode, at, PITCH, 401 + DY, figure);
    }
  }

  /** Small figures on the full pitch, brackets on half of it. */
  function figures(s: Strip, value: string, x: number, baseline: number): number {
    let at = x;
    for (const char of value) {
      const typed = isDigit(char) || isLatin(char);
      const cell = isHalfWide(char) ? HALF : PITCH;
      s.char(char, at, cell, typed ? baseline : baseline + 1, typed ? figure : text);
      at += cell;
    }
    return at;
  }

  /** Upper line: reservation centre. Lower line: the station where it was collected. */
  function collectedIssue(s: Strip, issue: PrintedTicketIssue, lower: boolean) {
    const baseline = (lower ? 431 : 406) + DY;
    const start = lower ? 239 + DX : X0;
    if (issue.issuedOn !== null) {
      s.run(issueDate(issue.issuedOn), start, HALF, baseline, half);
    }
    if (!lower) {
      const at = figures(s, issue.office, X0 + 5 * PITCH, baseline);
      figures(s, issue.machineCode ?? '', at, baseline);
    }
    s.run(issue.serial, lower ? 527 + DX : 443 + DX, HALF, baseline, half);
    if (issue.controlCode !== null) {
      s.run(issue.controlCode, 361 + DX, HALF, 366 + DY, half);
    }
  }

  return {
    ...marsStock(uid),
    fields: out.join('') + museumMark(mark, `${MUSEUM_MARK}${suffix}`),
  };
}

/** The green 85 mm stock. */
export function marsStock(uid: string): { readonly defs: string; readonly ground: string } {
  const ground = `sk-mars-${uid}`;
  return {
    defs: marsGround(ground, '#e6efe8', '#a3cfc5'),
    ground: `<rect width="680" height="460" fill="#c9e0d8"/><rect width="680" height="460" fill="url(#${ground})" opacity="0.8"/><rect y="${BAND.top}" width="680" height="${BAND.height}" fill="#a2d2c5"/><rect y="${BAND.top}" width="680" height="${BAND.height}" fill="url(#${ground})" opacity="0.14"/>${jrLetters()}`,
  };
}

/** C制 in a box of 66 × 31 dots. */
export function smallCardMark(s: Strip, x: number, y: number, glyphs: MarsGlyphs): void {
  s.frame(x, y, 66, 31, 3, 2);
  s.char('C', x + 7, 22, y + 27, {
    set: glyphs.mark,
    shape: (b) => reduce(b, 25, 25, 0.2),
    uprights: 1,
  });
  s.char('制', x + 33, 30, y + 25, {
    set: glyphs.station,
    shape: (b) => reduce(b, 31, 26, 0.24),
  });
}

/** Name field of six cells: the mark in the first, the name in the other five. */
function endpoint(
  s: Strip,
  value: PrintedTicketEndpoint,
  x: number,
  station: CharStyle,
  text: CharStyle,
  figure: CharStyle,
): void {
  const baseline = 177 + DY;
  const chars = [...value.name];
  let first = 1;
  let last = 4;
  if (value.areaMark !== null) {
    areaMark(s, value.areaMark, x + 4, 134 + DY, station);
  }
  if (value.lineHint !== null) {
    const hint: CharStyle = {
      ...text,
      shape: (b) => stretch(b, b.width, Math.round(b.height * 1.25)),
    };
    const bracket: CharStyle = { ...figure, shape: (b) => stretch(b, b.width, 36) };
    s.char('(', x + 22, HALF, 174 + DY, bracket);
    [...value.lineHint].forEach((char, i) => {
      s.char(char, x + 33 + i * PITCH, PITCH, 176 + DY, hint);
    });
    s.char(')', x + 33 + [...value.lineHint].length * PITCH, HALF, 174 + DY, bracket);
    first = 2.6;
    last = 4.6;
  }
  if (chars.length >= 5 || value.areaMark !== null) {
    last = Math.max(last, Math.min(5, chars.length));
  }
  const room = (last - first) * STATION_PITCH;
  const pitch = chars.length > 1 ? room / (chars.length - 1) : 0;
  const start = chars.length > 1 ? first : (first + last) / 2;
  const narrow = pitch > 0 && pitch < 36 ? pitch / 38 : 1;
  const style: CharStyle =
    narrow === 1
      ? station
      : { ...station, shape: (b) => stretch(b, Math.round(b.width * narrow), b.height) };
  chars.forEach((char, i) => {
    s.char(char, x + start * STATION_PITCH + i * pitch, STATION_PITCH * 0.94, baseline, style);
  });
}

/** Half-width figures show a notched left edge inside their narrow counters. */
function serrate(source: Bitmap): Bitmap {
  const { width, height } = source;
  const dots = source.dots.slice();
  for (let y = 1; y < height; y += 2) {
    let x = 0;
    while (x < width && source.dots[y * width + x] === 0) {
      x += 1;
    }
    while (x < width && source.dots[y * width + x] === 1) {
      x += 1;
    }
    const gap = source.dots.subarray(y * width + x, (y + 1) * width).indexOf(1);
    if (gap >= 3) {
      dots[y * width + x] = 1;
    }
  }
  return { width, height, dots };
}

/** The inked part of a glyph without its margins. */
function trim(source: Bitmap): Bitmap {
  let [left, top, right, bottom] = [source.width, source.height, 0, 0];
  source.dots.forEach((dot, i) => {
    if (dot === 1) {
      left = Math.min(left, i % source.width);
      right = Math.max(right, i % source.width);
      top = Math.min(top, Math.floor(i / source.width));
      bottom = Math.max(bottom, Math.floor(i / source.width));
    }
  });
  if (right < left) {
    return source;
  }
  const width = right - left + 1;
  const height = bottom - top + 1;
  const dots = new Uint8Array(width * height);
  dots.forEach((_, i) => {
    dots[i] = source.dots[(top + Math.floor(i / width)) * source.width + left + (i % width)] ?? 0;
  });
  return { width, height, dots };
}

/** Fare zone character, white on black. */
function areaMark(s: Strip, char: string, x: number, y: number, station: CharStyle): void {
  const w = 33;
  const h = 47;
  const glyph = station.set.glyph(char);
  if (glyph === null) {
    s.rect(x, y, w, h);
    return;
  }
  // A black plate with the character cut out of it. The character's own frame reaches the
  // edge, so the plate shows as a black border, a white frame and a black core.
  const inner = reduce(trim(glyph), w - 6, h - 6, 0.1);
  const dots = new Uint8Array(w * h);
  for (let ty = 0; ty < h; ty += 1) {
    for (let tx = 0; tx < w; tx += 1) {
      const gx = tx - 3;
      const gy = ty - 3;
      const set =
        gx >= 0 && gy >= 0 && gx < inner.width && gy < inner.height
          ? inner.dots[gy * inner.width + gx]
          : 0;
      dots[ty * w + tx] = set === 1 ? 0 : 1;
    }
  }
  s.char(char, x, w, y + h, {
    set: { ...station.set, baseline: h, height: h, glyph: () => ({ width: w, height: h, dots }) },
  });
}

/** SENKIRO's own drawing of a no-smoking sign. */
function noSmokingSign(cx: number, cy: number): string {
  return `<g transform="translate(${cx} ${cy})" fill="none" stroke="${INK}" stroke-width="2.6"><ellipse rx="19.5" ry="14.2" stroke-width="3.2"/><path d="M-8 -13L6 13"/><path d="M-13 1.5H0M-13 4.5H1M4 1.5H12M5 4.5H12" stroke-width="1.6"/><path d="M1 -8q3 -1 4 2t4 3M6 -10q3 0 3.500 3t4 3M4 -4q2 0 3 2" stroke-width="1.5"/></g>`;
}
