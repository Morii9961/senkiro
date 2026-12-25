import type { PlanPoint, PlanRect, StationLink, StationPlace } from '@senkiro/contracts';
import { isSlopedPassage } from './graph/build.ts';

const EPSILON = 1e-7;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const separation = (a: PlanPoint, b: PlanPoint) => Math.hypot(b.x - a.x, b.z - a.z);

export function footprintBounds(rectangles: readonly PlanRect[]): PlanRect | undefined {
  return rectangles.reduce<PlanRect | undefined>(
    (box, part) =>
      box
        ? {
            x0: Math.min(box.x0, part.x0),
            z0: Math.min(box.z0, part.z0),
            x1: Math.max(box.x1, part.x1),
            z1: Math.max(box.z1, part.z1),
          }
        : part,
    undefined,
  );
}

export function pointInRect(rect: PlanRect, p: PlanPoint) {
  return (
    p.x >= rect.x0 - EPSILON &&
    p.x <= rect.x1 + EPSILON &&
    p.z >= rect.z0 - EPSILON &&
    p.z <= rect.z1 + EPSILON
  );
}

export function clampToFootprint(place: StationPlace, point: PlanPoint, margin = 0): PlanPoint {
  let closest = place.anchor;
  let best = Infinity;
  for (const r of place.footprint) {
    const xMargin = Math.min(margin, (r.x1 - r.x0) / 2);
    const zMargin = Math.min(margin, (r.z1 - r.z0) / 2);
    const candidate = {
      x: clamp(point.x, r.x0 + xMargin, r.x1 - xMargin),
      z: clamp(point.z, r.z0 + zMargin, r.z1 - zMargin),
    };
    const distance = separation(candidate, point);
    if (distance < best) {
      closest = candidate;
      best = distance;
    }
  }
  return closest;
}

function facingAxis(
  a0: number,
  a1: number,
  b0: number,
  b1: number,
  preferred?: number,
): [number, number] {
  if (a1 <= b0) {
    return [a1, b0];
  }
  if (b1 <= a0) {
    return [a0, b1];
  }
  const min = Math.max(a0, b0);
  const max = Math.min(a1, b1);
  const value = clamp(preferred ?? (min + max) / 2, min, max);
  return [value, value];
}

function rectanglePorts(a: PlanRect, b: PlanRect, hint?: PlanPoint): [PlanPoint, PlanPoint] {
  const [ax, bx] = facingAxis(a.x0, a.x1, b.x0, b.x1, hint?.x);
  const [az, bz] = facingAxis(a.z0, a.z1, b.z0, b.z1, hint?.z);
  return [
    { x: ax, z: az },
    { x: bx, z: bz },
  ];
}

function nearestPorts(a: StationPlace, b: StationPlace, hint?: PlanPoint): [PlanPoint, PlanPoint] {
  let ports: [PlanPoint, PlanPoint] = [a.anchor, b.anchor];
  let best = Infinity;
  for (const ar of a.footprint) {
    for (const br of b.footprint) {
      const pair = rectanglePorts(ar, br, hint);
      const gap = separation(...pair);
      const distance = hint ? separation(pair[0], hint) + separation(pair[1], hint) : 0;
      const score = hint ? gap + distance : gap;
      if (score < best) {
        ports = pair;
        best = score;
      }
    }
  }
  return ports;
}

/** A ramp or moving walkway between two floors. On one floor it is an ordinary passage. */
export function joinsFloors(
  link: StationLink,
  places: ReadonlyMap<StationPlace['id'], StationPlace>,
  floorOf: (levelId: StationPlace['levelId']) => number | undefined,
): boolean {
  const from = places.get(link.fromPlaceId);
  const to = places.get(link.toPlaceId);
  return (
    isSlopedPassage(link) &&
    from !== undefined &&
    to !== undefined &&
    floorOf(from.levelId) !== floorOf(to.levelId)
  );
}

/** Plan-space interfaces shared by walls, route overlays and floor-plan facilities. */
export function linkPorts(
  link: StationLink,
  from: StationPlace,
  to: StationPlace,
): [PlanPoint, PlanPoint] {
  if (from.levelId === to.levelId) {
    return nearestPorts(from, to, link.position);
  }
  if (link.kind === 'elevator') {
    const ports = nearestPorts(from, to, link.position ?? from.anchor);
    if (separation(...ports) < EPSILON) {
      return ports;
    }
  }
  return [
    clampToFootprint(from, link.position ?? from.anchor),
    clampToFootprint(to, link.position ?? to.anchor),
  ];
}

