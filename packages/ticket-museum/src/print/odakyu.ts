import type { PrintedTicketEndpoint, PrintedTicketFace } from '@senkiro/contracts';
import { type Bitmap, type GlyphSet, reduce } from './glyphs.ts';
import { waveGround } from './ground.ts';
import { type CharStyle, dateParts, recorded, Strip } from './press.ts';

/** The two middle sizes hold only common characters; others are reduced from the station size. */
function withFallback(set: GlyphSet, larger: GlyphSet): GlyphSet {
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

/**
 * Odakyu limited express ticket, measured on one real ticket (P4-S12-B). Only its upper
 * 40 mm is visible on the photograph, so nothing is printed below that line except the
 * SENKIRO watermark.
 */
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

const INK = '#2b2a28';
const LATIN_PITCH = 15.8;

export function drawOdakyuFace(
  face: PrintedTicketFace,
  glyphs: SquareGlyphs,
  uid: string,
): { readonly defs: string; readonly ground: string; readonly fields: string } {
  const sized = (width: number, height: number, threshold: number): CharStyle => ({
    set: glyphs.station,
    shape: (b: Bitmap) => reduce(b, width, height, threshold),
  });
  const station: CharStyle = { set: glyphs.station };
  const medium: CharStyle = { set: withFallback(glyphs.medium, glyphs.station) };
  const company: CharStyle = { set: withFallback(glyphs.company, glyphs.station) };
  const small: CharStyle = { set: glyphs.small };
  const tall: CharStyle = { set: glyphs.tall };
  const latin: CharStyle = { set: glyphs.latin };
  const out: string[] = [];
  const field = (name: Parameters<Strip['field']>[0], label: string, draw: (s: Strip) => void) => {
    const strip = new Strip(INK);
    draw(strip);
    out.push(strip.field(name, label));
  };

  const carrier = recorded(face.carrierLabel);
  if (carrier !== null) {
    field('carrier', carrier, (s) => {
      s.run(carrier, 28, 22.2, 47, company);
    });
  }
  const issue = recorded(face.issues)?.[0] ?? null;
  if (issue !== null) {
    field('issue', issue.serial, (s) => {
      s.run(issue.serial, 640 - issue.serial.length * 14.6, 14.6, 50, { set: glyphs.serial });
    });
  }
  field('title', '特別急行券 Ltd. Express Ticket', (s) => {
    roman(s, 'Ltd', 199, 15.6, 83);
    s.char('.', 243, 8, 83, latin);
    roman(s, 'Express Ticket', 261, 15.6, 83);
    s.run('特別急行券', 262, 31, 118, medium);
  });

  const origin = recorded(face.origin);
  const destination = recorded(face.destination);
  if (origin !== null || destination !== null) {
    field('route', `${origin?.name ?? ''} → ${destination?.name ?? ''}`, (s) => {
      if (origin !== null) {
        endpoint(s, origin, 31);
      }
      if (destination !== null) {
        endpoint(s, destination, 371);
      }
      let arrow = '';
      for (let row = 0; row < 34; row += 1) {
        const width = Math.round(22 * (1 - Math.abs(row - 16.5) / 17));
        arrow += width > 0 ? `M321 ${169 + row}h${width}v1h-${width}z` : '';
      }
      s.add(arrow);
    });
  }

  /** Latin text; the hyphen is as wide as a letter on the real ticket. */
  function roman(s: Strip, value: string, x: number, pitch: number, baseline: number) {
    [...value].forEach((char, i) => {
      s.char(char, x + i * pitch, pitch, baseline, char === '-' ? { set: glyphs.serial } : latin);
    });
  }

  function endpoint(s: Strip, value: PrintedTicketEndpoint, x: number) {
    if (value.roman !== null) {
      const pitch = Math.min(LATIN_PITCH, 278 / value.roman.length);
      roman(s, value.roman, x - 3, pitch, 146);
    }
    const chars = [...value.name];
    const span = 217;
    const step = chars.length > 1 ? span / (chars.length - 1) : 0;
    const width = step > 0 && step < 50 ? Math.max(20, Math.floor(step)) : 54;
    const style = width === 54 ? station : sized(width, 56, 0.45);
    chars.forEach((char, i) => {
      s.char(char, x + (chars.length > 1 ? i * step : span / 2), 48, 198, style);
    });
  }

  const base = 255;
  const date = recorded(face.travelDate);
  if (date !== null) {
    const { y, m, d } = dateParts(date);
    const two = (value: number) => String(value).padStart(2, ' ');
    const value = `${String(y % 100).padStart(2, '0')}.${two(m)}.${two(d)}`;
    field('travelDate', `Date ${value}`, (s) => {
      s.run('Date', 23, LATIN_PITCH, base, latin);
      [...value].forEach((char, i) => {
        s.char(char, 89 + i * 21.4 - (char === '.' ? 5 : 0), 21.4, base, tall);
      });
    });
  }
  const departure = recorded(face.departureTime);
  if (departure !== null) {
    field('departureTime', `Dep. ${departure}発`, (s) => {
      s.run('Dep', 271, LATIN_PITCH, base, latin);
      s.char('.', 316, 8, base, latin);
      s.run(departure.padStart(5, ' '), 323, 20.4, base, tall);
      s.char('発', 431, 20, 253, small);
    });
  }
  const arrival = recorded(face.arrivalTime);
  if (arrival !== null) {
    field('arrivalTime', `Arr. ${arrival}着`, (s) => {
      s.char('(', 458, 10, base, latin);
      s.run('Arr', 467, LATIN_PITCH, base, latin);
      s.char('.', 513, 8, base, latin);
      s.run(arrival.padStart(5, ' '), 521, 16.6, base, { set: glyphs.digit });
      s.char('着', 609, 22, 253, small);
      s.char(')', 631, 15, base, latin);
    });
  }

  const train = recorded(face.trainName);
  if (train !== null) {
    field('train', train, (s) => {
      const pitch = Math.min(27, 240 / train.length);
      s.run(train, 30, pitch, 312, pitch < 27 ? sized(Math.floor(pitch) + 4, 37, 0.45) : medium);
    });
  }
  const vehicle = recorded(face.vehicleLabel);
  if (vehicle !== null) {
    field('vehicle', vehicle, (s) => {
      s.run(`(${vehicle})`, 279, 15.4, 316, latin);
    });
  }
  const car = recorded(face.car);
  if (car !== null) {
    field('car', `${car}号車`, (s) => {
      s.run('Car', 457, LATIN_PITCH, 292, latin);
      s.run('号車', 456, 21, 316, small);
      s.run(car.padStart(2, ' '), 412, 20.4, 316, tall);
    });
  }
  const seat = recorded(face.seat);
  if (seat !== null) {
    field('seat', `${seat}番`, (s) => {
      s.run('Seat', 582, LATIN_PITCH, 292, latin);
      s.char('番', 615, 21, 316, small);
      const wide = seat.length > 3 ? 64 / seat.length : 20.4;
      s.run(
        seat,
        578 - wide * seat.length,
        wide,
        316,
        seat.length > 3 ? { set: glyphs.serial } : tall,
      );
    });
  }

  const ground = `sk-wave-${uid}`;
  return {
    defs: waveGround(ground, '#d99a9c', '#d5ead2'),
    ground: `<rect width="680" height="460" fill="#f3efe6"/><rect width="680" height="460" fill="url(#${ground})"/>`,
    fields: out.join(''),
  };
}

export const ODAKYU_WATERMARK = { x: 60, y: 392, size: 38, width: 560, ink: '#7d2f34' } as const;
