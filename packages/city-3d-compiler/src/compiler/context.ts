/**
 * Shared compile context and tile geometry helpers. Everything here is derived from the
 * `CityPackConfig`; there are no per-city branches anywhere in the compiler.
 */

import {
  CITY_TILE_SIZE_M,
  type CityFrame,
  type CityPackConfig,
  createCityFrame,
  type JprcsEpsg,
  type TileIndex,
  tileKey,
} from '@senkiro/city-3d-core';
import type { ByteFetcher } from './sources/fetcher.ts';
import type { LonLatBox } from './sources/geo-grids.ts';

export type CompileLogger = (message: string) => void;

export interface CompileContext {
  readonly config: CityPackConfig;
  readonly frame: CityFrame;
  readonly epsg: JprcsEpsg;
  readonly fetcher: ByteFetcher;
  readonly log: CompileLogger;
  readonly concurrency: number;
}

export function createCompileContext(
  config: CityPackConfig,
  fetcher: ByteFetcher,
  options: { log?: CompileLogger; concurrency?: number } = {},
): CompileContext {
  return {
    config,
    frame: createCityFrame(config),
    epsg: config.epsgZone,
    fetcher,
    log: options.log ?? (() => undefined),
    concurrency: options.concurrency ?? 6,
  };
}

/** Plane rectangle (absolute zone coordinates) of a tile, optionally grown by `marginM`. */
export interface PlaneRect {
  readonly minE: number;
  readonly minN: number;
  readonly maxE: number;
  readonly maxN: number;
}

export function tilePlaneRect(tile: TileIndex, marginM = 0): PlaneRect {
  return {
    minE: tile.tx * CITY_TILE_SIZE_M - marginM,
    minN: tile.ty * CITY_TILE_SIZE_M - marginM,
    maxE: (tile.tx + 1) * CITY_TILE_SIZE_M + marginM,
    maxN: (tile.ty + 1) * CITY_TILE_SIZE_M + marginM,
  };
}

export function unionRects(rects: readonly PlaneRect[]): PlaneRect {
  if (rects.length === 0) {
    throw new RangeError('Cannot take the union of zero rectangles.');
  }
  return {
    minE: Math.min(...rects.map((r) => r.minE)),
    minN: Math.min(...rects.map((r) => r.minN)),
    maxE: Math.max(...rects.map((r) => r.maxE)),
    maxN: Math.max(...rects.map((r) => r.maxN)),
  };
}

/** Lon/lat box enclosing a plane rectangle (edges sampled; the zone plane is conformal). */
export function planeRectToLonLatBox(frame: CityFrame, rect: PlaneRect): LonLatBox {
  let west = Number.POSITIVE_INFINITY;
  let east = Number.NEGATIVE_INFINITY;
  let south = Number.POSITIVE_INFINITY;
  let north = Number.NEGATIVE_INFINITY;
  const steps = 8;
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const e = rect.minE + (rect.maxE - rect.minE) * f;
    const n = rect.minN + (rect.maxN - rect.minN) * f;
    for (const [pe, pn] of [
      [e, rect.minN],
      [e, rect.maxN],
      [rect.minE, n],
      [rect.maxE, n],
    ] as const) {
      const ll = frame.jprcsToLonLat(pe, pn);
      west = Math.min(west, ll.lonDeg);
      east = Math.max(east, ll.lonDeg);
      south = Math.min(south, ll.latDeg);
      north = Math.max(north, ll.latDeg);
    }
  }
  return { west, south, east, north };
}

export function keyOf(ctx: CompileContext, tile: TileIndex): string {
  return tileKey(ctx.epsg, tile);
}
