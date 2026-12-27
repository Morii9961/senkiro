import { isSkId } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { getRollingStockById } from '../src/catalog-entry.ts';
import * as packageRoot from '../src/index.ts';
import {
  type CarLayout,
  countSeats,
  getSeatLayoutBook,
  SEAT_LAYOUT_BOOKS,
  type SeatLayoutBook,
  validateCarLayout,
  validateSeatLayoutBook,
} from '../src/seat-layout/index.ts';

function bookOf(vehicleId: string): SeatLayoutBook {
  const book = getSeatLayoutBook(vehicleId);
  if (!book) {
    throw new Error(`no seat layout for ${vehicleId}`);
  }
  return book;
}

function layoutOf(book: SeatLayoutBook, id: string): CarLayout {
  const layout = book.layouts.find((entry) => entry.id === id);
  if (!layout) {
    throw new Error(`no layout ${id}`);
  }
  return layout;
}

/** Seats per car in formation order; `null` for a missing car. */
function seatsByCar(book: SeatLayoutBook, formationIndex = 0): (number | null)[] {
  return (book.formations[formationIndex]?.cars ?? []).map((entry) =>
    entry.layoutId === null ? null : countSeats(layoutOf(book, entry.layoutId)),
  );
}

/** Owned by Claude lane P4-S8 (do not register in catalog.ts from P4-S5-G). */
const CATALOG_PENDING_IDS: ReadonlySet<string> = new Set([
  'sk:vehicle:jp:jr-east-e235-1000',
  'sk:vehicle:jp:jr-east-e233-0',
  'sk:vehicle:jp:jr-east-e233-3000',
  'sk:vehicle:jp:jr-east-e259',
]);

describe('seat layout books', () => {
  it.each(SEAT_LAYOUT_BOOKS.map((book) => [book.vehicleId, book] as const))(
    '%s passes every rule',
    (vehicleId, book) => {
      expect(validateSeatLayoutBook(book)).toEqual([]);
      expect(isSkId(vehicleId, 'vehicle')).toBe(true);
      if (!CATALOG_PENDING_IDS.has(vehicleId)) {
        expect(getRollingStockById(vehicleId)).not.toBeNull();
      }
    },
  );

  it('gives every text in Chinese, Japanese and English', () => {
    const incomplete: string[] = [];
    const visit = (value: unknown, path: string) => {
      if (Array.isArray(value)) {
        for (const [index, entry] of value.entries()) {
          visit(entry, `${path}[${index}]`);
        }
      } else if (value && typeof value === 'object') {
        if ('ja_kana' in value) {
          const names = value as Record<string, string | null>;
          if (!names.zh || !names.ja || !names.en) {
            incomplete.push(path);
          }
          return;
        }
        for (const [key, entry] of Object.entries(value)) {
          visit(entry, `${path}.${key}`);
        }
      }
    };
    for (const book of SEAT_LAYOUT_BOOKS) {
      visit(book, book.vehicleId);
    }
    expect(incomplete).toEqual([]);
  });

  it('stays out of the package root', () => {
    expect(Object.keys(packageRoot).filter((name) => /seat/i.test(name))).toEqual([]);
  });

  it('returns null for a vehicle without a layout', () => {
    expect(getSeatLayoutBook('sk:vehicle:jp:jr-west-321')).toBeNull();
  });
});

describe('E235-0', () => {
  const book = bookOf('sk:vehicle:jp:jr-east-e235-0');

  it('matches the published seats of all 11 cars', () => {
    expect(seatsByCar(book)).toEqual([39, 51, 51, 51, 51, 51, 51, 51, 51, 48, 39]);
  });

  it('has nine priority seats per intermediate car and no invented seat numbers', () => {
    const middle = layoutOf(book, 'e235-middle');
    expect(middle.seats.filter((seat) => seat.priority)).toHaveLength(9);
    expect(book.layouts.flatMap((layout) => layout.seats).every((s) => s.seatNo === null)).toBe(
      true,
    );
  });

  it('puts the free space at the car 11 end, except in car 11', () => {
    const freeSpaceIsRight = (id: string) => {
      const layout = layoutOf(book, id);
      const space = layout.areas.find((item) => item.kind === 'free-space');
      return (space?.x ?? 0) > layout.lengthMm / 2;
    };
    expect(freeSpaceIsRight('e235-lead-car1')).toBe(true);
    expect(freeSpaceIsRight('e235-middle')).toBe(true);
    expect(freeSpaceIsRight('e235-saha-4600')).toBe(true);
    expect(freeSpaceIsRight('e235-lead-car11')).toBe(false);
  });
});

