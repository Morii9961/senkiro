/**
 * Ground height for walking and camera floors. A sampler answers "height of the walkable surface
 * at scene (x, z)" or `null` where it has no data. Missing data is never replaced by a flat floor:
 * the walker simply cannot step there.
 */

import {
  type JprcsPoint,
  sampleTerrainHeight,
  type TerrainGridData,
  TerrainSampleError,
} from '@senkiro/city-3d-core';

export interface GroundSampler {
  heightAt(x: number, z: number): number | null;
}

/** A flat walkable rectangle such as a platform deck (scene coordinates). */
export interface WalkableSurface {
  readonly id: string;
  readonly centerX: number;
  readonly centerZ: number;
  /** Direction of the long axis on the scene plane (normalised internally). */
  readonly axisX: number;
  readonly axisZ: number;
  readonly halfLength: number;
  readonly halfWidth: number;
  /** Surface height (T.P. metres). */
  readonly heightY: number;
}

export class WalkableSurfaceSampler implements GroundSampler {
  private readonly surfaces: Array<WalkableSurface & { ux: number; uz: number }>;

  constructor(surfaces: readonly WalkableSurface[]) {
    this.surfaces = surfaces.map((s) => {
      const n = Math.hypot(s.axisX, s.axisZ);
      if (!(n > 0 && s.halfLength > 0 && s.halfWidth > 0 && Number.isFinite(s.heightY))) {
        throw new RangeError(`Walkable surface ${s.id} is degenerate.`);
      }
      return { ...s, ux: s.axisX / n, uz: s.axisZ / n };
    });
  }

  /** The highest surface covering (x, z), or null. */
  heightAt(x: number, z: number): number | null {
    let best: number | null = null;
    for (const s of this.surfaces) {
      const dx = x - s.centerX;
      const dz = z - s.centerZ;
      const along = dx * s.ux + dz * s.uz;
      const across = -dx * s.uz + dz * s.ux;
      if (Math.abs(along) <= s.halfLength && Math.abs(across) <= s.halfWidth) {
        if (best === null || s.heightY > best) {
          best = s.heightY;
        }
      }
    }
    return best;
  }
}

/**
 * Samples decoded `terrain.bin` grids (any city, any JPRCS zone). Scene (x, z) maps to the zone
 * plane through the pack origin: easting = origin.easting + x, northing = origin.northing − z.
 */
export function createTerrainGroundSampler(
  grids: readonly TerrainGridData[],
  originJprcs: JprcsPoint,
): GroundSampler {
  return {
    heightAt(x: number, z: number): number | null {
      const e = originJprcs.easting + x;
      const n = originJprcs.northing - z;
      for (const g of grids) {
        const maxE = g.originEasting + (g.cols - 1) * g.spacingM;
        const maxN = g.originNorthing + (g.rows - 1) * g.spacingM;
        if (e < g.originEasting || n < g.originNorthing || e > maxE || n > maxN) {
          continue;
        }
        try {
          return sampleTerrainHeight(g, e, n);
        } catch (error) {
          if (error instanceof TerrainSampleError) {
            return null;
          }
          throw error;
        }
      }
      return null;
    },
  };
}

/** First sampler with data wins (put platforms and decks before terrain). */
export function composeGroundSamplers(...samplers: readonly GroundSampler[]): GroundSampler {
  return {
    heightAt(x: number, z: number): number | null {
      for (const s of samplers) {
        const h = s.heightAt(x, z);
        if (h !== null) {
          return h;
        }
      }
      return null;
    },
  };
}
