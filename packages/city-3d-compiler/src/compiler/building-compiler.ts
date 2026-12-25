/**
 * Building compiler: PLATEAU buildings → SENK3D `BLDG` chunks. Each building goes to the tile that
 * contains its footprint centroid (tile-local coordinates may overhang, as the format allows). Only
 * a building that reaches further than the format's margin around that tile is cut: every tile it
 * touches then holds the piece inside its own square, under the same `gml:id`, and counts it once.
 *
 * - Geometry: LOD2 `boundedBy` surfaces (roof / wall / outer ceiling / outer floor), else the LOD1
 *   solid classified by normal. Ground and closure surfaces are not emitted.
 * - UVs in metres: walls (u along the wall, v above the building base), roofs (tile-local east,
 *   north) — the latter line up with the tile's aerial `r_{tx}_{ty}.jpg`.
 * - `aFacade` 1–7 and `aBldg` per vertex; the facade class is a deterministic inference from the
 *   PLATEAU usage code and height (PLATEAU does not survey facade materials).
 * - Slope skirts: wherever the terrain drops below the bottom outline, the wall continues down to
 *   0.3 m below the terrain, so no building hangs in the air and the terrain is never flattened.
 */

import {
  type BuildingMesh,
  type BuildingRecord,
  CITY_TILE_SIZE_M,
  type FacadeClassId,
  projectLonLatArray,
  TILE_LOCAL_MARGIN_M,
  type TileIndex,
  tileIndexForJprcs,
} from '@senkiro/city-3d-core';
import { type CompileContext, type PlaneRect, tilePlaneRect } from './context.ts';
import { BuildingMeshBuilder } from './geometry/mesh-builder.ts';
import { newellNormal, type PlanarTriangulation, triangulatePlanar3 } from './geometry/polygon.ts';
import type { TerrainField } from './geometry/terrain-field.ts';
import type { SurfaceKind } from './plateau/citygml-parser.ts';
import type { PlateauBuildingWithSource } from './plateau/plateau-source.ts';

export const SKIRT_BELOW_TERRAIN_M = 0.3;
const SKIRT_STEP_M = 2.5;
const BASE_EDGE_TOLERANCE_M = 0.25;

/** A building projected to the zone plane (absolute metres, T.P. heights). */
export interface ProjectedPolygon {
  readonly surface: SurfaceKind;
  readonly exterior: Float64Array;
  readonly interiors: readonly Float64Array[];
}

export interface ProjectedBuilding {
  readonly source: PlateauBuildingWithSource;
  readonly polygons: readonly ProjectedPolygon[];
  readonly centroidE: number;
  readonly centroidN: number;
  readonly baseZ: number;
  readonly topZ: number;
  readonly tile: TileIndex;
  /**
   * Set when the building does not fit the overhang allowed around `tile`: its horizontal extent
   * (absolute metres). Such a building is cut at the tile edges instead of going to `tile` alone.
   */
  readonly cutExtent?: PlaneRect;
}

function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function pick<T>(seed: number, weighted: readonly (readonly [T, number])[]): T {
  const total = weighted.reduce((s, [, w]) => s + w, 0);
  let r = ((seed % 10_000) / 10_000) * total;
  for (const [value, w] of weighted) {
    r -= w;
    if (r < 0) {
      return value;
    }
  }
  return (weighted[weighted.length - 1] as readonly [T, number])[0];
}

/**
 * Facade class from PLATEAU `bldg:usage` (Building_usage code list: 40x business/commercial,
 * 41x residential, 42x public, 43x–45x logistics/industry) and height. Deterministic per gml:id.
 */
