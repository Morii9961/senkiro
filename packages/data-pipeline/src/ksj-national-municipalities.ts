/**
 * Municipality geometry for the national catalogue (P4-S1): simplification that keeps common
 * borders common, and the municipality of a point with an honest "too close to call".
 */
import { approximateRingArea, type LonLatPair } from './ksj-national-reader.ts';
import { simplifyCoords } from './osm-pbf-reader.ts';

export type PolygonRings = readonly (readonly LonLatPair[])[];

/**
 * Simplifies many polygons at once. Rings are cut where three or more borders meet; each piece
 * is simplified once and reused by both neighbours, so no gap or overlap opens between them.
 * `tolerance` is in degrees; outer rings smaller than `minArea` (see
 * {@link approximateRingArea}) are dropped together with their holes. A polygon list that would
 * vanish keeps its largest polygon at source precision.
 */
export function simplifySharedBorders(
  groups: readonly (readonly PolygonRings[])[],
  tolerance: number,
  minArea: number,
): LonLatPair[][][][] {
  const ids = new Map<string, number>();
  const points: LonLatPair[] = [];
  const idOf = (point: LonLatPair): number => {
    const key = `${point[0]},${point[1]}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = points.length;
      ids.set(key, id);
      points.push(point);
    }
    return id;
  };
  /** Open rings as point IDs, without repeated points. */
  const toIds = (ring: readonly LonLatPair[]): number[] => {
    const out: number[] = [];
    for (const point of ring) {
      const id = idOf(point);
      if (out[out.length - 1] !== id) {
        out.push(id);
      }
    }
    while (out.length > 1 && out[0] === out[out.length - 1]) {
      out.pop();
    }
    return out;
  };
  const rings = groups.map((polygons) => polygons.map((polygon) => polygon.map(toIds)));

  // A point is a junction when it has more than two different neighbours over all rings.
  const neighbours = new Int32Array(points.length * 2).fill(-1);
  const junction = new Uint8Array(points.length);
  const link = (at: number, other: number): void => {
    const a = neighbours[at * 2] as number;
    const b = neighbours[at * 2 + 1] as number;
    if (a === other || b === other) {
      return;
    }
    if (a === -1) {
      neighbours[at * 2] = other;
    } else if (b === -1) {
      neighbours[at * 2 + 1] = other;
    } else {
      junction[at] = 1;
    }
  };
  for (const ring of rings.flat(2)) {
    for (const [i, id] of ring.entries()) {
      link(id, ring[(i + 1) % ring.length] as number);
      link(id, ring[(i + ring.length - 1) % ring.length] as number);
    }
  }

  const pieces = new Map<string, readonly LonLatPair[]>();
  const simplifyPiece = (piece: readonly number[]): readonly LonLatPair[] => {
    const start = [piece[0], piece[1]] as [number, number];
    const end = [piece[piece.length - 1], piece[piece.length - 2]] as [number, number];
    const forward = start[0] < end[0] || (start[0] === end[0] && start[1] <= end[1]);
    // The first edge of a piece belongs to no other piece.
    const key = (forward ? start : end).join();
    let line = pieces.get(key);
    if (line === undefined) {
      const ordered = forward ? piece : [...piece].reverse();
      line = simplifyCoords(
        ordered.map((id) => points[id] as LonLatPair),
        tolerance,
      );
      pieces.set(key, line);
    }
    return forward ? line : [...line].reverse();
  };
  const simplifyRing = (ring: readonly number[]): LonLatPair[] => {
    if (ring.length < 3) {
      return [];
    }
    let from = ring.findIndex((id) => junction[id] === 1);
    if (from === -1) {
      from = ring.indexOf(ring.reduce((min, id) => Math.min(min, id)));
    }
    const rotated = [...ring.slice(from), ...ring.slice(0, from), ring[from] as number];
    const out: LonLatPair[] = [points[rotated[0] as number] as LonLatPair];
    let begin = 0;
    for (let i = 1; i < rotated.length; i++) {
      if (i === rotated.length - 1 || junction[rotated[i] as number] === 1) {
        out.push(...simplifyPiece(rotated.slice(begin, i + 1)).slice(1));
        begin = i;
      }
    }
    return out;
  };

  return rings.map((polygons, groupIndex) => {
    const kept = polygons.flatMap((polygon): LonLatPair[][][] => {
      const [outer, ...holes] = polygon.map(simplifyRing);
      if (outer === undefined || outer.length < 4 || approximateRingArea(outer) < minArea) {
        return [];
      }
      return [[outer, ...holes.filter((h) => h.length >= 4 && approximateRingArea(h) >= minArea)]];
    });
    if (kept.length > 0) {
      return kept;
    }
    let largest: PolygonRings | undefined;
    for (const polygon of groups[groupIndex] ?? []) {
      const area = approximateRingArea(polygon[0] ?? []);
      if (largest === undefined || area > approximateRingArea(largest[0] ?? [])) {
        largest = polygon;
      }
    }
    return largest === undefined ? [] : [largest.map((ring) => [...ring])];
  });
}

type Box = readonly [number, number, number, number];

export function ringBounds(ring: readonly LonLatPair[]): Box {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const [lon, lat] of ring) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return [west, south, east, north];
}

export function pointInRing([x, y]: LonLatPair, ring: readonly LonLatPair[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as LonLatPair;
    const [xj, yj] = ring[j] as LonLatPair;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Metres (local equirectangular) from a point to the nearest edge of a ring. */
export function ringDistanceMeters(point: LonLatPair, ring: readonly LonLatPair[]): number {
  const mx = 111_320 * Math.cos((point[1] * Math.PI) / 180);
  const my = 110_574;
  let best = Infinity;
  for (let i = 0; i + 1 < ring.length; i++) {
    const a = ring[i] as LonLatPair;
    const b = ring[i + 1] as LonLatPair;
    const ax = (a[0] - point[0]) * mx;
    const ay = (a[1] - point[1]) * my;
    const dx = (b[0] - a[0]) * mx;
    const dy = (b[1] - a[1]) * my;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** An area a point lies in (`inside`) or within the buffer of. */
export interface AreaCandidate {
  readonly code: string;
  readonly inside: boolean;
  /** Metres to the area's border. */
  readonly meters: number;
}

export interface AreaIndex {
  candidates(point: LonLatPair): AreaCandidate[];
}

/** Index of source-precision areas for {@link AreaIndex.candidates}. */
export function indexAreas(
  areas: readonly { readonly code: string; readonly polygons: readonly PolygonRings[] }[],
  bufferMeters: number,
): AreaIndex {
  const indexed = areas.map(({ code, polygons }) => ({
    code,
    rings: polygons.flat().map((ring) => ({ ring, box: ringBounds(ring) })),
  }));
  return {
    candidates(point) {
      const padLat = bufferMeters / 110_000;
      const padLon = padLat / Math.cos((point[1] * Math.PI) / 180);
      return indexed.flatMap(({ code, rings }): AreaCandidate[] => {
        // Even-odd over all rings: holes cancel out.
        let inside = false;
        let meters = Infinity;
        for (const { ring, box } of rings) {
          if (
            point[0] < box[0] - padLon ||
            point[0] > box[2] + padLon ||
            point[1] < box[1] - padLat ||
            point[1] > box[3] + padLat
          ) {
            continue;
          }
          if (pointInRing(point, ring)) {
            inside = !inside;
          }
          meters = Math.min(meters, ringDistanceMeters(point, ring));
        }
        return inside || meters < bufferMeters
          ? [{ code, inside, meters: Math.round(meters) }]
          : [];
      });
    },
  };
}

export type AreaDecision =
  | { readonly code: string; readonly reason: null }
  | { readonly code: null; readonly reason: 'border' | 'outside' | 'unowned-land' };

/**
 * The area of a point, or `null` when another area lies within the buffer, when no area holds
 * it, or when it stands on land no municipality owns (`PP000`). Being near unowned land or the
 * coast does not make a point ambiguous.
 */
export function decideArea(candidates: readonly AreaCandidate[]): AreaDecision {
  const inside = candidates.filter((c) => c.inside);
  if (inside.length === 0) {
    return { code: null, reason: 'outside' };
  }
  const owned = candidates.filter((c) => !c.code.endsWith('000'));
  if (!inside.some((c) => !c.code.endsWith('000'))) {
    return { code: null, reason: 'unowned-land' };
  }
  const only = owned[0];
  return owned.length === 1 && only !== undefined
    ? { code: only.code, reason: null }
    : { code: null, reason: 'border' };
}

/** A point well inside a polygon: the grid point farthest from its border. */
export function polygonLabelPoint(polygon: PolygonRings, steps = 24): LonLatPair {
  const outer = polygon[0];
  if (outer === undefined) {
    throw new Error('A polygon needs an outer ring');
  }
  const [west, south, east, north] = ringBounds(outer);
  let best: LonLatPair | undefined;
  let bestMeters = -1;
  for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const point: LonLatPair = [
        west + ((east - west) * i) / steps,
        south + ((north - south) * j) / steps,
      ];
      if (polygon.filter((ring) => pointInRing(point, ring)).length !== 1) {
        continue;
      }
      const meters = Math.min(...polygon.map((ring) => ringDistanceMeters(point, ring)));
      if (meters > bestMeters) {
        best = point;
        bestMeters = meters;
      }
    }
  }
  if (best !== undefined) {
    return best;
  }
  if (steps < 200) {
    return polygonLabelPoint(polygon, steps * 3);
  }
  return outer[0] as LonLatPair;
}
