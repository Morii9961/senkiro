import type { PrintedTicketFace } from '@senkiro/contracts';
import { MUSEUM_MARK } from '../guard.ts';
import { type Bitmap, reduce, stretch } from './glyphs.ts';
import { type MarsGlyphs, marsStock, smallCardMark } from './jr-mars.ts';
import { type CharStyle, dateParts, museumMark, recorded, Strip } from './press.ts';

const INK = '#231a1c';
const PITCH = 21.4;
const HALF = PITCH / 2;
const CELLS = 18;

/** Widths the ticket gives a character: brackets take half a cell. */
const cellOf = (char: string) => (char === '（' || char === '）' ? 0.5 : 1);
const PLAIN: Readonly<Record<string, string>> = { '（': '(', '）': ')' };
/** Full-width letters and figures are printed with the figures of the machine. */
const plain = (char: string) =>
  PLAIN[char] ??
  (/[Ａ-Ｚ０-９]/.test(char) ? String.fromCharCode(char.charCodeAt(0) - 0xfee0) : char);

/** Breaks a condition into printed lines; the ring in front takes the first cell. */
export function remarkLines(text: string): readonly string[] {
  const chars = [...`◦${text}`];
  const lines: string[] = [];
  for (let i = 0; i < chars.length; i += CELLS) {
    lines.push(chars.slice(i, i + CELLS).join(''));
  }
  return lines;
}

/**
 * JR pass on the 85 mm stock, measured on Morii's 2026 Hokkaido & East Japan Pass (P4-S12-B).
 * The punch hole and the station stamps of the used ticket are not part of its print.
 */