describe('N700S', () => {
  const book = bookOf('sk:vehicle:jp:shinkansen-n700s');

  it('matches the capacity table except the five seats removed in car 7', () => {
    expect(seatsByCar(book)).toEqual([
      65, 100, 85, 100, 90, 100, 70, 68, 64, 68, 63, 100, 90, 100, 80, 75,
    ]);
    expect(layoutOf(book, 'n700s-car7').capacity.difference).toMatchObject({
      published: 75,
      drawn: 70,
    });
  });

  it('carries the official numbers, with row 1 at the Hakata end', () => {
    const seats = layoutOf(book, 'n700s-car3').seats;
    const at = (seatNo: string) => seats.find((seat) => seat.seatNo === seatNo);
    expect(at('1A')?.x).toBeLessThan(at('17A')?.x ?? 0);
    expect(at('1E')?.y).toBeLessThan(at('1A')?.y ?? 0);
    expect(at('18A')).toBeUndefined();
  });

  it('keeps the numbered wheelchair spaces of the later car 11 apart from the seats', () => {
    const later = layoutOf(book, 'n700s-car11-6spaces');
    expect(countSeats(later)).toBe(56);
    expect(later.areas.flatMap((item) => item.seatNo ?? [])).toEqual(['11E', '12E', '13E']);
    expect(later.areas.filter((item) => item.kind === 'wheelchair-space')).toHaveLength(6);
  });
});

describe('validation rules', () => {
  const book = bookOf('sk:vehicle:jp:jr-east-e235-0');
  const base = layoutOf(book, 'e235-middle');
  const codes = (layout: CarLayout) => new Set(validateCarLayout(layout).map((item) => item.code));
  const moveFirst = (change: Partial<CarLayout['seats'][number]>): CarLayout => ({
    ...base,
    seats: base.seats.map((seat, index) => (index === 0 ? { ...seat, ...change } : seat)),
  });

  it('reports overlapping seats', () => {
    expect(codes(moveFirst({ x: base.seats[1]?.x ?? 0 }))).toContain('seat-overlap');
  });

  it('reports seats outside the body, including beside a tapered nose', () => {
    expect(codes(moveFirst({ x: -10 }))).toContain('outside-body');
    expect(codes(moveFirst({ y: -10 }))).toContain('outside-body');
    const nose = { kind: 'cab', taperMm: 4000, tipWidthMm: 1000 } as const;
    expect(codes({ ...base, leftEnd: nose })).toContain('outside-body');
  });

  it('reports seats in front of a door, in the aisle or in an area', () => {
    expect(codes(moveFirst({ x: base.doors[0]?.x ?? 0 }))).toContain('blocks-door');
    expect(codes(moveFirst({ y: 1000 }))).toContain('blocks-aisle');
    expect(codes(moveFirst({ x: base.areas[0]?.x ?? 0 }))).toContain('seat-in-area');
  });

  it('reports a count that differs from the published one without an explanation', () => {
    const short = { ...base, seats: base.seats.slice(1) };
    expect(codes(short)).toContain('capacity-mismatch');
    const reason = base.names;
    const explained = (drawn: number): CarLayout => ({
      ...short,
      capacity: { ...short.capacity, difference: { published: 51, drawn, reason } },
    });
    expect(validateCarLayout(explained(50))).toEqual([]);
    expect(codes(explained(49))).toContain('capacity-note-stale');
  });

  it('rejects seat numbers that no operator published', () => {
    expect(codes(moveFirst({ seatNo: '1A' }))).toContain('numbering-mismatch');
  });

  it('reports unknown sources, unexplained missing cars and wrong totals', () => {
    const formation = book.formations[0];
    if (!formation) {
      throw new Error('no formation');
    }
    const [first, ...rest] = formation.cars;
    const broken: SeatLayoutBook = {
      ...book,
      sources: book.sources.slice(1),
      formations: [
        {
          ...formation,
          published: { seats: null, total: 1 },
        },
        {
          ...formation,
          id: 'with-gap',
          cars: [
            {
              carNo: first?.carNo ?? 1,
              modelCode: null,
              designations: [],
              alternates: [],
              layoutId: null,
              missing: { reason: base.names, checked: [] },
            },
            ...rest,
          ],
        },
      ],
    };
    const found = new Set(validateSeatLayoutBook(broken).map((item) => item.code));
    expect(found).toContain('source-missing');
    expect(found).toContain('missing-car-unexplained');
    expect(found).toContain('formation-total-mismatch');
  });
});

