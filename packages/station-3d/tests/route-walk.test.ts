/** P4-S6-F: the drawn walk crosses a hall cut into strips by its lifts without folding back. */
import type { PlanPoint } from '@senkiro/contracts';
import { expect, it } from 'vitest';
import {
  hakataHubDataset,
  ikebukuroHubDataset,
  kyotoHubDataset,
  shibuyaHubDataset,
} from '../../data-stations/src/index.ts';
import { pointInRect, walkOnDeck } from '../src/planGeometry.ts';

const length = (points: readonly PlanPoint[]) =>
  points.slice(1).reduce((sum, point, i) => {
    const from = points[i] ?? point;
    return sum + Math.abs(point.x - from.x) + Math.abs(point.z - from.z);
  }, 0);

it.each([
  ['kyoto', kyotoHubDataset],
  ['hakata', hakataHubDataset],
  ['ikebukuro', ikebukuroHubDataset],
  ['shibuya', shibuyaHubDataset],
])('%s: stays on the deck and goes nearly straight', (_, dataset) => {
  let checked = 0;
  for (const place of dataset.places) {
    const onDeck = (point: PlanPoint) => place.footprint.some((rect) => pointInRect(rect, point));
    const ends = dataset.links.flatMap(({ fromPlaceId, toPlaceId, position }) =>
      position && (fromPlaceId === place.id || toPlaceId === place.id) && onDeck(position)
        ? [position]
        : [],
    );
    for (const start of place.footprint.length > 1 ? ends : []) {
      for (const end of ends.filter((point) => point !== start)) {
        const walk = [start, ...walkOnDeck(place, start, end)];
        expect(walk.at(-1)).toEqual(end);
        // Going round the openings costs a few units at most, never a second trip of the hall.
        expect(length(walk) - length([start, end]), place.id).toBeLessThan(8);
        for (const [i, to] of walk.slice(1).entries()) {
          const from = walk[i] ?? to;
          for (let part = 1; part < 8; part += 1) {
            const at = {
              x: from.x + ((to.x - from.x) * part) / 8,
              z: from.z + ((to.z - from.z) * part) / 8,
            };
            expect(onDeck(at), `${place.id} ${JSON.stringify(at)}`).toBe(true);
          }
        }
        checked += 1;
      }
    }
  }
  expect(checked).toBeGreaterThan(0);
});