export function drawJrPassFace(face: PrintedTicketFace, glyphs: MarsGlyphs, uid: string) {
  const text: CharStyle = { set: glyphs.text, uprights: 1 };
  const figure: CharStyle = { set: glyphs.figure };
  const digit: CharStyle = { set: glyphs.large };
  const half: CharStyle = { set: glyphs.half };
  const out: string[] = [];
  const field = (name: Parameters<Strip['field']>[0], label: string, draw: (s: Strip) => void) => {
    const strip = new Strip(INK);
    draw(strip);
    out.push(strip.field(name, label));
  };
  /** One line on the machine's pitch, condensed when it would run past `limit`. */
  const line = (
    s: Strip,
    value: string,
    x: number,
    baseline: number,
    limit: number,
    height = 1,
    numbers = figure,
  ) => {
    const cells = [...value].reduce((sum, char) => sum + cellOf(char), 0);
    const pitch = Math.min(PITCH, limit / cells);
    const squeeze = pitch / PITCH;
    const shape = (b: Bitmap) =>
      stretch(b, Math.max(6, Math.round(b.width * squeeze)), Math.round(b.height * height));
    let at = x;
    for (const char of value) {
      const width = cellOf(char) * pitch;
      const typed = plain(char);
      if (char === '◦') {
        ring(s, at + 7, baseline - 8);
      } else if (typed !== char || /[0-9A-Z-]/.test(char)) {
        s.char(typed, at, width, baseline, { ...(/\d/.test(typed) ? numbers : figure), shape });
      } else {
        s.char(char, at, width, baseline, { ...text, shape });
      }
      at += width;
    }
  };

  field('title', '正', (s) => {
    s.raw(`<circle cx="82" cy="79" r="28.5" fill="none" stroke="${INK}" stroke-width="2.2"/>`);
    s.char('正', 62, 40, 95, { set: glyphs.station, shape: (b) => reduce(b, 40, 40, 0.42) });
  });
  const product = recorded(face.product);
  if (product !== null) {
    const label = [product.name, product.subtitle].filter((v) => v !== null).join(' ');
    field('product', label, (s) => {
      line(s, product.name, 139, 79, 500, 1.35);
      if (product.subtitle !== null) {
        const cells = [...product.subtitle].reduce((sum, char) => sum + cellOf(char), 0);
        const width = Math.min(cells * PITCH, 380);
        line(s, product.subtitle, 313 - width / 2, 111, 380);
      }
    });
  }
  const coverage = recorded(face.coverage);
  if (coverage !== null) {
    field('coverage', coverage.join('・'), (s) => {
      // Two rows on the ticket; more are set closer in the same space.
      const rows = Math.max(2, coverage.length);
      const step = 62 / rows;
      const height = Math.min(34, Math.round(step + 3));
      coverage.forEach((name, i) => {
        const pitch = Math.min(31.6, 350 / name.length);
        s.run(name, 102, pitch, 143 - 31 + step * (i + 1), {
          set: glyphs.station,
          shape: (b) => reduce(b, Math.min(33, Math.round(pitch) + 1), height, 0.4),
        });
      });
    });
  }
  const from = recorded(face.validFrom);
  const to = recorded(face.validTo);
  const day = (iso: string) => {
    const { m, d } = dateParts(iso);
    const two = (value: number) => (value < 10 ? `-${value}` : String(value));
    return `${two(m)}月${two(d)}日`;
  };
  // Both days or nothing: half a period would read as a rule nobody recorded.
  if (from !== null && to !== null) {
    field('validity', `${day(from)}から${day(to)}有効`, (s) => {
      line(s, `${day(from)}から`, 427, 206, 200, 1, digit);
      line(s, `${day(to)}有効`, 427, 238, 200, 1, digit);
    });
  }
  const price = recorded(face.amountYen);
  if (price !== null) {
    field('amount', `¥${price}`, (s) => {
      s.char('¥', 445, PITCH, 270, { set: glyphs.yen });
      s.run(String(price), 445 + PITCH, PITCH, 270, digit);
    });
  }
  if (recorded(face.cardPurchase) === true) {
    field('cardPurchase', 'C制', (s) => {
      smallCardMark(s, 487, 274, glyphs);
    });
  }
  const remarks = recorded(face.remarks);
  if (remarks !== null) {
    field('remarks', remarks.join(' '), (s) => {
      const lines = remarks.flatMap(remarkLines);
      const step = Math.min(32.5, 130 / Math.max(1, lines.length - 1));
      const tall = Math.min(1, step / 26);
      lines.forEach((value, i) => {
        line(s, value, 29, 236 + i * step, 380, tall);
      });
    });
  }
  const issue = recorded(face.issues)?.[0] ?? null;
  if (issue !== null) {
    const parts = [
      issue.issuedOn,
      issue.machineCode,
      issue.serial,
      issue.controlCode,
      issue.sideCode,
    ];
    field('issue', parts.filter((v) => v !== null).join(' '), (s) => {
      // The rule between the conditions and the period.
      s.rect(419, 178, 1, 224);
      if (issue.issuedOn !== null) {
        const { y, m, d } = dateParts(issue.issuedOn);
        const two = (value: number) => (value < 10 ? `-${value}` : String(value));
        s.run(`${y}.${two(m)}.${two(d)}`, 20, HALF, 397, half);
      }
      if (issue.machineCode !== null) {
        let at = 326;
        for (const char of issue.machineCode) {
          const cell = char === '(' || char === ')' ? HALF : PITCH;
          s.char(char, at, cell, 397, /[0-9()-]/.test(char) ? figure : text);
          at += cell;
        }
      }
      s.run(issue.serial, 424, HALF, 399, half);
      if (issue.sideCode !== null) {
        s.run(issue.sideCode, 519, PITCH, 398, figure);
      }
      if (issue.controlCode !== null) {
        s.run(issue.controlCode, 564, HALF, 303, half);
      }
    });
  }

  const mark = new Strip(INK);
  const letters = MUSEUM_MARK.replace(/[^A-Z]/g, '');
  const at = mark.run(letters, 130, HALF, 397, half);
  mark.run(MUSEUM_MARK.slice(letters.length), at + 1, PITCH, 398, text);
  return { ...marsStock(uid), fields: out.join('') + museumMark(mark, MUSEUM_MARK) };
}

/** The small ring in front of a condition. */
function ring(s: Strip, x: number, y: number): void {
  const left = Math.round(x);
  const top = Math.round(y);
  s.add(
    `M${left + 2} ${top}h3v1h-3zM${left + 2} ${top + 6}h3v1h-3zM${left} ${top + 2}h1v3h-1zM${left + 6} ${top + 2}h1v3h-1zM${left + 1} ${top + 1}h1v1h-1zM${left + 5} ${top + 1}h1v1h-1zM${left + 1} ${top + 5}h1v1h-1zM${left + 5} ${top + 5}h1v1h-1z`,
  );
}
