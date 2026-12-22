import { type LocalizedNames, makeLocalizedNames, type SourceRecord } from '@senkiro/contracts';
import type {
  AisleRecord,
  AreaKind,
  AreaRecord,
  BodyEnd,
  CapacityRecord,
  CarLayout,
  CarSide,
  DeckId,
  DoorRecord,
  FormationCar,
  SeatClass,
  SeatFacing,
  SeatForm,
  SeatRecord,
  SeatTag,
  WindowRecord,
} from './types.ts';

/** All sources of the first batch were opened on this day. */
export const RETRIEVED_AT = '2026-12-22';

export function text(zh: string, ja: string, en: string): LocalizedNames {
  return makeLocalizedNames({ zh, ja, en });
}

export const SQUARE_END: BodyEnd = { kind: 'gangway', taperMm: 0, tipWidthMm: 0 };

export function cabEnd(taperMm: number, tipWidthMm: number): BodyEnd {
  return { kind: 'cab', taperMm, tipWidthMm };
}

interface SourceInput {
  id: string;
  title: string;
  publisher: string;
  url: string;
  sourceDate?: string;
  notes: string;
}

/** Page read for facts only: nothing from it is copied into the repository. */
export function factSource(input: SourceInput): SourceRecord {
  return {
    id: input.id,
    title: input.title,
    publisher: input.publisher,
    url: input.url,
    retrievedAt: RETRIEVED_AT,
    sourceDate: input.sourceDate ?? null,
    license: 'All rights reserved (facts only)',
    licenseUrl: null,
    commercialUse: 'unknown',
    redistribution: 'unknown',
    shareAlike: 'unknown',
    attributionText: `${input.publisher}「${input.title}」`,
    notes: input.notes,
  };
}

export function wikipediaSource(id: string, article: string, notes: string): SourceRecord {
  return {
    id,
    title: article,
    publisher: 'ウィキペディア日本語版',
    url: `https://ja.wikipedia.org/wiki/${encodeURIComponent(article)}`,
    retrievedAt: RETRIEVED_AT,
    sourceDate: null,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    commercialUse: 'conditional',
    redistribution: 'conditional',
    shareAlike: true,
    attributionText: `ウィキペディア日本語版「${article}」`,
    notes,
  };
}

interface SeatTraits {
  deck?: DeckId;
  form: SeatForm;
  facing: SeatFacing;
  seatClass?: SeatClass;
  priority: boolean | null;
}

const REVERSIBLE_FORMS: ReadonlySet<SeatForm> = new Set(['transverse-flip', 'transverse-rotating']);

function seat(
  id: string,
  rect: { x: number; y: number; length: number; width: number },
  seatNo: string | null,
  traits: SeatTraits,
): SeatRecord {
  return {
    id,
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    length: Math.round(rect.length),
    width: Math.round(rect.width),
    deck: traits.deck ?? 'main',
    form: traits.form,
    facing: traits.facing,
    reversible: REVERSIBLE_FORMS.has(traits.form),
    seatNo,
    seatClass: traits.seatClass ?? 'ordinary',
    priority: traits.priority,
    tags: [],
    note: null,
  };
}

/** One seat position across the car, such as column `A`. */
export interface SeatColumn {
  /** Letter used for ids, and for the seat number when `numbered`. */
  key: string;
  y: number;
  width: number;
}

interface RowsInput extends SeatTraits {
  columns: readonly SeatColumn[];
  /** Row numbers in drawing order, left to right. */
  rows: readonly number[];
  /** Centre of the first listed row. */
  firstCentre: number;
  pitch: number;
  seatLength: number;
  /** Whether `row + column` is the official seat number. */
  numbered: boolean;
  /** Prefix that keeps ids unique when a car has several blocks. */
  idPrefix?: string;
  skip?: readonly string[];
}

export function seatRows(input: RowsInput): SeatRecord[] {
  const skipped = new Set(input.skip ?? []);
  return input.rows.flatMap((row, index) =>
    input.columns
      .filter((column) => !skipped.has(`${row}${column.key}`))
      .map((column) => {
        const code = `${row}${column.key}`;
        return seat(
          `${input.idPrefix ?? ''}${code}`,
          {
            x: input.firstCentre + index * input.pitch - input.seatLength / 2,
            y: column.y,
            length: input.seatLength,
            width: column.width,
          },
          input.numbered ? code : null,
          input,
        );
      }),
  );
}

interface BenchInput {
  id: string;
  side: CarSide;
  /** Left edge of the bench. */
  x: number;
  count: number;
  seatWidth: number;
  depth: number;
  /** Gap between the outer body line and the back of the bench. */
  wall: number;
  carWidth: number;
  priority: boolean | null;
  seatNos?: readonly string[];
}