describe('223 series', () => {
  const book = bookOf('sk:vehicle:jp:jr-west-223');

  it('matches the published seats, and marks the rebuilt Hanwa toilet car as missing', () => {
    expect(book.formations.map((entry) => entry.id)).toEqual([
      '223-2000-8car',
      '223-2000-4car',
      '223-1000-aseat-4car',
      '223-0-4car',
      '223-2500-4car',
    ]);
    expect(seatsByCar(book, 0)).toEqual([48, 56, 56, 56, 56, 56, 56, 40]);
    expect(seatsByCar(book, 1)).toEqual([48, 56, 56, 40]);
    expect(seatsByCar(book, 2)).toEqual([48, 56, 56, 46]);
    expect(seatsByCar(book, 3)).toEqual([44, 52, 52, null]);
    expect(seatsByCar(book, 4)).toEqual([38, 46, 46, 30]);
  });
});

describe('225 series', () => {
  const book = bookOf('sk:vehicle:jp:jr-west-225');

  it('matches the published seats by car', () => {
    expect(seatsByCar(book, 0)).toEqual([44, 56, 56, 56, 56, 56, 56, 40]);
    expect(seatsByCar(book, 1)).toEqual([44, 52, 52, 52, 52, 52, 52, 40]);
    expect(seatsByCar(book, 2)).toEqual([44, 52, 52, 45]);
    expect(seatsByCar(book, 3)).toEqual([44, 56, 56, 56, 56, 40]);
    expect(seatsByCar(book, 4)).toEqual([34, 46, 46, 30]);
    expect(seatsByCar(book, 5)).toEqual([34, 46, 46, 46, 46, 30]);
  });

  it('puts the women-only car third from the Wakayama end of six-car Hanwa sets', () => {
    const womenOnly = book.formations.flatMap((entry) =>
      entry.cars
        .filter((item) => item.designations.some((use) => use.kind === 'women-only'))
        .map((item) => `${entry.id} ${item.carNo}`),
    );
    expect(womenOnly).toEqual(['225-5100-6car 3']);
  });

  it('gives no seat numbers where none were found', () => {
    expect(book.layouts.flatMap((layout) => layout.seats).every((s) => s.seatNo === null)).toBe(
      true,
    );
  });
});

describe('281 series', () => {
  const book = bookOf('sk:vehicle:jp:jr-west-281');

  it('matches the seats printed on the official map', () => {
    expect(seatsByCar(book)).toEqual([30, 48, 42, 48, 48, 32]);
  });

  it('has single seats for wheelchair users at the end of car 3', () => {
    const numbers = layoutOf(book, '281-car3')
      .seats.filter((seat) => seat.tags.includes('wheelchair-priority'))
      .map((seat) => seat.seatNo);
    expect(numbers).toEqual(['10D', '11D']);
  });
});

