import type { AreaRecord, BodyEnd, CarLayout, PlanRect, SeatLayoutBook } from './types.ts';

export type SeatLayoutIssueCode =
  | 'bad-dimension'
  | 'duplicate-id'
  | 'duplicate-seat-number'
  | 'seat-overlap'
  | 'outside-body'
  | 'outside-deck'
  | 'blocks-door'
  | 'blocks-aisle'
  | 'seat-in-area'
  | 'area-overlap'
  | 'numbering-mismatch'
  | 'capacity-mismatch'
  | 'capacity-note-stale'
  | 'source-missing'
  | 'layout-missing'
  | 'layout-unused'
  | 'car-number'
  | 'missing-car-unexplained'
  | 'formation-total-mismatch';

export interface SeatLayoutIssue {
  code: SeatLayoutIssueCode;
  /** Layout, formation or source the issue belongs to. */
  subject: string;
  detail: string;
}

/** Depth kept clear behind every passenger door. */
export const DOOR_CLEARANCE_MM = 700;

export function rectsOverlap(a: PlanRect, b: PlanRect): boolean {
  return a.x < b.x + b.length && b.x < a.x + a.length && a.y < b.y + b.width && b.y < a.y + a.width;
}

/** How far the body side is set in at distance `fromTip` from a tapered end. */
function setIn(end: BodyEnd, fromTip: number, widthMm: number): number {
  if (end.taperMm <= 0 || fromTip >= end.taperMm) {
    return 0;
  }
  return ((widthMm - end.tipWidthMm) / 2) * (1 - Math.max(fromTip, 0) / end.taperMm);
}

export function insideBody(rect: PlanRect, layout: CarLayout): boolean {
  if (rect.x < 0 || rect.x + rect.length > layout.lengthMm) {
    return false;
  }
  const margin = Math.max(
    setIn(layout.leftEnd, rect.x, layout.widthMm),
    setIn(layout.rightEnd, layout.lengthMm - rect.x - rect.length, layout.widthMm),
  );
  return rect.y >= margin && rect.y + rect.width <= layout.widthMm - margin;
}

function repeated(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    if (seen.has(value)) {
      return true;
    }
    seen.add(value);
    return false;
  });
}

/** Seats drawn in the car. Wheelchair spaces are areas and are not counted, numbered or not. */
export function countSeats(layout: CarLayout): number {
  return layout.seats.length;
}

function geometryIssues(layout: CarLayout): SeatLayoutIssue[] {
  const issues: SeatLayoutIssue[] = [];
  const add = (code: SeatLayoutIssueCode, detail: string) => {
    issues.push({ code, subject: layout.id, detail });
  };
  const items = [
    ...layout.seats.map((item) => ({ item, isSeat: true })),
    ...layout.areas.map((item) => ({ item, isSeat: false })),
  ];
  const clearances = layout.doors
    .filter((door) => door.kind === 'passenger')
    .map((door) => ({
      id: door.id,
      x: door.x,
      length: door.width,
      y: door.side === 'top' ? 0 : layout.widthMm - DOOR_CLEARANCE_MM,
      width: DOOR_CLEARANCE_MM,
    }));

  for (const door of layout.doors) {
    if (door.width <= 0 || door.x < 0 || door.x + door.width > layout.lengthMm) {
      add('outside-body', `door ${door.id}`);
    }
  }
  for (const item of layout.windows ?? []) {
    if (item.length <= 0 || item.x < 0 || item.x + item.length > layout.lengthMm) {
      add('outside-body', `window at ${item.x}`);
    }
  }

  for (const [index, { item, isSeat }] of items.entries()) {
    if (item.length <= 0 || item.width <= 0) {
      add('bad-dimension', item.id);
    }
    // A cab fills the nose, so only its length has to fit.
    const isCab = !isSeat && (item as AreaRecord).kind === 'cab';
    const bodyFits = isCab
      ? item.x >= 0 && item.x + item.length <= layout.lengthMm
      : insideBody(item, layout);
    if (!bodyFits) {
      add('outside-body', item.id);
    }
    const onDeck = layout.decks.some(
      (entry) =>
        entry.id === item.deck && item.x >= entry.xStart && item.x + item.length <= entry.xEnd,
    );
    if (!onDeck) {
      add('outside-deck', item.id);
    }
    if (item.deck === 'main') {
      const door = clearances.find((entry) => rectsOverlap(entry, item));
      if (door) {
        add('blocks-door', `${item.id} / ${door.id}`);
      }
    }
    if (
      isSeat &&
      layout.aisles.some((entry) => entry.deck === item.deck && rectsOverlap(entry, item))
    ) {
      add('blocks-aisle', item.id);
    }
    for (const other of items.slice(index + 1)) {
      if (other.item.deck === item.deck && rectsOverlap(item, other.item)) {
        const code =
          isSeat && other.isSeat ? 'seat-overlap' : isSeat ? 'seat-in-area' : 'area-overlap';
        add(code, `${item.id} / ${other.item.id}`);
      }
    }
  }
  return issues;
}

