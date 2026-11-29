import type { StationPlace } from '@senkiro/contracts';
import { deckWalls, openingsFor, type WallSegment } from '../../planGeometry.ts';
import type { Point3 } from '../shape.ts';
import type { ArchitectureContext, Brushes } from './context.ts';

const WALL_HEIGHT = 0.6;
const THICKNESS = 0.12;
const PIER = 0.18;

function along(wall: WallSegment, n: number, y: number): Point3 {
  return wall.axis === 'x' ? [n, y, wall.fixed] : [wall.fixed, y, n];
}

function dimensions(wall: WallSegment, length: number, height: number, width: number): Point3 {
  return wall.axis === 'x' ? [length, height, width] : [width, height, length];
}

export function walls(draw: Brushes, place: StationPlace, top: number, ctx: ArchitectureContext) {
  const segments = deckWalls(
    place.footprint,
    openingsFor(place, ctx.dataset.links, ctx.places, ctx.floorOf),
  );
  const rows = new Map<string, WallSegment[]>();
  const piers = new Set<string>();
  for (const wall of segments) {
    const length = wall.to - wall.from;
    const middle = (wall.from + wall.to) / 2;
    draw.box(
      'wall',
      along(wall, middle, top + WALL_HEIGHT / 2),
      dimensions(wall, length, WALL_HEIGHT, THICKNESS),
      { role: 'wall' },
    );
    if (place.fareZone.startsWith('paid:')) {
      draw.box('paid', along(wall, middle, top + 0.04), dimensions(wall, length, 0.08, 0.2), {
        fareZone: place.fareZone,
      });
    }
    if (length >= PIER) {
      const spans = Math.ceil(length / 5);
      for (let i = 0; i <= spans; i += 1) {
        const offset = PIER / 2 + ((length - PIER) * i) / spans;
        const at = along(wall, wall.from + offset, top + 0.36);
        const key = `${at[0].toFixed(3)}:${at[2].toFixed(3)}`;
        if (!piers.has(key)) {
          piers.add(key);
          draw.box('column', at, [PIER, 0.72, PIER], { role: 'pilaster' });
        }
      }
    }
    const key = `${wall.axis}:${wall.fixed}`;
    const row = rows.get(key) ?? [];
    row.push(wall);
    rows.set(key, row);
  }
  const perimeter = deckWalls(place.footprint, []);
  for (const row of rows.values()) {
    row.sort((a, b) => a.from - b.from);
    for (const [i, wall] of row.entries()) {
      const next = row[i + 1];
      if (!next) {
        continue;
      }
      const span = next.from - wall.to;
      const middle = (wall.to + next.from) / 2;
      if (
        span >= 0.4 &&
        span <= 3.2 &&
        perimeter.some(
          (side) =>
            side.axis === wall.axis &&
            side.fixed === wall.fixed &&
            side.from <= wall.to &&
            side.to >= next.from,
        )
      ) {
        draw.box(
          'column',
          along(wall, middle, top + 0.77),
          dimensions(wall, span + PIER, 0.1, PIER),
          { role: 'lintel' },
        );
      }
    }
  }
}