export function inferFacadeClass(
  gmlId: string,
  usage: string | null,
  heightM: number,
): FacadeClassId {
  const seed = hash32(gmlId);
  const code = usage !== null ? Number(usage) : Number.NaN;
  const business = code >= 401 && code <= 404;
  const residential = code >= 411 && code <= 415;
  const publicUse = code >= 421 && code <= 422;
  const industrial = code >= 431 && code <= 452;
  if (business && heightM >= 60) {
    return pick<FacadeClassId>(seed, [
      [7, 70],
      [2, 20],
      [1, 10],
    ]);
  }
  if (business) {
    return pick<FacadeClassId>(seed, [
      [2, 40],
      [1, 35],
      [7, 25],
    ]);
  }
  if (residential && heightM < 12) {
    return pick<FacadeClassId>(seed, [
      [5, 45],
      [3, 45],
      [2, 10],
    ]);
  }
  if (residential) {
    return pick<FacadeClassId>(seed, [
      [2, 45],
      [1, 35],
      [3, 20],
    ]);
  }
  if (publicUse) {
    return pick<FacadeClassId>(seed, [
      [1, 50],
      [2, 30],
      [4, 20],
    ]);
  }
  if (industrial) {
    return pick<FacadeClassId>(seed, [
      [5, 60],
      [1, 40],
    ]);
  }
  return heightM < 12
    ? pick<FacadeClassId>(seed, [
        [3, 50],
        [5, 30],
        [1, 20],
      ])
    : pick<FacadeClassId>(seed, [
        [1, 45],
        [2, 40],
        [7, 15],
      ]);
}

const BASE_COLORS: Readonly<Record<FacadeClassId, readonly number[]>> = {
  1: [0xb9b6aeff, 0xa9a7a2ff, 0xc4c0b6ff, 0x9fa1a3ff],
  2: [0xcbbfa8ff, 0xb59b80ff, 0xd8d2c4ff, 0x9c8b7aff, 0xe0dcd2ff],
  3: [0xe6e1d6ff, 0xd9d0c0ff, 0xf0ece4ff, 0xcfc7b8ff],
  4: [0x9a5b46ff, 0x8a4f3cff, 0xa86a52ff],
  5: [0xb8bec4ff, 0x8f9aa3ff, 0xd8d3c4ff, 0x7d8a7cff, 0xc9b9a0ff],
  6: [0xa8a6a1ff, 0x9b9893ff, 0xb3b0aaff],
  7: [0x5d6d7bff, 0x4f6170ff, 0x6c7c88ff, 0x485868ff],
};

export function baseColorFor(gmlId: string, facade: FacadeClassId): number {
  const palette = BASE_COLORS[facade];
  return palette[hash32(`${gmlId}#c`) % palette.length] as number;
}

export interface BuildingTileStats {
  readonly buildings: number;
  readonly triangles: number;
  readonly vertices: number;
  readonly skirtQuads: number;
  readonly lodCounts: Readonly<Record<string, number>>;
  readonly maxTopTpM: number | null;
}

export interface CompiledBuildings {
  readonly mesh: BuildingMesh | null;
  readonly stats: BuildingTileStats;
  readonly attributionIds: readonly string[];
  /** The tile's buildings (for GI occlusion and instance placement). */
  readonly buildings: readonly ProjectedBuilding[];
}

export function projectBuildings(
  ctx: CompileContext,
  buildings: readonly PlateauBuildingWithSource[],
): ProjectedBuilding[] {
  const out: ProjectedBuilding[] = [];
  for (const b of buildings) {
    const polys: ProjectedPolygon[] = [];
    let sx = 0;
    let sy = 0;
    let n = 0;
    let baseZ = Number.POSITIVE_INFINITY;
    let topZ = Number.NEGATIVE_INFINITY;
    let minE = Number.POSITIVE_INFINITY;
    let minN = Number.POSITIVE_INFINITY;
    let maxE = Number.NEGATIVE_INFINITY;
    let maxN = Number.NEGATIVE_INFINITY;
    const project = (ring: Float64Array): Float64Array => {
      const count = ring.length / 3;
      const ll = new Float64Array(count * 2);
      for (let i = 0; i < count; i += 1) {
        ll[i * 2] = ring[i * 3] as number;
        ll[i * 2 + 1] = ring[i * 3 + 1] as number;
      }
      const en = projectLonLatArray(ctx.epsg, ll);
      const out3 = new Float64Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        out3[i * 3] = en[i * 2] as number;
        out3[i * 3 + 1] = en[i * 2 + 1] as number;
        out3[i * 3 + 2] = ring[i * 3 + 2] as number;
      }
      return out3;
    };
    for (const p of b.polygons) {
      const exterior = project(p.exterior);
      for (let i = 0; i < exterior.length; i += 3) {
        sx += exterior[i] as number;
        sy += exterior[i + 1] as number;
        n += 1;
        minE = Math.min(minE, exterior[i] as number);
        maxE = Math.max(maxE, exterior[i] as number);
        minN = Math.min(minN, exterior[i + 1] as number);
        maxN = Math.max(maxN, exterior[i + 1] as number);
        baseZ = Math.min(baseZ, exterior[i + 2] as number);
        topZ = Math.max(topZ, exterior[i + 2] as number);
      }
      polys.push({ surface: p.surface, exterior, interiors: p.interiors.map(project) });
    }
    if (n === 0) {
      continue;
    }
    const centroidE = sx / n;
    const centroidN = sy / n;
    const tile = tileIndexForJprcs(centroidE, centroidN, CITY_TILE_SIZE_M);
    const allowed = tilePlaneRect(tile, TILE_LOCAL_MARGIN_M);
    const fits =
      minE >= allowed.minE && maxE <= allowed.maxE && minN >= allowed.minN && maxN <= allowed.maxN;
    out.push({
      source: b,
      polygons: polys,
      centroidE,
      centroidN,
      baseZ,
      topZ,
      tile,
      ...(fits ? {} : { cutExtent: { minE, minN, maxE, maxN } }),
    });
  }
  return out;
}

