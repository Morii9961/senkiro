/**
 * OSM street scene → draped surfaces and instances for one tile.
 *
 * | output        | chunk  | content                                                           |
 * |---------------|--------|-------------------------------------------------------------------|
 * | carriageways  | `ROAD` | road ribbons + junction discs                                     |
 * | crosswalks    | `XWLK` | marked crossings (ways, or nodes across the nearest road)         |
 * | curbs         | `CURB` | curb stones (top + road-side face) and sidewalk edge faces        |
 * | water         | `WATR` | water areas and river/canal ribbons                               |
 * | sidewalks     | `WALK` | sidewalks, footways, pedestrian areas (SENK3D extension chunk)    |
 * | rail trackbed | `RAIL` | ground-level railway trackbed corridors (SENK3D extension chunk)  |
 * | instances     | `INST` | street lights, trees, street furniture on the terrain             |
 *
 * Every surface is draped coplanar with the terrain triangles (see `geometry/drape.ts`); layer
 * offsets keep coincident layers apart. Bridges, viaducts and tunnels are never draped.
 */

import {
  CITY_TILE_SIZE_M,
  type DrapedSurface,
  STREET_INSTANCE_KIND,
  type StreetInstances,
  type TileIndex,
} from '@senkiro/city-3d-core';
import earcut from 'earcut';
import {
  addCoastalWater,
  DRAPE_OFFSETS_M,
  type DrapeStats,
  drapeTriangles,
  planarUv,
} from './geometry/drape.ts';
import { SurfaceBuilder } from './geometry/mesh-builder.ts';
import { signedArea2 } from './geometry/polygon.ts';
import { discTriangles, offsetPolyline, ribbonTriangles } from './geometry/stroke.ts';
import type { TerrainField } from './geometry/terrain-field.ts';
import type {
  AreaFeature,
  LineFeature,
  OsmFeatures,
  PointFeature,
  RoadFeature,
} from './osm/osm-features.ts';

const SIDEWALK_WIDTH_M = 2.5;
const CURB_WIDTH_M = 0.15;
/** Vertical deviation from the ground profile allowed when merging curb-face segments. */
const LIP_TOLERANCE_M = 0.01;
const FEATURE_MARGIN_M = 40;
/** An OSM point this close to a PLATEAU object of the same kind is the same object. */
const SAME_OBJECT_M = 3;
/** Nominal model heights used to turn surveyed heights into instance scales. */
export const NOMINAL_TREE_HEIGHT_M = 8;

export interface ScenePoint {
  readonly id: string;
  readonly kind: 'tree' | 'streetlight' | 'furniture';
  readonly e: number;
  readonly n: number;
  readonly heightM: number | null;
  readonly variant: number;
  readonly attributionId: string;
}

export interface StreetSceneTile {
  readonly roads: DrapedSurface | null;
  readonly crosswalks: DrapedSurface | null;
  readonly curbs: DrapedSurface | null;
  readonly water: DrapedSurface | null;
  readonly sidewalks: DrapedSurface | null;
  readonly railBeds: DrapedSurface | null;
  readonly instances: StreetInstances | null;
  readonly attributionIds: readonly string[];
  readonly stats: {
    readonly roadTriangles: number;
    readonly crosswalkTriangles: number;
    readonly curbTriangles: number;
    readonly waterTriangles: number;
    readonly sidewalkTriangles: number;
    readonly railTriangles: number;
    readonly instances: Readonly<Record<'streetlight' | 'tree' | 'furniture', number>>;
    readonly noDataPieces: number;
  };
}

interface Bbox {
  minE: number;
  minN: number;
  maxE: number;
  maxN: number;
}

function bboxOf(points: readonly number[]): Bbox {
  const b = { minE: Infinity, minN: Infinity, maxE: -Infinity, maxN: -Infinity };
  for (let i = 0; i < points.length; i += 2) {
    b.minE = Math.min(b.minE, points[i] as number);
    b.maxE = Math.max(b.maxE, points[i] as number);
    b.minN = Math.min(b.minN, points[i + 1] as number);
    b.maxN = Math.max(b.maxN, points[i + 1] as number);
  }
  return b;
}