/** Room the drawn walk leaves to the end of an edge two rectangles share, where there is any. */
const EDGE_MARGIN = 0.4;

/** Where a walk standing at `at` crosses from `a` into `b`: straight ahead when it can. */
function crossing(a: PlanRect, b: PlanRect, at: PlanPoint): PlanPoint | null {
  const [port, other] = rectanglePorts(a, b, at);
  if (separation(port, other) > EPSILON) {
    return null;
  }
  const inset = (value: number, min: number, max: number) => {
    const margin = Math.max(0, Math.min(EDGE_MARGIN, (max - min) / 2));
    return max > min ? clamp(value, min + margin, max - margin) : value;
  };
  return {
    x: inset(port.x, Math.max(a.x0, b.x0), Math.min(a.x1, b.x1)),
    z: inset(port.z, Math.max(a.z0, b.z0), Math.min(a.z1, b.z1)),
  };
}

/**
 * Walk inside the union of a place's rectangles, over the ones that make the shortest way. A hall
 * is cut into strips around its lifts and stairs, so the walk goes straight over them and turns
 * only at an opening. The sketch's bends are not surveyed.
 */
export function walkOnDeck(place: StationPlace, start: PlanPoint, end: PlanPoint): PlanPoint[] {
  const rectangles = place.footprint;
  const origin = rectangles.findIndex((r) => pointInRect(r, start));
  const target = rectangles.findIndex((r) => pointInRect(r, end));
  const corner = (a: PlanPoint, b: PlanPoint) => ({ x: a.x, z: b.z });
  const walked = (a: PlanPoint, b: PlanPoint) => Math.abs(b.x - a.x) + Math.abs(b.z - a.z);
  // Legacy fixtures can contain disconnected rectangles under one place. This keeps the graph
  // path visible while avoiding claimed walls or drawn physical walkways across the gap.
  const direct = [corner(start, end), end];
  if (origin === target || origin < 0 || target < 0) {
    return direct;
  }
  interface Reached {
    at: PlanPoint;
    cost: number;
    points: readonly PlanPoint[];
  }
  const open = new Map<number, Reached>([[origin, { at: start, cost: 0, points: [] }]]);
  const settled = new Set<number>();
  while (open.size > 0) {
    const [index, here] = [...open].reduce((best, next) =>
      next[1].cost < best[1].cost - EPSILON ? next : best,
    );
    if (index === target) {
      return [...here.points, corner(here.at, end), end];
    }
    open.delete(index);
    settled.add(index);
    const from = rectangles[index];
    for (const [i, next] of rectangles.entries()) {
      const at = from && !settled.has(i) ? crossing(from, next, here.at) : null;
      if (!at) {
        continue;
      }
      const cost = here.cost + walked(here.at, at) + (i === target ? walked(at, end) : 0);
      if (cost < (open.get(i)?.cost ?? Infinity) - EPSILON) {
        open.set(i, { at, cost, points: [...here.points, corner(here.at, at), at] });
      }
    }
  }
  return direct;
}

export interface WallSegment {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  to: number;
}

interface Opening {
  point: PlanPoint;
  radius: number;
}

function cutIntervals(intervals: [number, number][], lo: number, hi: number): [number, number][] {
  return intervals.flatMap(([a, b]) =>
    hi <= a + EPSILON || lo >= b - EPSILON
      ? [[a, b]]
      : [
          [a, Math.min(lo, b)],
          [Math.max(hi, a), b],
        ].filter(([x = 0, y = 0]) => y - x > EPSILON),
  ) as [number, number][];
}

