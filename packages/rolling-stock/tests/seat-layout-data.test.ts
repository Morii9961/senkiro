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

describe('seat layout books', () => {
  it.each(SEAT_LAYOUT_BOOKS.map((book) => [book.vehicleId, book] as const))(
    '%s passes every rule',
    (vehicleId, book) => {
      expect(validateSeatLayoutBook(book)).toEqual([]);
      expect(isSkId(vehicleId, 'vehicle')).toBe(true);
      expect(getRollingStockById(vehicleId)).not.toBeNull();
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