function touches(b: Bbox, tile: TileIndex, margin: number): boolean {
  const minE = tile.tx * CITY_TILE_SIZE_M - margin;
  const minN = tile.ty * CITY_TILE_SIZE_M - margin;
  return !(
    b.maxE < minE ||
    b.minE > minE + CITY_TILE_SIZE_M + 2 * margin ||
    b.maxN < minN ||
    b.minN > minN + CITY_TILE_SIZE_M + 2 * margin
  );
}

function toLocal(points: readonly number[], tile: TileIndex): number[] {
  const e0 = tile.tx * CITY_TILE_SIZE_M;
  const n0 = tile.ty * CITY_TILE_SIZE_M;
  return points.map((v, i) => v - (i % 2 === 0 ? e0 : n0));
}

function pathLength(pts: readonly number[]): number {
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) {
    len += Math.hypot(
      (pts[i] as number) - (pts[i - 2] as number),
      (pts[i + 1] as number) - (pts[i - 1] as number),
    );
  }
  return len;
}

/** Sub-polyline between arc lengths [from, to]. */
function slicePolyline(pts: readonly number[], from: number, to: number): number[] {
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const x0 = pts[i] as number;
    const y0 = pts[i + 1] as number;
    const x1 = pts[i + 2] as number;
    const y1 = pts[i + 3] as number;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const a = Math.max(from, acc);
    const b = Math.min(to, acc + len);
    if (b > a && len > 0) {
      const ta = (a - acc) / len;
      const tb = (b - acc) / len;
      if (out.length === 0) {
        out.push(x0 + (x1 - x0) * ta, y0 + (y1 - y0) * ta);
      }
      out.push(x0 + (x1 - x0) * tb, y0 + (y1 - y0) * tb);
    }
    acc += len;
  }
  return out;
}

/** Part of a local segment inside the tile square: [ax, ay, bx, by, start fraction] or `null`. */
function clipSegmentToTile(
  s: readonly [number, number, number, number],
): [number, number, number, number, number] | null {
  let t0 = 0;
  let t1 = 1;
  for (const axis of [0, 1] as const) {
    const a = s[axis];
    const d = s[axis === 0 ? 2 : 3] - a;
    if (d === 0) {
      if (a < 0 || a > CITY_TILE_SIZE_M) {
        return null;
      }
      continue;
    }
    const near = (0 - a) / d;
    const far = (CITY_TILE_SIZE_M - a) / d;
    t0 = Math.max(t0, Math.min(near, far));
    t1 = Math.min(t1, Math.max(near, far));
  }
  if (t1 - t0 <= 1e-9) {
    return null;
  }
  const dx = s[2] - s[0];
  const dy = s[3] - s[1];
  return [s[0] + dx * t0, s[1] + dy * t0, s[0] + dx * t1, s[1] + dy * t1, t0];
}

/** Driveways and shared streets do not interrupt the pavement beside a main road. */
const PAVEMENT_CONTINUES_ACROSS = new Set(['service', 'living_street']);

/**
 * OSM draws footways to the centre line of the road they meet. Raised paving must stop at the edge
 * of the carriageway, so the stretch within half a road width of each crossing is removed.
 */
