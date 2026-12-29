/**
 * Coplanar draping. A 2D surface (roads, crosswalks, water, …) is cut along the terrain lattice:
 * first to the tile square, then to every 5 m cell, then to each of the cell's two triangles. Every
 * resulting piece lies inside exactly one terrain triangle and is lifted onto that triangle's
 * plane plus a small per-layer offset — so draped surfaces follow the slope exactly, never float,
 * never cut into the ground and never share depth with the terrain (no Z-fighting).
 */

import { CITY_TILE_SIZE_M, type TileIndex } from '@senkiro/city-3d-core';
import type { SurfaceBuilder } from './mesh-builder.ts';
import { clipHalfPlane, clipRect } from './polygon.ts';
import type { TerrainField } from './terrain-field.ts';

/** Height of each draped layer above the terrain plane, metres. Ordered to avoid Z-fighting. */
export const DRAPE_OFFSETS_M = {
  rail: 0.03,
  water: 0.04,
  road: 0.06,
  crosswalk: 0.09,
  sidewalk: 0.15,
  curbTop: 0.17,
} as const;

/** Twice the area below which a cut piece is a numerical sliver (0.1 cm²). */
const MIN_TRIANGLE_CROSS_M2 = 2e-5;

export interface DrapeOptions {
  /** Missing cells already have a separate coastal water surface. */
  readonly skipCoveredWater?: boolean;
  readonly offsetM: number;
  /** UV (metres) for a tile-local point. */
  readonly uv: (east: number, north: number) => readonly [number, number];
}

export interface DrapeStats {
  triangles: number;
  /** Pieces dropped because the terrain cell under them has no data (reported, not hidden). */
  noDataPieces: number;
}

/**
 * Drapes flat 2D triangles given in tile-local metres (east, north from the tile's south-west
 * corner). Geometry outside the tile square is cut off: neighbouring tiles own it.
 */
export function drapeTriangles(
  field: TerrainField,
  tile: TileIndex,
  triangles: readonly number[],
  builder: SurfaceBuilder,
  options: DrapeOptions,
  stats: DrapeStats = { triangles: 0, noDataPieces: 0 },
): DrapeStats {
  const grid = field.grid(tile);
  const tileE = tile.tx * CITY_TILE_SIZE_M;
  const tileN = tile.ty * CITY_TILE_SIZE_M;
  const s = grid.spacingM;
  const gridE0 = grid.originEasting - tileE;
  const gridN0 = grid.originNorthing - tileN;
  for (let t = 0; t + 5 < triangles.length; t += 6) {
    let ax = triangles[t] as number;
    let ay = triangles[t + 1] as number;
    let bx = triangles[t + 2] as number;
    let by = triangles[t + 3] as number;
    const cx = triangles[t + 4] as number;
    const cy = triangles[t + 5] as number;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) {
      continue;
    }
    if (area < 0) {
      [ax, ay, bx, by] = [bx, by, ax, ay];
    }
    const poly = clipRect([ax, ay, bx, by, cx, cy], 0, 0, CITY_TILE_SIZE_M, CITY_TILE_SIZE_M);
    if (poly.length < 6) {
      continue;
    }
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < poly.length; i += 2) {
      minX = Math.min(minX, poly[i] as number);
      maxX = Math.max(maxX, poly[i] as number);
      minY = Math.min(minY, poly[i + 1] as number);
      maxY = Math.max(maxY, poly[i + 1] as number);
    }
    const c0 = Math.max(0, Math.floor((minX - gridE0) / s));
    const c1 = Math.min(grid.cols - 2, Math.floor((maxX - gridE0) / s));
    const r0 = Math.max(0, Math.floor((minY - gridN0) / s));
    const r1 = Math.min(grid.rows - 2, Math.floor((maxY - gridN0) / s));
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const e0 = gridE0 + c * s;
        const n0 = gridN0 + r * s;
        const cell = clipRect(poly, e0, n0, e0 + s, n0 + s);
        if (cell.length < 6) {
          continue;
        }
        const planes = field.cellPlanes(grid, c, r);
        // Lower-right triangle: (e - e0) - (n - n0) >= 0.
        const halves = [
          clipHalfPlane(cell, 1, -1, -(e0 - n0)),
          clipHalfPlane(cell, -1, 1, e0 - n0),
        ];
        for (let h = 0; h < 2; h += 1) {
          const piece = halves[h] as number[];
          if (piece.length < 6) {
            continue;
          }
          if (!planes) {
            if (!options.skipCoveredWater) {
              stats.noDataPieces += 1;
            }
            continue;
          }
          const plane = planes[h as 0 | 1];
          const ids: number[] = [];
          for (let i = 0; i < piece.length; i += 2) {
            const e = piece[i] as number;
            const n = piece[i + 1] as number;
            const z = plane.a + plane.b * (e + tileE) + plane.c * (n + tileN) + options.offsetM;
            const [u, v] = options.uv(e, n);
            ids.push(builder.vertex(e, n, z, u, v));
          }
          for (let i = 1; i + 1 < ids.length; i += 1) {
            const cross =
              ((piece[i * 2] as number) - (piece[0] as number)) *
                ((piece[i * 2 + 3] as number) - (piece[1] as number)) -
              ((piece[i * 2 + 1] as number) - (piece[1] as number)) *
                ((piece[i * 2 + 2] as number) - (piece[0] as number));
            if (cross < MIN_TRIANGLE_CROSS_M2) {
              continue; // collinear cut points on a lattice line
            }
            const before = builder.triangleCount;
            builder.triangle(ids[0] as number, ids[i] as number, ids[i + 1] as number);
            stats.triangles += builder.triangleCount - before;
          }
        }
      }
    }
  }
  return stats;
}