function classify(surface: SurfaceKind, nz: number): 'roof' | 'wall' | null {
  switch (surface) {
    case 'roof':
    case 'floor':
      return 'roof';
    case 'wall':
    case 'ceiling':
      return 'wall';
    case 'ground':
    case 'closure':
      return null;
    default:
      if (nz > 0.7) {
        return 'roof';
      }
      return nz < -0.7 ? null : 'wall';
  }
}

/**
 * The part of a triangle inside the tile square, as a fan of triangles (tile-local x, y, z). Points
 * on the cut are computed from the edge in a fixed direction, so both tiles get the same point. A
 * triangle lying in the east or north edge belongs to the next tile.
 */
function clipToTile(triangle: readonly number[]): number[] {
  let ring = [...triangle];
  for (const axis of [0, 1]) {
    for (const [limit, sign] of [
      [0, 1],
      [CITY_TILE_SIZE_M, -1],
    ] as const) {
      const depth = (i: number): number => sign * ((ring[i * 3 + axis] as number) - limit);
      const out: number[] = [];
      const n = ring.length / 3;
      let inside = 0;
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        const di = depth(i);
        const dj = depth(j);
        inside = Math.max(inside, di);
        if (di >= 0) {
          out.push(...ring.slice(i * 3, i * 3 + 3));
        }
        if ((di < 0 && dj > 0) || (di > 0 && dj < 0)) {
          const [a, b] = di < dj ? [i, j] : [j, i];
          const t = depth(a) / (depth(a) - depth(b));
          const cut = [0, 1, 2].map((k) => {
            const from = ring[a * 3 + k] as number;
            return from + ((ring[b * 3 + k] as number) - from) * t;
          });
          cut[axis] = limit;
          out.push(...cut);
        }
      }
      if (out.length < 9 || (sign < 0 && inside === 0)) {
        return [];
      }
      ring = out;
    }
  }
  const fan: number[] = [];
  for (let i = 1; i + 1 < ring.length / 3; i += 1) {
    const [a, b, c] = [
      ring.slice(0, 3),
      ring.slice(i * 3, i * 3 + 3),
      ring.slice(i * 3 + 3, i * 3 + 6),
    ];
    const [ux, uy, uz] = [0, 1, 2].map((k) => (b[k] as number) - (a[k] as number)) as Vec3;
    const [vx, vy, vz] = [0, 1, 2].map((k) => (c[k] as number) - (a[k] as number)) as Vec3;
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 1e-6) {
      fan.push(...a, ...b, ...c);
    }
  }
  return fan;
}

type Vec3 = [number, number, number];