describe('Keihan 8000', () => {
  const book = bookOf('sk:vehicle:jp:keihan-8000');

  it('stays within the published 40 and 52 to 78 seats', () => {
    expect(seatsByCar(book)).toEqual([54, 58, 58, 78, 58, 40, 58, 52]);
  });

  it('spreads car 4 over the end, upper and lower decks', () => {
    const onDeck = (deck: string) =>
      layoutOf(book, 'keihan-8000-car4').seats.filter((seat) => seat.deck === deck).length;
    expect([onDeck('main'), onDeck('upper'), onDeck('lower')]).toEqual([18, 32, 28]);
  });

  it('says when car 1 is women-only', () => {
    const womenOnly = book.formations[0]?.cars[0]?.designations.find(
      (entry) => entry.kind === 'women-only',
    );
    expect(womenOnly?.condition?.zh).toContain('工作日');
  });
});

describe('Kintetsu 80000', () => {
  const book = bookOf('sk:vehicle:jp:kintetsu-80000');

  it('matches the published seats including Sa80300 (41 seats) in both formations', () => {
    expect(seatsByCar(book, 0)).toEqual([21, 52, 52, 41, 52, 21]);
    expect(seatsByCar(book, 1)).toEqual([21, 52, 52, 40, 48, 41, 52, 21]);
  });

  it('marks the wheelchair single seat and leaves numbering unset pending official screenshot verification', () => {
    const car = layoutOf(book, 'kintetsu-80000-wheelchair-41');
    expect(car.seats.filter((seat) => seat.tags.includes('wheelchair-priority'))).toHaveLength(1);
    expect(car.seats.every((seat) => seat.seatNo === null)).toBe(true);
    expect(car.areas.some((item) => item.kind === 'wheelchair-space')).toBe(true);
    expect(car.areas.some((item) => item.kind === 'accessible-toilet')).toBe(true);
  });
});

describe('JR West 323', () => {
  const book = bookOf('sk:vehicle:jp:jr-west-323');

  it('matches per-car seat counts with reduced bay seating in car 8', () => {
    expect(seatsByCar(book)).toEqual([43, 49, 49, 49, 49, 49, 49, 35]);
  });

  it('marks car 4 women-only all day and cars 2 and 7 mild cooling', () => {
    const cars = book.formations[0]?.cars ?? [];
    expect(
      cars[3]?.designations.some(
        (entry) => entry.kind === 'women-only' && entry.condition === null,
      ),
    ).toBe(true);
    expect(cars[1]?.designations.some((entry) => entry.kind === 'mild-cooling')).toBe(true);
    expect(cars[6]?.designations.some((entry) => entry.kind === 'mild-cooling')).toBe(true);
  });
});

describe('Hankyu 9300', () => {
  const book = bookOf('sk:vehicle:jp:hankyu-9300');

  it('covers both the original semi-cross set and the PRiVACE C#2359 set', () => {
    expect(seatsByCar(book, 0)).toEqual([43, 47, 47, 47, 47, 47, 47, 43]);
    expect(seatsByCar(book, 1)).toEqual([43, 47, 47, 40, 47, 47, 47, 43]);
  });

  it('tags PRiVACE 9A as wheelchair priority with official numbering', () => {
    const privace = layoutOf(book, 'hankyu-9300-privace-2359');
    expect(privace.evidence.numbering).toBe('official');
    expect(
      privace.seats
        .filter((seat) => seat.tags.includes('wheelchair-priority'))
        .map((s) => s.seatNo),
    ).toEqual(['9A']);
  });
});

describe('Hankyu 2300', () => {
  const book = bookOf('sk:vehicle:jp:hankyu-2300');

  it('matches per-car seat counts including car 4 PRiVACE (40 seats)', () => {
    expect(seatsByCar(book)).toEqual([37, 48, 48, 40, 48, 48, 48, 37]);
  });
});

describe('Hanshin 1000', () => {
  const book = bookOf('sk:vehicle:jp:hanshin-1000');

  it('covers the 6-car basic and 2-car annex formations', () => {
    expect(seatsByCar(book, 0)).toEqual([44, 50, 50, 50, 50, 44]);
    expect(seatsByCar(book, 1)).toEqual([44, 44]);
  });
});