function cutAtCarriageways(
  walk: LineFeature,
  roads: readonly RoadFeature[],
  boxes: readonly Bbox[],
): LineFeature[] {
  const box = bboxOf(walk.points);
  const gaps: [number, number][] = [];
  roads.forEach((road, r) => {
    const b = boxes[r] as Bbox;
    if (
      PAVEMENT_CONTINUES_ACROSS.has(road.highway) ||
      b.maxE < box.minE - 1 ||
      b.minE > box.maxE + 1 ||
      b.maxN < box.minN - 1 ||
      b.minN > box.maxN + 1
    ) {
      return;
    }
    const q = road.points;
    let along = 0;
    for (let i = 0; i + 3 < walk.points.length; i += 2) {
      const [px, py, p1x, p1y] = walk.points.slice(i, i + 4) as [number, number, number, number];
      const [ux, uy] = [p1x - px, p1y - py];
      const len = Math.hypot(ux, uy);
      for (let k = 0; k + 3 < q.length; k += 2) {
        const [qx, qy, q1x, q1y] = q.slice(k, k + 4) as [number, number, number, number];
        const [vx, vy] = [q1x - qx, q1y - qy];
        const cross = ux * vy - uy * vx;
        const sin = Math.abs(cross) / (len * Math.hypot(vx, vy) || 1);
        if (sin < 0.05) {
          continue; // running alongside, not across
        }
        const t = ((qx - px) * vy - (qy - py) * vx) / cross;
        const u = ((qx - px) * uy - (qy - py) * ux) / cross;
        if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
          const half = road.width / 2 / Math.max(sin, 0.35);
          gaps.push([along + t * len - half, along + t * len + half]);
        }
      }
      along += len;
    }
  });
  if (gaps.length === 0) {
    return [walk];
  }
  const total = pathLength(walk.points);
  const out: LineFeature[] = [];
  let from = 0;
  for (const [a, b] of [...gaps.sort((x, y) => x[0] - y[0]), [total, total] as [number, number]]) {
    if (a - from > 0.5) {
      out.push({ ...walk, points: slicePolyline(walk.points, from, Math.min(a, total)) });
    }
    from = Math.max(from, b);
  }
  return out;
}

function vertexKey(e: number, n: number): string {
  return `${Math.round(e * 100)},${Math.round(n * 100)}`;
}

export class StreetSceneCompiler {
  readonly #f: OsmFeatures;
  readonly #points: readonly ScenePoint[];
  readonly #osmAttributionIds: readonly string[];
  readonly #roadBoxes: Bbox[];
  /** Plane vertex → widest road half-width meeting there, for vertices shared by ≥ 2 roads. */
  readonly #junctions = new Map<string, number>();
  /** Footways with the stretches that cross a carriageway removed. */
  readonly #footways: LineFeature[];
  readonly #junctionPoints: [e: number, n: number, halfWidth: number][] = [];

  constructor(
    features: OsmFeatures,
    points: readonly ScenePoint[],
    osmAttributionIds: readonly string[],
  ) {
    this.#f = features;
    this.#points = points;
    this.#osmAttributionIds = osmAttributionIds;
    this.#roadBoxes = features.roads.map((r) => bboxOf(r.points));
    this.#footways = features.sidewalks.flatMap((walk) =>
      cutAtCarriageways(walk, features.roads, this.#roadBoxes),
    );
    const counts = new Map<string, { roads: Set<string>; half: number; e: number; n: number }>();
    for (const road of features.roads) {
      for (let i = 0; i < road.points.length; i += 2) {
        const key = vertexKey(road.points[i] as number, road.points[i + 1] as number);
        const entry = counts.get(key) ?? {
          roads: new Set<string>(),
          half: 0,
          e: road.points[i] as number,
          n: road.points[i + 1] as number,
        };
        entry.roads.add(road.id);
        entry.half = Math.max(entry.half, road.width / 2);
        counts.set(key, entry);
      }
    }
    for (const [key, entry] of counts) {
      if (entry.roads.size >= 2) {
        this.#junctions.set(key, entry.half);
        this.#junctionPoints.push([entry.e, entry.n, entry.half]);
      }
    }
  }