/** The part of a base edge inside the tile square, or null. */
function clipEdgeToTile(edge: BaseEdge, rect: PlaneRect): BaseEdge | null {
  let t0 = 0;
  let t1 = 1;
  for (const [from, to, lo, hi] of [
    [edge.a[0], edge.b[0], rect.minE, rect.maxE],
    [edge.a[1], edge.b[1], rect.minN, rect.maxN],
  ] as const) {
    const d = to - from;
    if (d === 0) {
      if (from < lo || from >= hi) {
        return null;
      }
      continue;
    }
    const [enter, leave] =
      d > 0 ? [(lo - from) / d, (hi - from) / d] : [(hi - from) / d, (lo - from) / d];
    t0 = Math.max(t0, enter);
    t1 = Math.min(t1, leave);
  }
  if (t1 <= t0) {
    return null;
  }
  const at = (t: number): Vec3 =>
    [0, 1, 2].map((k) => {
      const from = edge.a[k] as number;
      return from + ((edge.b[k] as number) - from) * t;
    }) as Vec3;
  return { a: t0 > 0 ? at(t0) : edge.a, b: t1 < 1 ? at(t1) : edge.b, normal: edge.normal };
}

/** Whether the building leaves any emitted surface in the tile. */
export function isInTile(b: ProjectedBuilding, tile: TileIndex): boolean {
  if (!b.cutExtent) {
    return b.tile.tx === tile.tx && b.tile.ty === tile.ty;
  }
  const { minE, minN, maxE, maxN } = tilePlaneRect(tile);
  const x = b.cutExtent;
  if (x.maxE < minE || x.minE >= maxE || x.maxN < minN || x.minN >= maxN) {
    return false;
  }
  return b.polygons.some((poly) => {
    const local = (ring: Float64Array): number[] =>
      Array.from(ring, (v, i) => (i % 3 === 0 ? v - minE : i % 3 === 1 ? v - minN : v));
    const tri = triangulatePlanar3(local(poly.exterior), poly.interiors.map(local));
    if (!tri || classify(poly.surface, tri.normal[2]) === null) {
      return false;
    }
    for (let i = 0; i < tri.indices.length; i += 3) {
      if (clipToTile(corners(tri, i)).length > 0) {
        return true;
      }
    }
    return false;
  });
}

/** The corner coordinates of the triangle whose first index is `i`. */
function corners(tri: PlanarTriangulation, i: number): number[] {
  return [0, 1, 2].flatMap((k) => {
    const v = tri.indices[i + k] as number;
    return tri.vertices.slice(v * 3, v * 3 + 3);
  });
}

