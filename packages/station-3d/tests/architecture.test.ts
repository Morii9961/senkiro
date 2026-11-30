import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  kyotoHubDataset,
  shinjukuHubDataset,
  umedaHubDataset,
} from '../../data-stations/src/index.ts';
import { buildIndoorGraph } from '../src/graph/build.ts';
import { deckWalls, footprintBounds, openingsFor, pointInRect } from '../src/planGeometry.ts';
import { findStationRoute } from '../src/route/search.ts';
import { homePose } from '../src/scene/camera.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import {
  buildRoutePoints,
  ROUTE_WIDTH,
  routeArrows,
  routeEndpoints,
  routeSegments,
  routeWidth,
} from '../src/scene/route3d.ts';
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
    expect(
      instances.filter(({ owner, tone }) => owner === lk('a-gate') && tone === 'gate'),
    ).toHaveLength(4);
    expect(instances.filter(({ role }) => role === 'liftDoor')).toHaveLength(2);
  });

  it('gives a route its two caps and evenly spaced direction marks', () => {
    const levelId = fixtureHub().levels[0]?.id ?? null;
    const start = { x: 0, y: 0.44, z: 0, levelId, leg: 0 };
    const end = { ...start, x: 14 };
    expect(routeEndpoints([start, end])).toEqual([start, end]);
    expect(routeArrows([[start, end]]).map(({ point }) => point[0])).toEqual([4, 8, 12]);
    expect(ROUTE_WIDTH.halo + ROUTE_WIDTH.overview).toBeCloseTo(0.4);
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
    const change = points.findIndex(
      ({ levelId }, i) => i > 0 && points[i - 1]?.levelId !== levelId,
    );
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

  it('hides other decks in the Kyoto cutaway and batches finite architecture', () => {
    const hub = kyotoHubDataset;
    const floor = hub.levels.find(({ label }) => label === '1F');
    if (!floor) {
      throw new Error('Kyoto must have a street level');
    }
    const own = new Set(
      hub.places.filter(({ levelId }) => levelId === floor.id).map(({ id }) => id),
    );
    const { instances } = buildStationInstances(hub, floor.ordinal, false);
    const decks = instances.filter(({ role }) => role === 'deck');
    expect(decks.length).toBeGreaterThan(10);
    for (const deck of decks) {
      expect(own.has(deck.owner as (typeof hub.places)[number]['id'])).toBe(true);
    }
    expect(new Set(instances.map(({ layer }) => layer)).size).toBeLessThanOrEqual(3);
    for (const instance of instances) {
      expect(instance.matrix.elements.every(Number.isFinite)).toBe(true);
    }
  });

  it('keeps the Kyoto fittings on their floor and uses only confirmed platform doors', () => {
    const hub = kyotoHubDataset;
    const { instances } = buildStationInstances(hub, null, true);
    const places = new Map(hub.places.map((place) => [place.id, place]));
    const bounds = footprintBounds(hub.places.flatMap((place) => place.footprint));
    if (!bounds) {
      throw new Error('Kyoto must have footprints');
    }
    const center = new Vector3();
    expect(instances.some(({ role }) => role === 'stairLanding')).toBe(true);
    for (const part of instances) {
      const { x, z } = center.setFromMatrixPosition(part.matrix);
      expect(
        pointInRect(
          {
            x0: bounds.x0 - 1.5,
            x1: bounds.x1 + 1.5,
            z0: bounds.z0 - 1.5,
            z1: bounds.z1 + 1.5,
          },
          { x, z },
        ),
        part.owner,
      ).toBe(true);
      if (part.role !== 'fitting' && part.role !== 'pilaster' && part.tone !== 'platformDoor') {
        continue;
      }
      const place = hub.places.find(({ id }) => id === part.owner);
      if (!place) {
        throw new Error(`Missing owner for ${part.role}`);
      }
      if (part.role === 'fitting') {
        expect(place.footprint.some((rect) => pointInRect(rect, { x, z }))).toBe(true);
      } else if (part.role === 'pilaster') {
        const wall = deckWalls(place.footprint, openingsFor(place, hub.links, places));
        expect(
          wall.some(({ axis, fixed, from, to }) => {
            const [side, along] = axis === 'x' ? [z, x] : [x, z];
            return Math.abs(side - fixed) < 0.001 && along >= from && along <= to;
          }),
        ).toBe(true);
      } else {
        expect(place.tracks?.some((track) => track.platformDoors?.status === 'installed')).toBe(
          true,
        );
      }
    }
  });
});

describe('route line width', () => {
  it('keeps the core at least 3 px wide at the fitted home view and the model width close up', () => {
    const height = 640;
    for (const dataset of [kyotoHubDataset, umedaHubDataset, shinjukuHubDataset]) {
      const pose = homePose(dataset, { activeLevel: null, exploded: true }, 1.6);
      const pixel = pose.span / (pose.zoom * height);
      const home = routeWidth('overview', pixel);
      expect(home.core / pixel).toBeGreaterThanOrEqual(3);
      // The white halo widens with it, still showing on both sides.
      expect((home.outline - home.core) / pixel).toBeGreaterThanOrEqual(2.4);
      // Five times closer the model width takes over again: no fat line.
      const near = routeWidth('overview', pixel / 5);
      expect(near.core).toBe(Math.max(ROUTE_WIDTH.overview, (3 * pixel) / 5));
      expect(near.core).toBeLessThan(home.core);
    }
    expect(routeWidth('overview').core).toBe(ROUTE_WIDTH.overview);
  });
});