describe('Osaka Metro 400', () => {
  const book = bookOf('sk:vehicle:jp:osaka-metro-400');

  it('draws 26 seats on lead cars with an explicit difference against published 27', () => {
    expect(seatsByCar(book)).toEqual([26, 39, 39, 27, 39, 26]);
    expect(layoutOf(book, 'om400-lead-car1').capacity.difference).toMatchObject({
      published: 27,
      drawn: 26,
    });
  });

  it('has 18 opposite-facing single fixed cross-seats in car 4 (408 form)', () => {
    const cross = layoutOf(book, 'om400-car4-cross').seats.filter(
      (seat) => seat.form === 'transverse-fixed',
    );
    expect(cross).toHaveLength(18);
    expect(cross.filter((seat) => seat.facing === 'left')).toHaveLength(9);
    expect(cross.filter((seat) => seat.facing === 'right')).toHaveLength(9);
  });
});

describe('Shinkansen E5 / H5', () => {
  const book = bookOf('sk:vehicle:jp:shinkansen-e5-h5');

  it('matches the 731-seat 10-car capacity including Green Car and Gran Class', () => {
    expect(seatsByCar(book)).toEqual([29, 100, 85, 100, 59, 100, 85, 100, 55, 18]);
    expect(layoutOf(book, 'e5h5-car9-green').seats.every((s) => s.seatClass === 'green')).toBe(
      true,
    );
    expect(layoutOf(book, 'e5h5-car10-gran').seats.every((s) => s.seatClass === 'premium')).toBe(
      true,
    );
  });
});

describe('JR Central 315', () => {
  const book = bookOf('sk:vehicle:jp:jr-central-315');

  it('matches 0-series 8-car and 3000-series 4-car published counts', () => {
    expect(seatsByCar(book, 0)).toEqual([44, 56, 56, 56, 56, 56, 56, 49]);
    expect(seatsByCar(book, 1)).toEqual([44, 56, 56, 49]);
  });

  it('marks car 2 mild cooling on the 8-car formation', () => {
    expect(
      book.formations[0]?.cars[1]?.designations.some((entry) => entry.kind === 'mild-cooling'),
    ).toBe(true);
  });
});

describe('Meitetsu 2000', () => {
  const book = bookOf('sk:vehicle:jp:meitetsu-2000');

  it('matches the 181-seat all-reserved formation with one wheelchair seat in car 2', () => {
    expect(seatsByCar(book)).toEqual([44, 45, 48, 44]);
    expect(
      layoutOf(book, 'meitetsu-2000-car2').seats.filter((seat) =>
        seat.tags.includes('wheelchair-priority'),
      ),
    ).toHaveLength(1);
  });
});

describe('JR Hokkaido 733-3000', () => {
  const book = bookOf('sk:vehicle:jp:jr-hokkaido-733-3000');

  it('matches per-car seat counts including car 4 u-seat (43 seats)', () => {
    expect(seatsByCar(book)).toEqual([46, 52, 48, 43, 52, 47]);
  });
});

describe('Hakodate City Tram 9600', () => {
  const book = bookOf('sk:vehicle:jp:hakodate-9600');

  it('splits the 31 published seats across articulated sections A (16) and B (15)', () => {
    expect(seatsByCar(book)).toEqual([16, 15]);
  });
});