export function compileBuildingTile(
  tile: TileIndex,
  buildings: readonly ProjectedBuilding[],
  terrain: TerrainField,
): CompiledBuildings {
  const tileE = tile.tx * CITY_TILE_SIZE_M;
  const tileN = tile.ty * CITY_TILE_SIZE_M;
  const builder = new BuildingMeshBuilder();
  const attributionIds = new Set<string>();
  const lodCounts: Record<string, number> = {};
  let skirtQuads = 0;
  let maxTop = Number.NEGATIVE_INFINITY;
  const mine = buildings.filter((b) => isInTile(b, tile));
  for (const b of mine) {
    const height = b.source.measuredHeightM ?? b.topZ - b.baseZ;
    const facade = inferFacadeClass(b.source.gmlId, b.source.usage, height);
    const roofClass: FacadeClassId = 6;
    const record: BuildingRecord = {
      gmlId: b.source.gmlId,
      usage: b.source.usage,
      measuredHeightM: b.source.measuredHeightM,
      groundTpM: b.baseZ,
      storeysAboveGround: b.source.storeysAboveGround,
      facadeClass: facade,
      roofClass,
      baseColorRgba8: baseColorFor(b.source.gmlId, facade),
    };
    const id = builder.addRecord(record);
    attributionIds.add(b.source.attributionId);
    lodCounts[`lod${b.source.lod}`] = (lodCounts[`lod${b.source.lod}`] ?? 0) + 1;
    maxTop = Math.max(maxTop, b.topZ);
    const normals = new Map<ProjectedPolygon, number>();
    for (const poly of b.polygons) {
      const local = (ring: Float64Array): number[] => {
        const out: number[] = [];
        for (let i = 0; i < ring.length; i += 3) {
          out.push(
            (ring[i] as number) - tileE,
            (ring[i + 1] as number) - tileN,
            ring[i + 2] as number,
          );
        }
        return out;
      };
      const tri = triangulatePlanar3(local(poly.exterior), poly.interiors.map(local));
      if (!tri || tri.indices.length === 0) {
        continue;
      }
      normals.set(poly, tri.normal[2]);
      const kind = classify(poly.surface, tri.normal[2]);
      if (kind === null) {
        continue;
      }
      const cls = kind === 'roof' ? roofClass : facade;
      // Horizontal tangent of a wall: up × normal.
      let tx = -tri.normal[1];
      let ty = tri.normal[0];
      const tl = Math.hypot(tx, ty);
      if (tl > 1e-6) {
        tx /= tl;
        ty /= tl;
      } else {
        tx = 1;
        ty = 0;
      }
      const vertex = (e: number, n: number, z: number): number => {
        const u = kind === 'roof' ? e : e * tx + n * ty;
        const v = kind === 'roof' ? n : z - b.baseZ;
        return builder.vertex(e, n, z, tri.normal, u, v, cls, id);
      };
      const emit = (vertices: readonly number[], indices: readonly number[]): void => {
        const ids: number[] = [];
        for (let i = 0; i < vertices.length; i += 3) {
          ids.push(
            vertex(vertices[i] as number, vertices[i + 1] as number, vertices[i + 2] as number),
          );
        }
        for (let i = 0; i < indices.length; i += 3) {
          builder.triangle(
            ids[indices[i] as number] as number,
            ids[indices[i + 1] as number] as number,
            ids[indices[i + 2] as number] as number,
          );
        }
      };
      if (!b.cutExtent) {
        emit(tri.vertices, tri.indices);
        continue;
      }
      for (let i = 0; i < tri.indices.length; i += 3) {
        const piece = clipToTile(corners(tri, i));
        emit(
          piece,
          Array.from({ length: piece.length / 3 }, (_, k) => k),
        );
      }
    }
    for (const whole of baseEdges(b, normals)) {
      const edge = b.cutExtent ? clipEdgeToTile(whole, tilePlaneRect(tile)) : whole;
      if (!edge) {
        continue;
      }
      skirtQuads += addSkirt(builder, terrain, tileE, tileN, edge, b.baseZ, facade, id);
    }
  }
  const mesh = builder.build();
  return {
    mesh,
    attributionIds: [...attributionIds].sort(),
    buildings: mine,
    stats: {
      buildings: mine.length,
      triangles: builder.triangleCount,
      vertices: builder.vertexCount,
      skirtQuads,
      lodCounts,
      maxTopTpM: Number.isFinite(maxTop) ? maxTop : null,
    },
  };
}

/** A bottom edge of the building shell with the outward horizontal normal of its wall. */
interface BaseEdge {
  readonly a: readonly [number, number, number];
  readonly b: readonly [number, number, number];
  readonly normal: readonly [number, number, number];
}

/**
 * The building's bottom outline in absolute plane coordinates. Taken from the ground surfaces (or
 * the down-facing faces of a LOD1 solid): every edge used by exactly one ground face is an outer
 * edge, whatever its height — stepped and split-level bases included. Shells without any ground
 * face fall back to the wall edges lying at the building's lowest level.
 */