/** World-aligned UVs: metres east/north of the tile corner (continuous across tiles). */
export const planarUv = (east: number, north: number): readonly [number, number] => [east, north];

/** Match terrain-mesh's all-four-corners rule and clip apron cells to the tile.
 * T.P. zero is the display datum, not a measured water height or a DEM replacement. */
export function addCoastalWater(
  field: TerrainField,
  tile: TileIndex,
  water: SurfaceBuilder,
  bank?: SurfaceBuilder,
): void {
  const grid = field.grid(tile);
  const size = CITY_TILE_SIZE_M;
  const step = grid.spacingM;
  // Follow the water polygon counter-clockwise. Sample the cell to the right,
  // including across tile boundaries, and extend its plane to the clipped edge.
  const shore = (ax: number, ay: number, bx: number, by: number): void => {
    if (!bank) {
      return;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const east = tile.tx * size;
    const north = tile.ty * size;
    const neighbour = field.cellAt(east + (ax + bx + dy) / 2, north + (ay + by - dx) / 2);
    const planes = field.cellPlanes(neighbour.grid, neighbour.col, neighbour.row);
    if (!planes) {
      return;
    }
    // The north and west edges of a cell belong to its upper-left triangle.
    const p = planes[dx > 0 || dy > 0 ? 1 : 0];
    const height = (x: number, y: number) => p.a + p.b * (east + x) + p.c * (north + y);
    const za = height(ax, ay);
    const zb = height(bx, by);
    const length = Math.hypot(dx, dy);
    const a = bank.vertex(ax, ay, za, 0, za);
    const b = bank.vertex(bx, by, zb, length, zb);
    const lowA = bank.vertex(ax, ay, 0, 0, 0);
    const lowB = bank.vertex(bx, by, 0, length, 0);
    if (za * zb < 0) {
      const t = za / (za - zb);
      const crossing = bank.vertex(ax + dx * t, ay + dy * t, 0, length * t, 0);
      bank.triangle(a, crossing, lowA);
      bank.triangle(crossing, b, lowB);
    } else {
      bank.triangle(a, b, lowB);
      bank.triangle(a, lowB, lowA);
    }
  };
  for (let r = 0; r < grid.rows - 1; r++) {
    for (let c = 0; c < grid.cols - 1; c++) {
      if (field.cellPlanes(grid, c, r)) {
        continue;
      }
      const x = grid.originEasting + c * step - tile.tx * size;
      const y = grid.originNorthing + r * step - tile.ty * size;
      const x0 = Math.max(0, x);
      const y0 = Math.max(0, y);
      const x1 = Math.min(size, x + step);
      const y1 = Math.min(size, y + step);
      if (x0 >= x1 || y0 >= y1) {
        continue;
      }
      const sw = water.vertex(x0, y0, 0, x0, y0);
      const se = water.vertex(x1, y0, 0, x1, y0);
      const nw = water.vertex(x0, y1, 0, x0, y1);
      const ne = water.vertex(x1, y1, 0, x1, y1);
      water.triangle(sw, se, ne);
      water.triangle(sw, ne, nw);
      // A cut through a cell is a tile seam, never a bank.
      if (y0 === y) {
        shore(x0, y0, x1, y0);
      }
      if (x1 === x + step) {
        shore(x1, y0, x1, y1);
      }
      if (y1 === y + step) {
        shore(x1, y1, x0, y1);
      }
      if (x0 === x) {
        shore(x0, y1, x0, y0);
      }
    }
  }
}
