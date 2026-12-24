import type { FareZone, StationLink } from '@senkiro/contracts';
import { PASSAGE_WIDTH, type PassageSpan } from '../../planGeometry.ts';
import type { Point3 } from '../shape.ts';
import type { Brushes } from './context.ts';

const DECK_DEPTH = 0.32;
const KERB_HEIGHT = 0.45;
const KERB_WIDTH = 0.11;
const RAMP_WIDTH = 1.2;

/**
 * Ramp or moving walkway between two floors: a deck that climbs from one landing to the other
 * in a straight run. Course and gradient are schematic. With one floor shown, only the landing
 * there is marked.
 */
export function ramp(
  draw: Brushes,
  link: StationLink,
  fareZone: FareZone,
  start: Point3,
  end: Point3,
  both: boolean,
  shown: Point3,
) {
  for (const [x, y, z] of both ? [start, end] : [shown]) {
    draw.box('tactile', [x, y + 0.035, z], [0.92, 0.05, 0.22]);
  }
  if (!both) {
    return;
  }
  const moving = link.ways?.includes('moving_walkway') === true;
  const tone = moving ? 'escalator' : fareZone.startsWith('paid:') ? 'paid' : 'unpaid';
  const sink = (p: Point3): Point3 => [p[0], p[1] - DECK_DEPTH / 2, p[2]];
  draw.bar(
    tone,
    sink(start),
    sink(end),
    RAMP_WIDTH,
    DECK_DEPTH,
    moving ? {} : { role: 'deck', fareZone },
  );
  const length = Math.hypot(end[0] - start[0], end[2] - start[2]);
  if (length < 0.1) {
    return;
  }
  const ox = ((end[2] - start[2]) / length) * (RAMP_WIDTH / 2);
  const oz = (-(end[0] - start[0]) / length) * (RAMP_WIDTH / 2);
  for (const sign of [-1, 1]) {
    const rail = (p: Point3): Point3 => [p[0] + ox * sign, p[1] + 0.64, p[2] + oz * sign];
    draw.bar('railing', rail(start), rail(end), 0.075, 0.095);
  }
}

/**
 * Walkway of a same-floor passage between two places that do not touch (Lab B
 * `horizontalSpan`): a tiled deck from one place's edge to the other's, flush with both
 * decks. Its course is schematic — a straight run between the facing edges — only the
 * connection itself is recorded. Between two underground concourses it gets low kerbs on
 * both sides (Lab B `passageEdges`).
 */
export function walkway(
  draw: Brushes,
  span: PassageSpan,
  start: Point3,
  end: Point3,
  underground: boolean,
) {
  const fareZone: FareZone =
    span.from.fareZone === span.to.fareZone ? span.from.fareZone : 'unpaid';
  const tone = fareZone.startsWith('paid:') ? 'paid' : 'unpaid';
  const sink = (p: Point3): Point3 => [p[0], p[1] - DECK_DEPTH / 2, p[2]];
  draw.bar(tone, sink(start), sink(end), PASSAGE_WIDTH, DECK_DEPTH, { role: 'deck', fareZone });

  const halls = ['concourse', 'passage'];
  const dx = end[0] - start[0];
  const dz = end[2] - start[2];
  const length = Math.hypot(dx, dz);
  if (
    !underground ||
    length < 3 ||
    !halls.includes(span.from.kind) ||
    !halls.includes(span.to.kind)
  ) {
    return;
  }
  const ux = dx / length;
  const uz = dz / length;
  const trim = 0.25;
  for (const sign of [-1, 1]) {
    const ox = uz * sign * (PASSAGE_WIDTH / 2 - KERB_WIDTH / 2);
    const oz = -ux * sign * (PASSAGE_WIDTH / 2 - KERB_WIDTH / 2);
    const at = (p: Point3, along: number): Point3 => [
      p[0] + ox + ux * along,
      p[1] + KERB_HEIGHT / 2,
      p[2] + oz + uz * along,
    ];
    draw.bar('wall', at(start, trim), at(end, -trim), KERB_WIDTH, KERB_HEIGHT);
  }
}
