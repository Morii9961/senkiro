import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  kyotoHubDataset,
  shinjukuHubDataset,
  umedaHubDataset,
} from '../../data-stations/src/index.ts';
import { buildIndoorGraph } from '../src/graph/build.ts';
import { deckWalls, openingsFor } from '../src/planGeometry.ts';
import { findStationRoute } from '../src/route/search.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import { buildRoutePoints, routeSegments } from '../src/scene/route3d.ts';
import { COMPLEX, fixtureHub, lk, pl } from './fixtures.ts';

describe('schematic architecture and route', () => {
  it('leaves the gate and entrance approaches open and omits passage beams', () => {
    const hub = fixtureHub();
    const places = new Map(hub.places.map((p) => [p.id, p]));
    const hall = places.get(pl('hall'));
    if (!hall) {
      throw new Error('Fixture needs its hall');
    }
    const wall = deckWalls(hall.footprint, openingsFor(hall, hub.links, places));
    for (const side of [0, 10]) {
      const face = wall.filter(({ axis, fixed }) => axis === 'z' && fixed === side);
      expect(face).toHaveLength(2);
      expect(face.some(({ from, to }) => from < 0 && to > 0)).toBe(false);
    }
    const { instances } = buildStationInstances(hub, null, false);
    expect(instances.some(({ owner }) => owner === lk('entrance-hall'))).toBe(false);
    expect(
      instances.filter(({ owner, tone }) => owner === lk('a-gate') && tone === 'gateCase'),
    ).toHaveLength(5);
  });

  it('routes across the opening and obeys the aligned lift shaft', () => {
    const hub = fixtureHub();
    const route = findStationRoute(buildIndoorGraph(hub), {
      complexId: COMPLEX,
      fromPlaceId: pl('entrance'),
      toPlaceId: pl('a-plat'),
      mode: 'step_free',
    });
    if (!route.reachable) {
      throw new Error('Fixture lift route must be reachable');
    }
    const points = buildRoutePoints(hub, route);
    expect(points).toContainEqual(expect.objectContaining({ x: 10, z: 0 }));
    expect(points).toContainEqual(expect.objectContaining({ x: 11, z: 0 }));
    const change = points.findIndex(({ y }, i) => i > 0 && points[i - 1]?.y !== y);
    expect(change).toBeGreaterThan(0);
    expect(points[change]).toMatchObject({ x: points[change - 1]?.x, z: points[change - 1]?.z });
    const floor = points[0]?.levelId;
    if (!floor) {
      throw new Error('Fixture needs a starting floor');
    }
    const cutaway = routeSegments(points, new Set([floor]));
    expect(cutaway.at(-1)?.[1]).toMatchObject({ levelId: null, x: points[change]?.x });
    expect(cutaway.flat().every((point) => point.levelId === null || point.levelId === floor)).toBe(
      true,
    );
    expect(
      points.every((p, i) => {
        const prior = points[i - 1];
        return !prior || p.x === prior.x || p.z === prior.z;
      }),
    ).toBe(true);
  });

  it.each([kyotoHubDataset, umedaHubDataset, shinjukuHubDataset])(
    'batches finite architecture and preserves ghost decks for $complex.id',
    (hub) => {
      const floor = hub.levels.find(({ label }) => label === '1F')?.ordinal ?? 0;
      const { instances } = buildStationInstances(hub, floor, false);
      expect(instances.some(({ layer, role }) => layer === 'ghost' && role === 'deck')).toBe(true);
      expect(new Set(instances.map(({ layer }) => layer)).size).toBeLessThanOrEqual(4);
      expect(
        instances.every(({ matrix }) =>
          new Vector3().setFromMatrixPosition(matrix).toArray().every(Number.isFinite),
        ),
      ).toBe(true);
    },
  );
});