/** The perimeter of a slab, without internal seams or wall segments across a door. */
export function deckWalls(
  footprint: readonly PlanRect[],
  openings: readonly Opening[],
): WallSegment[] {
  const walls: WallSegment[] = [];
  for (const r of footprint) {
    const sides = [
      ['x', r.z0, r.x0, r.x1, 'z1'],
      ['x', r.z1, r.x0, r.x1, 'z0'],
      ['z', r.x0, r.z0, r.z1, 'x1'],
      ['z', r.x1, r.z0, r.z1, 'x0'],
    ] as const;
    for (const [axis, fixed, start, end, opposite] of sides) {
      let intervals: [number, number][] = [[start, end]];
      for (const other of footprint) {
        if (other !== r && Math.abs(other[opposite] - fixed) < EPSILON) {
          intervals =
            axis === 'x'
              ? cutIntervals(intervals, other.x0, other.x1)
              : cutIntervals(intervals, other.z0, other.z1);
        }
      }
      for (const { point, radius } of openings) {
        const side = axis === 'x' ? point.z : point.x;
        if (Math.abs(side - fixed) < EPSILON) {
          intervals = cutIntervals(intervals, point[axis] - radius, point[axis] + radius);
        }
      }
      for (const [from, to] of intervals) {
        walls.push({ axis, fixed, from, to });
      }
    }
  }
  return walls;
}

/**
 * Gaps in a place's walls where gates and passages of its floor leave it. `floorOf` maps a
 * level to its floor, so links to another operator's record of the same floor open too;
 * without it only links within one level record do.
 */
export function openingsFor(
  place: StationPlace,
  links: readonly StationLink[],
  places: ReadonlyMap<StationPlace['id'], StationPlace>,
  floorOf?: (levelId: StationPlace['levelId']) => number | undefined,
) {
  const openings: Opening[] = [];
  const floor = floorOf?.(place.levelId);
  for (const link of links) {
    const from = link.fromPlaceId === place.id;
    const peer = from ? link.toPlaceId : link.toPlaceId === place.id ? link.fromPlaceId : null;
    const other = peer && places.get(peer);
    const sameLevel = other && other.levelId === place.levelId;
    const sameFloor =
      other &&
      floor !== undefined &&
      other.levelId !== place.levelId &&
      floorOf?.(other.levelId) === floor;
    if (other && (sameLevel || sameFloor) && (link.kind === 'gate' || link.kind === 'passage')) {
      openings.push({
        point: sameLevel
          ? linkPorts(link, place, other)[0]
          : nearestPorts(place, other, link.position)[0],
        radius: link.kind === 'gate' ? 1.65 : 1.0,
      });
    }
  }
  return openings;
}

/** Width of a schematic same-floor walkway, model units (Lab B `horizontalSpan`). */
export const PASSAGE_WIDTH = 1.85;
/** Ends closer than this touch; the opening in their walls already shows the way through. */
const PASSAGE_MIN_GAP = 0.2;

export interface PassageSpan {
  link: StationLink;
  from: StationPlace;
  to: StationPlace;
  /** Edge of `from` facing `to`, and edge of `to` facing `from`. */
  start: PlanPoint;
  end: PlanPoint;
}

/**
 * Same-floor passages whose two places neither touch nor lie in one place: the walk between
 * them gets a walkway from edge to edge (Lab B). Only that the places connect is recorded —
 * the walkway's course is schematic. `floorOf` maps a level to its floor (ordinal), so
 * places of different operators' records of one floor count as one floor. Street entrances
 * and roadways are left out: they are not decks.
 */
export function passageSpans(
  links: readonly StationLink[],
  places: ReadonlyMap<StationPlace['id'], StationPlace>,
  floorOf: (levelId: StationPlace['levelId']) => number | undefined,
): PassageSpan[] {
  const decks = [...places.values()].filter(
    ({ kind, fareZone }) => kind !== 'entrance' && kind !== 'landing' && fareZone !== 'roadway',
  );
  return links.flatMap((link) => {
    const from = places.get(link.fromPlaceId);
    const to = places.get(link.toPlaceId);
    if (
      link.kind !== 'passage' ||
      !from ||
      !to ||
      from.id === to.id ||
      [from, to].some(({ kind, fareZone }) => kind === 'entrance' || fareZone === 'roadway')
    ) {
      return [];
    }
    const floor = floorOf(from.levelId);
    if (floor === undefined || floor !== floorOf(to.levelId)) {
      return [];
    }
    // Facing edges, also when the two places sit on different operators' records of a floor.
    const [start, end] = nearestPorts(from, to, link.position);
    if (separation(start, end) < PASSAGE_MIN_GAP) {
      return [];
    }
    const covered = decks.some(
      (place) =>
        floorOf(place.levelId) === floor &&
        place.footprint.some((r) => pointInRect(r, start)) &&
        place.footprint.some((r) => pointInRect(r, end)),
    );
    return covered ? [] : [{ link, from, to, start, end }];
  });
}