function baseEdges(
  b: ProjectedBuilding,
  normals: ReadonlyMap<ProjectedPolygon, number>,
): BaseEdge[] {
  const key = (ring: Float64Array, i: number): string =>
    `${Math.round((ring[i * 3] as number) * 100)},${Math.round((ring[i * 3 + 1] as number) * 100)}`;
  const point = (ring: Float64Array, i: number): [number, number, number] => [
    ring[i * 3] as number,
    ring[i * 3 + 1] as number,
    ring[i * 3 + 2] as number,
  ];
  const edges = new Map<string, { edge: BaseEdge; uses: number }>();
  const addRing = (ring: Float64Array, hole: boolean): void => {
    const n = ring.length / 3;
    let area = 0;
    const [oe, on] = point(ring, 0);
    for (let i = 0; i < n; i += 1) {
      const p = point(ring, i);
      const q = point(ring, (i + 1) % n);
      area += (p[0] - oe) * (q[1] - on) - (q[0] - oe) * (p[1] - on);
    }
    // Outward = right of a counter-clockwise outline; holes face the other way.
    const side = (area >= 0 ? 1 : -1) * (hole ? -1 : 1);
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      const p = point(ring, i);
      const q = point(ring, j);
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 0.05) {
        continue;
      }
      const id = [key(ring, i), key(ring, j)].sort().join('|');
      const known = edges.get(id);
      if (known) {
        known.uses += 1;
        continue;
      }
      const normal = [(side * (q[1] - p[1])) / len, (-side * (q[0] - p[0])) / len, 0] as const;
      edges.set(id, { edge: { a: p, b: q, normal }, uses: 1 });
    }
  };
  let grounds = 0;
  for (const poly of b.polygons) {
    const nz = normals.get(poly) ?? 0;
    if (poly.surface === 'ground' || (poly.surface === 'unknown' && nz < -0.7)) {
      grounds += 1;
      addRing(poly.exterior, false);
      for (const hole of poly.interiors) {
        addRing(hole, true);
      }
    }
  }
  if (grounds > 0) {
    return [...edges.values()].filter((e) => e.uses === 1).map((e) => e.edge);
  }
  const out: BaseEdge[] = [];
  for (const poly of b.polygons) {
    const nz = normals.get(poly);
    if (nz === undefined || classify(poly.surface, nz) !== 'wall' || Math.abs(nz) > 0.3) {
      continue;
    }
    const [nx, ny] = newellNormal([...poly.exterior]);
    const nl = Math.hypot(nx, ny) || 1;
    const n = poly.exterior.length / 3;
    for (let i = 0; i < n; i += 1) {
      const p = point(poly.exterior, i);
      const q = point(poly.exterior, (i + 1) % n);
      if (
        Math.abs(p[2] - b.baseZ) <= BASE_EDGE_TOLERANCE_M &&
        Math.abs(q[2] - b.baseZ) <= BASE_EDGE_TOLERANCE_M &&
        Math.hypot(q[0] - p[0], q[1] - p[1]) >= 0.05
      ) {
        out.push({ a: p, b: q, normal: [nx / nl, ny / nl, 0] });
      }
    }
  }
  return out;
}

/** Extends a base edge down to below the terrain where the ground falls away from it. */
function addSkirt(
  builder: BuildingMeshBuilder,
  terrain: TerrainField,
  tileE: number,
  tileN: number,
  edge: BaseEdge,
  baseZ: number,
  facade: FacadeClassId,
  buildingId: number,
): number {
  const [e0, n0, z0] = edge.a;
  const [e1, n1, z1] = edge.b;
  const steps = Math.max(1, Math.ceil(Math.hypot(e1 - e0, n1 - n0) / SKIRT_STEP_M));
  const samples: { e: number; n: number; top: number; bottom: number }[] = [];
  let needed = false;
  for (let k = 0; k <= steps; k += 1) {
    const f = k / steps;
    const e = e0 + (e1 - e0) * f;
    const n = n0 + (n1 - n0) * f;
    const top = z0 + (z1 - z0) * f;
    const ground = terrain.tryHeightAt(e, n);
    const bottom = Number.isNaN(ground) ? top : Math.min(top, ground - SKIRT_BELOW_TERRAIN_M);
    needed ||= ground < top - 0.02;
    samples.push({ e: e - tileE, n: n - tileN, top, bottom });
  }
  if (!needed) {
    return 0;
  }
  const normal = edge.normal;
  const tx = -normal[1];
  const ty = normal[0];
  let quads = 0;
  for (let k = 0; k < steps; k += 1) {
    const p = samples[k] as (typeof samples)[number];
    const q = samples[k + 1] as (typeof samples)[number];
    if (p.bottom === p.top && q.bottom === q.top) {
      continue;
    }
    const at = (s: typeof p, z: number): number =>
      builder.vertex(s.e, s.n, z, normal, s.e * tx + s.n * ty, z - baseZ, facade, buildingId);
    const [v0, v1, v2, v3] = [at(p, p.top), at(q, q.top), at(q, q.bottom), at(p, p.bottom)];
    // Wind to face along the wall normal.
    if ((q.e - p.e) * normal[1] - (q.n - p.n) * normal[0] < 0) {
      builder.triangle(v0, v3, v2);
      builder.triangle(v0, v2, v1);
    } else {
      builder.triangle(v0, v1, v2);
      builder.triangle(v0, v2, v3);
    }
    quads += 1;
  }
  return quads;
}