/** Longitudinal bench, one record per person. */
export function bench(input: BenchInput): SeatRecord[] {
  const y = input.side === 'top' ? input.wall : input.carWidth - input.wall - input.depth;
  return Array.from({ length: input.count }, (_, index) =>
    seat(
      `${input.id}-${index + 1}`,
      { x: input.x + index * input.seatWidth, y, length: input.seatWidth, width: input.depth },
      input.seatNos?.[index] ?? null,
      {
        form: 'longitudinal',
        facing: input.side === 'top' ? 'down' : 'up',
        priority: input.priority,
      },
    ),
  );
}

export function sequence(from: number, to: number): number[] {
  const step = from <= to ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => from + index * step);
}

/** Add a tag (and optional note) to the seats picked by official number or id. */
export function tagSeats(
  seats: readonly SeatRecord[],
  picked: readonly string[],
  tag: SeatTag,
  note: LocalizedNames | null = null,
): SeatRecord[] {
  const wanted = new Set(picked);
  return seats.map((item) =>
    wanted.has(item.seatNo ?? item.id)
      ? { ...item, tags: [...item.tags, tag], note: note ?? item.note }
      : item,
  );
}

export function area(
  id: string,
  kind: AreaKind,
  rect: { x: number; y: number; length: number; width: number },
  extra: { deck?: DeckId; seatNo?: string; note?: LocalizedNames } = {},
): AreaRecord {
  return {
    id,
    kind,
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    length: Math.round(rect.length),
    width: Math.round(rect.width),
    deck: extra.deck ?? 'main',
    seatNo: extra.seatNo ?? null,
    note: extra.note ?? null,
  };
}

export function aisle(
  x: number,
  xEnd: number,
  y: number,
  width: number,
  deck: DeckId = 'main',
): AisleRecord {
  return { deck, x: Math.round(x), y, length: Math.round(xEnd - x), width };
}

/** The same door on both sides, from its centre line. */
export function doorPairs(
  centres: readonly number[],
  width: number,
  kind: DoorRecord['kind'] = 'passenger',
): DoorRecord[] {
  return centres.flatMap((centre, index) =>
    (['top', 'bottom'] as const).map((side) => ({
      id: `${kind}-${index + 1}-${side}`,
      side,
      x: Math.round(centre - width / 2),
      width,
      kind,
    })),
  );
}

/** The same window on both sides, from its centre line. */
export function windowPairs(centres: readonly number[], length: number): WindowRecord[] {
  return centres.flatMap((centre) =>
    (['top', 'bottom'] as const).map((side) => ({
      side,
      x: Math.round(centre - length / 2),
      length,
    })),
  );
}

export function mainDeck(lengthMm: number): CarLayout['decks'] {
  return [{ id: 'main', xStart: 0, xEnd: lengthMm }];
}

export function capacity(
  seats: number | null,
  total: number | null,
  sourceIds: readonly string[],
  extra: Partial<Pick<CapacityRecord, 'difference' | 'note'>> = {},
): CapacityRecord {
  return {
    seats,
    total,
    sourceIds,
    difference: extra.difference ?? null,
    note: extra.note ?? null,
  };
}

const MIRRORED_FACING: Readonly<Record<SeatFacing, SeatFacing>> = {
  left: 'right',
  right: 'left',
  up: 'up',
  down: 'down',
  variable: 'variable',
};

/** The same areas seen from the other end of a car. */
export function mirrorAreas(areas: readonly AreaRecord[], lengthMm: number): AreaRecord[] {
  return areas.map((item) => ({ ...item, x: lengthMm - item.x - item.length }));
}

/** Same car seen with its ends swapped. Only for cars that carry no seat numbers. */
export function mirrorCar(layout: CarLayout, id: string, names: LocalizedNames): CarLayout {
  const flip = (x: number, length: number) => layout.lengthMm - x - length;
  return {
    ...layout,
    id,
    names,
    leftEnd: layout.rightEnd,
    rightEnd: layout.leftEnd,
    decks: layout.decks.map((deck) => ({
      id: deck.id,
      xStart: layout.lengthMm - deck.xEnd,
      xEnd: layout.lengthMm - deck.xStart,
    })),
    doors: layout.doors.map((door) => ({ ...door, x: flip(door.x, door.width) })),
    windows: layout.windows?.map((item) => ({ ...item, x: flip(item.x, item.length) })) ?? null,
    seats: layout.seats.map((item) => ({
      ...item,
      x: flip(item.x, item.length),
      facing: MIRRORED_FACING[item.facing],
    })),
    areas: mirrorAreas(layout.areas, layout.lengthMm),
    aisles: layout.aisles.map((item) => ({ ...item, x: flip(item.x, item.length) })),
  };
}

export function car(
  carNo: number,
  layoutId: string,
  modelCode: string | null,
  extra: Partial<Pick<FormationCar, 'designations' | 'alternates'>> = {},
): FormationCar {
  return {
    carNo,
    layoutId,
    modelCode,
    designations: extra.designations ?? [],
    alternates: extra.alternates ?? [],
    missing: null,
  };
}