describe('JR East double-deck Green series (E235-1000, E233-0, E233-3000)', () => {
  it('models 90-seat double-deck Green cars across cars 4 and 5 with correct door widths', () => {
    const e235 = bookOf('sk:vehicle:jp:jr-east-e235-1000');
    expect(layoutOf(e235, 'e235-1000-green-car4').doors[0]?.width).toBe(810);
    expect(countSeats(layoutOf(e235, 'e235-1000-green-car4'))).toBe(90);
    expect(countSeats(layoutOf(e235, 'e235-1000-green-car5'))).toBe(90);

    const e233_0 = bookOf('sk:vehicle:jp:jr-east-e233-0');
    expect(layoutOf(e233_0, 'e233-0-green-car4').doors[0]?.width).toBe(1300);
    expect(e233_0.formations[0]?.cars).toHaveLength(12);

    const e233_3000 = bookOf('sk:vehicle:jp:jr-east-e233-3000');
    expect(layoutOf(e233_3000, 'e233-3000-green-car4').doors[0]?.width).toBe(810);
    expect(e233_3000.formations[0]?.cars).toHaveLength(10);
    expect(e233_3000.formations[1]?.cars).toHaveLength(5);
  });

  it('names the car types of the E233-3000 sets that have a toilet in car 6', () => {
    const codes = bookOf('sk:vehicle:jp:jr-east-e233-3000').formations.map((f) =>
      f.cars.map((c) => c.modelCode),
    );
    expect(codes).toEqual([
      [
        'クハE232-3000',
        'モハE232-3400',
        'モハE233-3000',
        'サロE232-3000',
        'サロE233-3000',
        'モハE232-3800',
        'モハE233-3400',
        'モハE232-3000',
        'モハE233-3200',
        'クハE233-3000',
      ],
      ['クハE232-3500', 'モハE232-3600', 'モハE233-3600', 'サハE233-3000', 'クハE233-3500'],
    ]);
  });
});

describe('JR East E259 & E353', () => {
  it('matches the 290-seat N’EX formation', () => {
    const e259 = bookOf('sk:vehicle:jp:jr-east-e259');
    expect(seatsByCar(e259)).toEqual([40, 56, 56, 56, 54, 28]);
  });

  it('includes car 9 Green (30 seats) and 3-car attached set on E353', () => {
    const e353 = bookOf('sk:vehicle:jp:jr-east-e353');
    expect(countSeats(layoutOf(e353, 'e353-car9-green'))).toBe(30);
    expect(e353.formations[0]?.cars).toHaveLength(9);
    expect(e353.formations[1]?.cars).toHaveLength(3);
  });
});

describe('Tokyo Metro 17000 / 18000 / 2000', () => {
  it('covers 17000 (10/8 cars), 18000 (44 drawn vs 45 published on lead) and 2000 (36/44 exact)', () => {
    expect(bookOf('sk:vehicle:jp:tokyo-metro-17000').formations[0]?.cars).toHaveLength(10);
    expect(bookOf('sk:vehicle:jp:tokyo-metro-17000').formations[1]?.cars).toHaveLength(8);
    const m18 = bookOf('sk:vehicle:jp:tokyo-metro-18000');
    expect(seatsByCar(m18)).toEqual([44, 51, 51, 51, 51, 51, 51, 51, 51, 44]);
    expect(layoutOf(m18, 'metro-18000-lead-left').capacity.difference).toMatchObject({
      published: 45,
      drawn: 44,
    });
    expect(seatsByCar(bookOf('sk:vehicle:jp:tokyo-metro-2000'))).toEqual([36, 44, 44, 44, 44, 36]);
  });
});

describe('Tokyu 2020, Odakyu 70000 & Yokohama Y500', () => {
  it('gives car 2 two wheelchair spaces on Tokyu 2020', () => {
    const tokyu = bookOf('sk:vehicle:jp:tokyu-2020');
    expect(
      layoutOf(tokyu, 'tokyu-2020-car2').areas.filter((a) => a.kind === 'wheelchair-space'),
    ).toHaveLength(2);
  });

  it('matches the 400-seat GSE 70000 formation with 16 observation seats at each end', () => {
    const gse = bookOf('sk:vehicle:jp:odakyu-70000');
    expect(seatsByCar(gse)).toEqual([56, 60, 64, 40, 64, 60, 56]);
    expect(
      layoutOf(gse, 'odakyu-70000-car1').seats.filter((s) => s.id.startsWith('obs-')),
    ).toHaveLength(16);
  });

  it('matches Y500 per-car counts (48 lead, 54 middle, 51 wheelchair)', () => {
    expect(seatsByCar(bookOf('sk:vehicle:jp:yokohama-y500'))).toEqual([
      48, 51, 54, 54, 54, 54, 51, 48,
    ]);
  });
});
