/**
 * The terrain *surface* every compiler stage agrees on: the 5 m lattice of `terrain.bin`, each cell
 * split along its south-west → north-east diagonal into two planar triangles. Draped roads,
 * building skirts, instances and GI probes all evaluate heights on exactly these triangles, and
 * the streaming worker emits the terrain index buffer with the same diagonal, so draped geometry
 * is coplanar with the rendered ground rather than with a bilinear approximation of it.
 */

import {
  CITY_TILE_SIZE_M,
  type TerrainGridData,
  type TileIndex,
  tileIndexForJprcs,
} from '@senkiro/city-3d-core';

export class TerrainFieldError extends Error {
  override readonly name = 'TerrainFieldError';
}

/** Plane z = a + b·e + c·n of one terrain triangle (absolute plane coordinates). */
export interface TerrainPlane {
  readonly a: number;
  readonly b: number;
  readonly c: number;
}

/**
 * Lower-right triangle (s ≥ t): corners (0,0), (1,0), (1,1). Upper-left (t > s): (0,0), (1,1), (0,1).
 * Returns heights at the cell's 4 corners as [h00, h10, h01, h11].
 */
export const TERRAIN_DIAGONAL = 'sw-ne' as const;

export class TerrainField {
  readonly #grids = new Map<string, TerrainGridData>();
  readonly #provider: (tile: TileIndex) => TerrainGridData;

  constructor(provider: (tile: TileIndex) => TerrainGridData) {
    this.#provider = provider;
  }

  grid(tile: TileIndex): TerrainGridData {
    const key = `${tile.tx}_${tile.ty}`;
    let grid = this.#grids.get(key);
    if (!grid) {
      grid = this.#provider(tile);
      this.#grids.set(key, grid);
    }
    return grid;
  }

  /** Grid and integer cell (column, row) containing an absolute plane point. */
  cellAt(easting: number, northing: number): { grid: TerrainGridData; col: number; row: number } {
    const tile = tileIndexForJprcs(easting, northing, CITY_TILE_SIZE_M);
    const grid = this.grid(tile);
    const fx = (easting - grid.originEasting) / grid.spacingM;
    const fy = (northing - grid.originNorthing) / grid.spacingM;
    const col = Math.min(Math.max(Math.floor(fx), 0), grid.cols - 2);
    const row = Math.min(Math.max(Math.floor(fy), 0), grid.rows - 2);
    return { grid, col, row };
  }

  /** Planes of the two triangles of a cell; `null` where a corner has no data. */
  cellPlanes(
    grid: TerrainGridData,
    col: number,
    row: number,
  ): [lowerRight: TerrainPlane, upperLeft: TerrainPlane] | null {
    const at = (c: number, r: number): number => grid.heights[r * grid.cols + c] as number;
    const h00 = at(col, row);
    const h10 = at(col + 1, row);
    const h01 = at(col, row + 1);
    const h11 = at(col + 1, row + 1);
    if (Number.isNaN(h00) || Number.isNaN(h10) || Number.isNaN(h01) || Number.isNaN(h11)) {
      return null;
    }
    const s = grid.spacingM;
    const e0 = grid.originEasting + col * s;
    const n0 = grid.originNorthing + row * s;
    // Lower-right: z = h00 + (e-e0)/s·(h10-h00) + (n-n0)/s·(h11-h10)
    const bLr = (h10 - h00) / s;
    const cLr = (h11 - h10) / s;
    // Upper-left: z = h00 + (n-n0)/s·(h01-h00) + (e-e0)/s·(h11-h01)
    const bUl = (h11 - h01) / s;
    const cUl = (h01 - h00) / s;
    return [
      { a: h00 - bLr * e0 - cLr * n0, b: bLr, c: cLr },
      { a: h00 - bUl * e0 - cUl * n0, b: bUl, c: cUl },
    ];
  }

  /**
   * Ground profile along a segment as [fraction, height] pairs. The surface is piecewise planar, so
   * breakpoints at every crossing with a cell edge or cell diagonal describe it exactly; those
   * that deviate less than `toleranceM` from the simplified profile are then dropped. Returns
   * `null` when the segment touches a no-data cell.
   */
  profile(
    e0: number,
    n0: number,
    e1: number,
    n1: number,
    toleranceM: number,
  ): [number, number][] | null {
    const s = this.cellAt(e0, n0).grid.spacingM;
    const cuts = new Set<number>([0, 1]);
    // Lattice lines e = k·s, n = k·s and the diagonals e − n = k·s (the lattice is absolute).
    for (const [a, b] of [
      [e0, e1],
      [n0, n1],
      [e0 - n0, e1 - n1],
    ] as const) {
      if (Math.abs(b - a) < 1e-9) {
        continue;
      }
      const [lo, hi] = a < b ? [a, b] : [b, a];
      for (let k = Math.ceil(lo / s); k * s <= hi; k += 1) {
        const t = (k * s - a) / (b - a);
        if (t > 0 && t < 1) {
          cuts.add(t);
        }
      }
    }
    const points: [number, number][] = [];
    for (const t of [...cuts].sort((a, b) => a - b)) {
      const h = this.tryHeightAt(e0 + (e1 - e0) * t, n0 + (n1 - n0) * t);
      if (Number.isNaN(h)) {
        return null;
      }
      points.push([t, h]);
    }
    const keep = new Set([0, points.length - 1]);
    const split = (i: number, j: number): void => {
      const [ti, hi] = points[i] as [number, number];
      const [tj, hj] = points[j] as [number, number];
      let worst = toleranceM;
      let at = -1;
      for (let k = i + 1; k < j; k += 1) {
        const [t, h] = points[k] as [number, number];
        const d = Math.abs(h - (hi + ((hj - hi) * (t - ti)) / (tj - ti || 1)));
        if (d > worst) {
          worst = d;
          at = k;
        }
      }
      if (at > 0) {
        keep.add(at);
        split(i, at);
        split(at, j);
      }
    };
    split(0, points.length - 1);
    return points.filter((_, i) => keep.has(i));
  }

  /** Height of the triangulated surface; throws where the terrain has no data. */
  heightAt(easting: number, northing: number): number {
    const h = this.tryHeightAt(easting, northing);
    if (Number.isNaN(h)) {
      throw new TerrainFieldError(`Terrain has no data at (${easting}, ${northing}).`);
    }
    return h;
  }

  tryHeightAt(easting: number, northing: number): number {
    const { grid, col, row } = this.cellAt(easting, northing);
    const planes = this.cellPlanes(grid, col, row);
    if (!planes) {
      return Number.NaN;
    }
    const s = (easting - (grid.originEasting + col * grid.spacingM)) / grid.spacingM;
    const t = (northing - (grid.originNorthing + row * grid.spacingM)) / grid.spacingM;
    const p = s >= t ? planes[0] : planes[1];
    return p.a + p.b * easting + p.c * northing;
  }
}
