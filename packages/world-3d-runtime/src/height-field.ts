import type { CameraCollider } from '@senkiro/world-3d-motion';
import type { Vector3 } from 'three';

export interface RoofTile {
  readonly minX: number;
  readonly minZ: number;
  readonly sizeM: number;
  readonly resolution: number;
  /** Highest roof per cell, `-Infinity` where there is no building. */
  readonly heights: Float32Array;
}

/**
 * Rasterises the upward faces of one tile's buildings. Positions are tile-local (east, north, up);
 * `minX`/`minZ` place the raster's north-west corner in the scene. A building belongs to one tile
 * but may reach over its border, so the raster grows, cell size unchanged, to hold all of it.
 */
export function rasteriseRoofs(
  positions: Float32Array,
  indices: Uint32Array,
  tileEastX: number,
  tileSouthZ: number,
  sizeM: number,
  tileResolution = 128,
): RoofTile {
  const cell = sizeM / tileResolution;
  let low = 0;
  let high = sizeM;
  for (let i = 0; i < positions.length; i += 3) {
    const e = positions[i] as number;
    const n = positions[i + 1] as number;
    low = Math.min(low, e, n);
    high = Math.max(high, e, n);
  }
  const first = Math.floor(low / cell);
  const resolution = Math.ceil(high / cell) - first;
  const shift = first * cell;
  const heights = new Float32Array(resolution * resolution).fill(Number.NEGATIVE_INFINITY);
  const p = (i: number, k: number) =>
    (positions[(indices[i] as number) * 3 + k] as number) - (k === 2 ? 0 : shift);
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const ax = p(t, 0);
    const ay = p(t, 1);
    const bx = p(t + 1, 0);
    const by = p(t + 1, 1);
    const cx = p(t + 2, 0);
    const cy = p(t + 2, 1);
    // Twice the signed plan area: walls are edge-on in plan, floors wind the other way.
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area <= 1e-4) {
      continue;
    }
    const top = Math.max(p(t, 2), p(t + 1, 2), p(t + 2, 2));
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) / cell));
    const i1 = Math.min(resolution - 1, Math.floor(Math.max(ax, bx, cx) / cell));
    const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy) / cell));
    const j1 = Math.min(resolution - 1, Math.floor(Math.max(ay, by, cy) / cell));
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const x = (i + 0.5) * cell;
        const y = (j + 0.5) * cell;
        const w0 = (bx - ax) * (y - ay) - (x - ax) * (by - ay);
        const w1 = (cx - bx) * (y - by) - (x - bx) * (cy - by);
        const w2 = (ax - cx) * (y - cy) - (x - cx) * (ay - cy);
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) {
          const k = (resolution - 1 - j) * resolution + i;
          heights[k] = Math.max(heights[k] as number, top);
        }
      }
    }
  }
  const size = resolution * cell;
  return {
    minX: tileEastX + shift,
    minZ: tileSouthZ - shift - size,
    sizeM: size,
    resolution,
    heights,
  };
}

/** All resident roofs. Used for camera collision and to find buildings above the tracks. */
export class RoofHeightField implements CameraCollider {
  readonly #tiles = new Map<string, RoofTile>();
  /** Height below which a building is open (the railway passes through it), or `null`. */
  openBelow: ((x: number, z: number) => number | null) | null = null;
  /** Whether the roof here belongs to a building that really stands over the tracks. */
  overTrack: ((x: number, z: number) => boolean) | null = null;

  set(key: string, tile: RoofTile): void {
    this.#tiles.set(key, tile);
  }

  delete(key: string): void {
    this.#tiles.delete(key);
  }

  get size(): number {
    return this.#tiles.size;
  }

  roofAt(x: number, z: number): number | null {
    let best = Number.NEGATIVE_INFINITY;
    for (const t of this.#tiles.values()) {
      const i = Math.floor(((x - t.minX) / t.sizeM) * t.resolution);
      const j = Math.floor(((z - t.minZ) / t.sizeM) * t.resolution);
      if (i >= 0 && j >= 0 && i < t.resolution && j < t.resolution) {
        best = Math.max(best, t.heights[j * t.resolution + i] as number);
      }
    }
    return Number.isFinite(best) ? best : null;
  }

  solidAt(x: number, y: number, z: number): boolean {
    const roof = this.roofAt(x, z);
    if (roof === null || y > roof) {
      return false;
    }
    const open = this.openBelow?.(x, z) ?? null;
    return open === null || y > open;
  }

  raycast(origin: Vector3, direction: Vector3, maxDistance: number): number | null {
    // A chase target inside a solid means the model is wrong there, not that the view is blocked.
    let started = !this.solidAt(origin.x, origin.y, origin.z);
    for (let d = 0.5; d <= maxDistance; d += 0.75) {
      const solid = this.solidAt(
        origin.x + direction.x * d,
        origin.y + direction.y * d,
        origin.z + direction.z * d,
      );
      if (!solid) {
        started = true;
      } else if (started) {
        return Math.max(0, d - 0.75);
      }
    }
    return null;
  }
}