export function validateCarLayout(layout: CarLayout): SeatLayoutIssue[] {
  const issues: SeatLayoutIssue[] = [];
  const add = (code: SeatLayoutIssueCode, detail: string) => {
    issues.push({ code, subject: layout.id, detail });
  };

  if (layout.lengthMm <= 0 || layout.widthMm <= 0) {
    add('bad-dimension', 'body');
  }
  for (const id of repeated([...layout.seats, ...layout.areas].map((item) => item.id))) {
    add('duplicate-id', id);
  }
  const seatNos = [...layout.seats, ...layout.areas].flatMap((item) => item.seatNo ?? []);
  for (const seatNo of repeated(seatNos)) {
    add('duplicate-seat-number', seatNo);
  }

  const numbered = layout.seats.filter((item) => item.seatNo !== null).length;
  if (layout.evidence.numbering === 'official' && numbered !== layout.seats.length) {
    add('numbering-mismatch', `${layout.seats.length - numbered} seats have no number`);
  }
  if (layout.evidence.numbering !== 'official' && seatNos.length > 0) {
    add('numbering-mismatch', `${seatNos.length} numbers without an official source`);
  }

  const drawn = countSeats(layout);
  const { seats: published, difference } = layout.capacity;
  if (difference) {
    if (difference.published !== published || difference.drawn !== drawn || drawn === published) {
      add('capacity-note-stale', `drawn ${drawn}, published ${published}`);
    }
  } else if (published !== null && published !== drawn) {
    add('capacity-mismatch', `drawn ${drawn}, published ${published}`);
  }
  return [...issues, ...geometryIssues(layout)];
}

export function validateSeatLayoutBook(book: SeatLayoutBook): SeatLayoutIssue[] {
  const issues = book.layouts.flatMap(validateCarLayout);
  const sourceIds = new Set(book.sources.map((source) => source.id));
  const layouts = new Map(book.layouts.map((layout) => [layout.id, layout]));
  const checkSources = (subject: string, ids: readonly string[]) => {
    if (ids.length === 0) {
      issues.push({ code: 'source-missing', subject, detail: 'no source' });
    }
    for (const id of ids.filter((entry) => !sourceIds.has(entry))) {
      issues.push({ code: 'source-missing', subject, detail: id });
    }
  };

  for (const id of repeated([
    ...book.sources.map((source) => source.id),
    ...book.layouts.map((layout) => layout.id),
    ...book.formations.map((formation) => formation.id),
  ])) {
    issues.push({ code: 'duplicate-id', subject: book.vehicleId, detail: id });
  }
  for (const source of book.sources) {
    if (!source.url || !/^\d{4}-\d{2}-\d{2}$/.test(source.retrievedAt) || !source.license) {
      issues.push({ code: 'source-missing', subject: source.id, detail: 'url, date or licence' });
    }
  }
  for (const layout of book.layouts) {
    checkSources(layout.id, layout.sourceIds);
    if (layout.capacity.seats !== null || layout.capacity.total !== null) {
      checkSources(layout.id, layout.capacity.sourceIds);
    }
  }

  const used = new Set<string>();
  for (const formation of book.formations) {
    const add = (code: SeatLayoutIssueCode, detail: string) => {
      issues.push({ code, subject: formation.id, detail });
    };
    checkSources(formation.id, formation.sourceIds);
    const numbers = formation.cars.map((entry) => entry.carNo);
    const step = (numbers[1] ?? 0) >= (numbers[0] ?? 0) ? 1 : -1;
    if (numbers.some((carNo, index) => carNo !== (numbers[0] ?? 0) + index * step)) {
      add('car-number', numbers.join(','));
    }
    for (const entry of formation.cars) {
      const subject = `${formation.id} car ${entry.carNo}`;
      for (const designation of entry.designations) {
        checkSources(subject, designation.sourceIds);
      }
      if (entry.missing && (!entry.missing.reason.zh || entry.missing.checked.length === 0)) {
        add('missing-car-unexplained', `car ${entry.carNo}`);
      }
      const wanted = [entry.layoutId, ...entry.alternates.map((item) => item.layoutId)];
      for (const id of wanted.filter((item) => item !== null)) {
        used.add(id);
        if (!layouts.has(id)) {
          add('layout-missing', id);
        }
      }
    }
    for (const key of ['seats', 'total'] as const) {
      const expected = formation.published[key];
      const values = formation.cars.map((entry) =>
        entry.layoutId === null ? null : (layouts.get(entry.layoutId)?.capacity[key] ?? null),
      );
      if (expected === null || values.includes(null)) {
        continue;
      }
      const sum = values.reduce<number>((total, value) => total + (value ?? 0), 0);
      if (sum !== expected) {
        add('formation-total-mismatch', `${key}: cars ${sum}, published ${expected}`);
      }
    }
  }
  for (const layout of book.layouts.filter((entry) => !used.has(entry.id))) {
    issues.push({ code: 'layout-unused', subject: layout.id, detail: 'not in any formation' });
  }
  return issues;
}
