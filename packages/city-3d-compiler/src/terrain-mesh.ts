/**
 * Render mesh of a `terrain.bin` grid. Shared by the streaming worker and the compiler's tests; no
 * Node dependencies.
 */

import { CITY_TILE_SIZE_M } from '@senkiro/city-3d-core';

/** Cuts a polygon of (e, n, up) triples at `axis` = `limit`, keeping the `sign` side. */
function clipAxis(poly: number[], axis: 0 | 1, sign: 1 | -1, limit: number): number[] {
  const out: number[] = [];
  const n = poly.length / 3;
  for (let i = 0; i < n; i += 1) {
    const p = i * 3;
    const q = ((i + 1) % n) * 3;
    const dp = sign * ((poly[p + axis] as number) - limit);
    const dq = sign * ((poly[q + axis] as number) - limit);
    if (dp >= 0) {
      out.push(poly[p] as number, poly[p + 1] as number, poly[p + 2] as number);
    }
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
      const t = dp / (dp - dq);
      for (let k = 0; k < 3; k += 1) {
        const a = poly[p + k] as number;
        out.push(k === axis ? limit : a + ((poly[q + k] as number) - a) * t);
      }
    }
  }
  return out;
}

/**
 * Builds the terrain render mesh: SW→NE cell diagonal, no-data cells skipped, cut exactly at the
 * tile square. The 5 m lattice is absolute and overhangs the 256 m tile, so without the cut two
 * neighbours would both draw the boundary cells; with it they meet in bit-identical edge vertices.
 */
export function buildTerrainMesh(
  grid: {
    originEasting: number;
    originNorthing: number;
    spacingM: number;
    cols: number;
    rows: number;
    heights: Float32Array;
  },
  tile: { tx: number; ty: number },
): { positions: Float32Array; indices: Uint32Array } {
  const size = CITY_TILE_SIZE_M;
  const { cols, rows, spacingM: s, heights } = grid;
  const e0 = grid.originEasting - tile.tx * size;
  const n0 = grid.originNorthing - tile.ty * size;
  const positions: number[] = [];
  const indices: number[] = [];
  const weld = new Map<string, number>();
  const vertex = (e: number, n: number, up: number): number => {
    const key = `${e},${n}`;
    const found = weld.get(key);
    if (found !== undefined) {
      return found;
    }
    const id = positions.length / 3;
    positions.push(e, n, up);
    weld.set(key, id);
    return id;
  };
  for (let r = 0; r + 1 < rows; r += 1) {
    for (let c = 0; c + 1 < cols; c += 1) {
      const corner = (dc: number, dr: number): [number, number, number] => [
        e0 + (c + dc) * s,
        n0 + (r + dr) * s,
        heights[(r + dr) * cols + c + dc] as number,
      ];
      const sw = corner(0, 0);
      const se = corner(1, 0);
      const nw = corner(0, 1);
      const ne = corner(1, 1);
      if ([sw, se, nw, ne].some((p) => Number.isNaN(p[2]))) {
        continue;
      }
      const inside = sw[0] >= 0 && sw[1] >= 0 && ne[0] <= size && ne[1] <= size;
      for (const triangle of [
        [...sw, ...se, ...ne],
        [...sw, ...ne, ...nw],
      ]) {
        let poly = triangle;
        if (!inside) {
          poly = clipAxis(poly, 0, 1, 0);
          poly = clipAxis(poly, 0, -1, size);
          poly = clipAxis(poly, 1, 1, 0);
          poly = clipAxis(poly, 1, -1, size);
        }
        const ids: number[] = [];
        for (let i = 0; i < poly.length; i += 3) {
          ids.push(vertex(poly[i] as number, poly[i + 1] as number, poly[i + 2] as number));
        }
        for (let i = 1; i + 1 < ids.length; i += 1) {
          const [a, b, d] = [ids[0] as number, ids[i] as number, ids[i + 1] as number];
          if (a !== b && b !== d && a !== d) {
            indices.push(a, b, d);
          }
        }
      }
    }
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}