  /** Pieces of a road between junctions, trimmed so sidewalks stop short of crossing roads. */
  #sidewalkPieces(road: RoadFeature): number[][] {
    const pts = road.points;
    const pieces: number[][] = [];
    let start = 0;
    let startTrim = 0;
    const n = pts.length / 2;
    for (let i = 0; i < n; i += 1) {
      const half = this.#junctions.get(vertexKey(pts[i * 2] as number, pts[i * 2 + 1] as number));
      const isEnd = i === n - 1;
      if (half === undefined && !isEnd) {
        continue;
      }
      if (i > start) {
        const piece = pts.slice(start * 2, i * 2 + 2);
        const len = pathLength(piece);
        const endTrim = half === undefined ? 0 : half + SIDEWALK_WIDTH_M;
        if (len > startTrim + endTrim + 1) {
          pieces.push(slicePolyline(piece, startTrim, len - endTrim));
        }
      }
      start = i;
      startTrim = half === undefined ? 0 : half + SIDEWALK_WIDTH_M;
    }
    return pieces;
  }

  compileTile(tile: TileIndex, terrain: TerrainField, field = terrain): StreetSceneTile {
    const road = new SurfaceBuilder();
    const xwalk = new SurfaceBuilder();
    const curb = new SurfaceBuilder();
    const water = new SurfaceBuilder();
    const walk = new SurfaceBuilder();
    const rail = new SurfaceBuilder();
    const stats: DrapeStats = { triangles: 0, noDataPieces: 0 };
    const drape = (
      tris: number[],
      builder: SurfaceBuilder,
      offsetM: number,
      uv = planarUv,
    ): void => {
      const isWater = builder === water;
      drapeTriangles(
        isWater ? terrain : field,
        tile,
        tris,
        builder,
        {
          offsetM,
          uv,
          skipCoveredWater: isWater && terrain !== field,
        },
        stats,
      );
    };
    const tileE = tile.tx * CITY_TILE_SIZE_M;
    const tileN = tile.ty * CITY_TILE_SIZE_M;
    /**
     * Vertical face along a local polyline from `top` to `bottom` offsets above the terrain, facing
     * left (`side` 1) or right (`side` −1) of the line. It follows the exact ground profile.
     */
    const lip = (
      points: readonly number[],
      side: 1 | -1,
      topOffset: number,
      bottomOffset: number,
    ): void => {
      const face = topOffset - bottomOffset;
      let along = 0;
      for (let i = 0; i + 3 < points.length; i += 2) {
        const seg = points.slice(i, i + 4) as [number, number, number, number];
        const len = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]);
        const cut = clipSegmentToTile(seg);
        if (cut && len > 1e-6) {
          const [ax, ay, bx, by, t0] = cut;
          const cutLen = Math.hypot(bx - ax, by - ay);
          const start = along + t0 * len;
          const profile =
            field.profile(ax + tileE, ay + tileN, bx + tileE, by + tileN, LIP_TOLERANCE_M) ?? [];
          if (profile.length === 0) {
            stats.noDataPieces += 1;
          }
          for (let k = 0; k + 1 < profile.length; k += 1) {
            const [ta, ga] = profile[k] as [number, number];
            const [tb, gb] = profile[k + 1] as [number, number];
            const at = (t: number, up: number, v: number): number =>
              curb.vertex(ax + (bx - ax) * t, ay + (by - ay) * t, up, start + t * cutLen, v);
            const v0 = at(ta, ga + topOffset, face);
            const v1 = at(tb, gb + topOffset, face);
            const v2 = at(tb, gb + bottomOffset, 0);
            const v3 = at(ta, ga + bottomOffset, 0);
            if (side > 0) {
              curb.triangle(v0, v1, v2);
              curb.triangle(v0, v2, v3);
            } else {
              curb.triangle(v0, v2, v1);
              curb.triangle(v0, v3, v2);
            }
          }
        }
        along += len;
      }
    };

    const roads = this.#f.roads.filter((_, i) =>
      touches(this.#roadBoxes[i] as Bbox, tile, FEATURE_MARGIN_M),
    );
    /** Closes both ends of a paved ribbon given its left and right edges. */
    const caps = (left: readonly number[], right: readonly number[]): void => {
      const n = left.length;
      if (n >= 4 && right.length === n) {
        lip([...left.slice(0, 2), ...right.slice(0, 2)], -1, DRAPE_OFFSETS_M.sidewalk, -0.05);
        lip([...left.slice(n - 2), ...right.slice(n - 2)], 1, DRAPE_OFFSETS_M.sidewalk, -0.05);
      }
    };

    for (const r of roads) {
      const local = toLocal(r.points, tile);
      drape(ribbonTriangles(local, { width: r.width }), road, DRAPE_OFFSETS_M.road);
      for (const [side, has] of [
        [1, r.sidewalkLeft],
        [-1, r.sidewalkRight],
      ] as const) {
        if (!has) {
          continue;
        }
        for (const piece of this.#sidewalkPieces(r)) {
          const lp = toLocal(piece, tile);
          const half = r.width / 2;
          drape(
            ribbonTriangles(lp, {
              width: SIDEWALK_WIDTH_M,
              offset: side * (half + SIDEWALK_WIDTH_M / 2),
            }),
            walk,
            DRAPE_OFFSETS_M.sidewalk,
          );
          drape(
            ribbonTriangles(lp, { width: CURB_WIDTH_M, offset: side * (half + CURB_WIDTH_M / 2) }),
            curb,
            DRAPE_OFFSETS_M.curbTop,
          );
          lip(
            offsetPolyline(lp, side * half),
            side > 0 ? -1 : 1, // the curb stone's face looks at the carriageway
            DRAPE_OFFSETS_M.curbTop,
            DRAPE_OFFSETS_M.road - 0.02,
          );
          lip(
            offsetPolyline(lp, side * (half + SIDEWALK_WIDTH_M)),
            side,
            DRAPE_OFFSETS_M.sidewalk,
            -0.05,
          );
          const outer = offsetPolyline(lp, side * (half + SIDEWALK_WIDTH_M));
          const inner = offsetPolyline(lp, side * half);
          caps(side > 0 ? outer : inner, side > 0 ? inner : outer);
        }
      }
    }

    // One disc per junction closes the notches between the ribbons that meet there.
    for (const [e, n, half] of this.#junctionPoints) {
      if (touches({ minE: e, minN: n, maxE: e, maxN: n }, tile, half)) {
        drape(discTriangles(e - tileE, n - tileN, half), road, DRAPE_OFFSETS_M.road);
      }
    }

    const lines = (list: readonly LineFeature[]): LineFeature[] =>
      list.filter((l) => touches(bboxOf(l.points), tile, FEATURE_MARGIN_M));
    const areas = (list: readonly AreaFeature[]): AreaFeature[] =>
      list.filter((a) => touches(bboxOf(a.outer), tile, FEATURE_MARGIN_M));
    const areaTriangles = (a: AreaFeature): number[] => {
      const flat = toLocal(a.outer, tile);
      const holes: number[] = [];
      for (const h of a.holes) {
        holes.push(flat.length / 2);
        flat.push(...toLocal(h, tile));
      }
      const tris: number[] = [];
      for (const i of earcut(flat, holes, 2)) {
        tris.push(flat[i * 2] as number, flat[i * 2 + 1] as number);
      }
      return tris;
    };

    for (const s of lines(this.#footways)) {
      const lp = toLocal(s.points, tile);
      drape(ribbonTriangles(lp, { width: s.width }), walk, DRAPE_OFFSETS_M.sidewalk);
      const left = offsetPolyline(lp, s.width / 2);
      const right = offsetPolyline(lp, -s.width / 2);
      lip(left, 1, DRAPE_OFFSETS_M.sidewalk, -0.05);
      lip(right, -1, DRAPE_OFFSETS_M.sidewalk, -0.05);
      caps(left, right);
    }
    for (const a of areas(this.#f.pedestrianAreas)) {
      drape(areaTriangles(a), walk, DRAPE_OFFSETS_M.sidewalk);
      const ring = toLocal(a.outer, tile);
      const outward = signedArea2(ring) > 0 ? -1 : 1;
      lip(
        [...ring, ring[0] as number, ring[1] as number],
        outward,
        DRAPE_OFFSETS_M.sidewalk,
        -0.05,
      );
    }
    for (const k of lines(this.#f.kerbs)) {
      const lp = toLocal(k.points, tile);
      drape(ribbonTriangles(lp, { width: CURB_WIDTH_M }), curb, DRAPE_OFFSETS_M.curbTop);
      lip(offsetPolyline(lp, CURB_WIDTH_M / 2), 1, DRAPE_OFFSETS_M.curbTop, -0.05);
      lip(offsetPolyline(lp, -CURB_WIDTH_M / 2), -1, DRAPE_OFFSETS_M.curbTop, -0.05);
    }

    // Crosswalks: u runs along the pedestrian direction, i.e. across the painted stripes.
    const crossingWays = lines(this.#f.crossings);
    for (const c of crossingWays) {
      const lp = toLocal(c.points, tile);
      const x0 = lp[0] as number;
      const y0 = lp[1] as number;
      const dx = (lp[lp.length - 2] as number) - x0;
      const dy = (lp[lp.length - 1] as number) - y0;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      drape(ribbonTriangles(lp, { width: c.width }), xwalk, DRAPE_OFFSETS_M.crosswalk, (e, n) => [
        (e - x0) * ux + (n - y0) * uy,
        -(e - x0) * uy + (n - y0) * ux,
      ]);
    }
    for (const p of this.#f.points) {
      if (
        p.kind !== 'crossing' ||
        !touches({ minE: p.e, minN: p.n, maxE: p.e, maxN: p.n }, tile, 8)
      ) {
        continue;
      }
      const nearWay = this.#f.crossings.some((c) => {
        for (let i = 0; i < c.points.length; i += 2) {
          if (Math.hypot((c.points[i] as number) - p.e, (c.points[i + 1] as number) - p.n) < 6) {
            return true;
          }
        }
        return false;
      });
      const nearest = nearestRoad(roads, p.e, p.n, 3);
      if (nearWay || !nearest) {
        continue;
      }
      // Stripes across the road: the pedestrian direction is the road normal.
      const [rx, ry] = nearest.direction;
      const nx = -ry;
      const ny = rx;
      const half = nearest.road.width / 2 + 0.5;
      const cx = p.e - tileE;
      const cy = p.n - tileN;
      const sx = cx - nx * half;
      const sy = cy - ny * half;
      const line = [sx, sy, cx + nx * half, cy + ny * half];
      drape(ribbonTriangles(line, { width: 4 }), xwalk, DRAPE_OFFSETS_M.crosswalk, (e, n) => [
        (e - sx) * nx + (n - sy) * ny,
        (e - cx) * rx + (n - cy) * ry,
      ]);
    }

    for (const r of lines(this.#f.railways)) {
      drape(
        ribbonTriangles(toLocal(r.points, tile), { width: r.width }),
        rail,
        DRAPE_OFFSETS_M.rail,
      );
    }
    for (const a of areas(this.#f.waterAreas)) {
      drape(areaTriangles(a), water, DRAPE_OFFSETS_M.water);
    }
    for (const w of lines(this.#f.waterLines)) {
      drape(
        ribbonTriangles(toLocal(w.points, tile), { width: w.width }),
        water,
        DRAPE_OFFSETS_M.water,
      );
    }

    if (field !== terrain) {
      addCoastalWater(terrain, tile, water, curb);
    }
    const instances = this.#instances(tile, terrain, roads);
    const attribution = new Set<string>();
    const built = {
      roads: road.build(),
      crosswalks: xwalk.build(),
      curbs: curb.build(),
      water: water.build(),
      sidewalks: walk.build(),
      railBeds: rail.build(),
    };
    if (Object.values(built).some((s) => s !== null) || instances.osmCount > 0) {
      for (const id of this.#osmAttributionIds) {
        attribution.add(id);
      }
    }
    for (const id of instances.plateauAttributionIds) {
      attribution.add(id);
    }
    return {
      ...built,
      instances: instances.set,
      attributionIds: [...attribution].sort(),
      stats: {
        roadTriangles: road.triangleCount,
        crosswalkTriangles: xwalk.triangleCount,
        curbTriangles: curb.triangleCount,
        waterTriangles: water.triangleCount,
        sidewalkTriangles: walk.triangleCount,
        railTriangles: rail.triangleCount,
        instances: instances.counts,
        noDataPieces: stats.noDataPieces,
      },
    };
  }

  #instances(
    tile: TileIndex,
    field: TerrainField,
    roads: readonly RoadFeature[],
  ): {
    set: StreetInstances | null;
    counts: Record<'streetlight' | 'tree' | 'furniture', number>;
    osmCount: number;
    plateauAttributionIds: string[];
  } {
    const tileE = tile.tx * CITY_TILE_SIZE_M;
    const tileN = tile.ty * CITY_TILE_SIZE_M;
    const inTile = (e: number, n: number): boolean =>
      e >= tileE && e < tileE + CITY_TILE_SIZE_M && n >= tileN && n < tileN + CITY_TILE_SIZE_M;
    const plateau = this.#points.filter((p) => inTile(p.e, p.n));
    const osm: ScenePoint[] = this.#f.points
      .filter(
        (p): p is PointFeature & { kind: 'tree' | 'streetlight' | 'furniture' } =>
          p.kind !== 'crossing',
      )
      .filter((p) => inTile(p.e, p.n))
      // PLATEAU surveys win over OSM mappings of the same object.
      .filter(
        (p) =>
          !plateau.some(
            (q) => q.kind === p.kind && Math.hypot(q.e - p.e, q.n - p.n) < SAME_OBJECT_M,
          ),
      )
      .map((p) => ({
        id: p.id,
        kind: p.kind,
        e: p.e,
        n: p.n,
        heightM: p.heightM,
        variant: p.variant,
        attributionId: '',
      }));
    const all = [...plateau, ...osm].sort((a, b) => a.id.localeCompare(b.id));
    const positions: number[] = [];
    const yaw: number[] = [];
    const scale: number[] = [];
    const kind: number[] = [];
    const variant: number[] = [];
    const refs: (string | null)[] = [];
    const counts = { streetlight: 0, tree: 0, furniture: 0 };
    for (const p of all) {
      const z = field.tryHeightAt(p.e, p.n);
      if (Number.isNaN(z)) {
        continue;
      }
      let yawRad = ((hash32(p.id) % 3600) / 3600) * Math.PI * 2;
      if (p.kind === 'streetlight') {
        const near = nearestRoad(roads, p.e, p.n, 40);
        if (near) {
          yawRad = Math.atan2(near.point[1] - p.n, near.point[0] - p.e);
        }
      }
      const s =
        p.kind === 'tree' && p.heightM !== null
          ? Math.min(4, Math.max(0.3, p.heightM / NOMINAL_TREE_HEIGHT_M))
          : 1;
      positions.push(p.e - tileE, p.n - tileN, z);
      yaw.push(yawRad);
      scale.push(s);
      kind.push(
        p.kind === 'tree'
          ? STREET_INSTANCE_KIND.TREE
          : p.kind === 'streetlight'
            ? STREET_INSTANCE_KIND.STREETLIGHT
            : STREET_INSTANCE_KIND.STREET_FURNITURE,
      );
      variant.push(p.variant);
      refs.push(p.id);
      counts[p.kind] += 1;
    }
    return {
      set:
        kind.length === 0
          ? null
          : {
              positions: Float32Array.from(positions),
              yawRad: Float32Array.from(yaw),
              scale: Float32Array.from(scale),
              kind: Uint8Array.from(kind),
              variant: Uint16Array.from(variant),
              sourceRefs: refs,
            },
      counts,
      osmCount: osm.length,
      plateauAttributionIds: [...new Set(plateau.map((p) => p.attributionId))],
    };
  }
}

function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function nearestRoad(
  roads: readonly RoadFeature[],
  e: number,
  n: number,
  maxDist: number,
): { road: RoadFeature; point: [number, number]; direction: [number, number] } | null {
  let best: { road: RoadFeature; point: [number, number]; direction: [number, number] } | null =
    null;
  let bestD = maxDist;
  for (const road of roads) {
    const p = road.points;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i] as number;
      const ay = p[i + 1] as number;
      const dx = (p[i + 2] as number) - ax;
      const dy = (p[i + 3] as number) - ay;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) {
        continue;
      }
      const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - ay) * dy) / len2));
      const qx = ax + dx * t;
      const qy = ay + dy * t;
      const d = Math.hypot(e - qx, n - qy);
      if (d < bestD) {
        const len = Math.sqrt(len2);
        bestD = d;
        best = { road, point: [qx, qy], direction: [dx / len, dy / len] };
      }
    }
  }
  return best;
}
