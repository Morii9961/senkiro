import type { BodyEnd, CarLayout, DeckId, SeatRecord } from './types.ts';

/** Drawing units per millimetre. At this scale the narrowest seat is still a 24 px target. */
export const PLAN_SCALE = 0.054;
/** Thickness of the wall band that carries doors and windows. */
export const WALL_MM = 100;

export function toUnits(mm: number): number {
  return Math.round(mm * PLAN_SCALE * 100) / 100;
}

function endCurve(end: BodyEnd, widthMm: number): { taper: number; inset: number } {
  return end.taperMm > 0
    ? { taper: end.taperMm, inset: (widthMm - end.tipWidthMm) / 2 }
    : { taper: 0, inset: 0 };
}

/** Outer body line, clockwise from the top left. */
export function bodyPath(layout: CarLayout): string {
  const { lengthMm: length, widthMm: width } = layout;
  const left = endCurve(layout.leftEnd, width);
  const right = endCurve(layout.rightEnd, width);
  const point = (x: number, y: number) => `${toUnits(x)} ${toUnits(y)}`;
  const curve = (points: readonly [number, number][]) =>
    `C ${points.map(([x, y]) => point(x, y)).join(', ')}`;
  return [
    `M ${point(left.taper, 0)}`,
    `L ${point(length - right.taper, 0)}`,
    curve([
      [length - right.taper * 0.4, 0],
      [length, right.inset * 0.5],
      [length, right.inset],
    ]),
    `L ${point(length, width - right.inset)}`,
    curve([
      [length, width - right.inset * 0.5],
      [length - right.taper * 0.4, width],
      [length - right.taper, width],
    ]),
    `L ${point(left.taper, width)}`,
    curve([
      [left.taper * 0.4, width],
      [0, width - left.inset * 0.5],
      [0, width - left.inset],
    ]),
    `L ${point(0, left.inset)}`,
    curve([
      [0, left.inset * 0.5],
      [left.taper * 0.4, 0],
      [left.taper, 0],
    ]),
    'Z',
  ].join(' ');
}

/** Floors shown together: a double-decker gets one plan with its upper and one with its lower. */
export function planLevels(layout: CarLayout): readonly (readonly DeckId[])[] {
  return layout.decks.some((deck) => deck.id === 'lower')
    ? [['main', 'upper'], ['lower']]
    : [['main']];
}

export type MoveDirection = 'left' | 'right' | 'up' | 'down';

const centre = (seat: SeatRecord) => ({
  x: seat.x + seat.length / 2,
  y: seat.y + seat.width / 2,
});

/** Closest seat in a direction, preferring one that stays on the same line. */
export function neighbourSeat(
  seats: readonly SeatRecord[],
  from: SeatRecord,
  direction: MoveDirection,
): SeatRecord | null {
  const origin = centre(from);
  const horizontal = direction === 'left' || direction === 'right';
  const sign = direction === 'right' || direction === 'down' ? 1 : -1;
  let best: { seat: SeatRecord; cost: number } | null = null;
  for (const seat of seats) {
    const target = centre(seat);
    const along = sign * (horizontal ? target.x - origin.x : target.y - origin.y);
    const aside = Math.abs(horizontal ? target.y - origin.y : target.x - origin.x);
    if (along <= 60) {
      continue;
    }
    const cost = along + aside * 3;
    if (!best || cost < best.cost) {
      best = { seat, cost };
    }
  }
  return best?.seat ?? null;
}

/** Where a seat is on the drawing, for seats that have no number. */
export function seatPosition(
  seats: readonly SeatRecord[],
  seat: SeatRecord,
): { line: number; index: number } {
  const level = seats.filter((item) => item.deck === seat.deck);
  const lines = [...new Set(level.map((item) => item.y))].sort((a, b) => a - b);
  const line = level.filter((item) => item.y === seat.y).sort((a, b) => a.x - b.x);
  return { line: lines.indexOf(seat.y) + 1, index: line.indexOf(seat) + 1 };
}

/** Rough width of a label in drawing units: CJK glyphs are square, Latin ones about half. */
export function labelWidth(label: string, fontSize: number): number {
  return [...label].reduce(
    (total, char) => total + fontSize * (/[\u2e80-\uffff]/.test(char) ? 1.02 : 0.56),
    0,
  );
}
