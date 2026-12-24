/**
 * Aerial top-view atlas: resamples GSI `seamlessphoto` XYZ tiles (Web Mercator) onto each 256 m
 * tile of the zone plane and writes a compact JPEG `r_{tx}_{ty}.jpg`. Image rows run north → south
 * (top row = northern tile edge), columns west → east, so a tile-local point (e, n) maps to
 * `u = e / 256`, `v = n / 256` with the texture's `flipY` convention. A missing photo tile is an
 * error — there is no grey filler.
 */

import { CITY_TILE_SIZE_M, type TileIndex, unprojectJprcsArray } from '@senkiro/city-3d-core';
import jpeg from 'jpeg-js';
import { type CompileContext, planeRectToLonLatBox, tilePlaneRect } from './context.ts';
import { mapLimit } from './sources/fetcher.ts';
import {
  lonLatToGlobalPixel,
  XYZ_TILE_PX,
  xyzTilesCovering,
  xyzTileUrl,
} from './sources/geo-grids.ts';

export interface OrthoOptions {
  /** Output edge length in pixels (512 → 0.5 m per pixel). */
  readonly sizePx: number;
  readonly jpegQuality: number;
}

export const DEFAULT_ORTHO_OPTIONS: OrthoOptions = { sizePx: 512, jpegQuality: 72 };

export function orthoFileName(tile: TileIndex): string {
  return `r_${tile.tx}_${tile.ty}.jpg`;
}

export interface BakedOrtho {
  readonly jpeg: Uint8Array;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly metersPerPixel: number;
  readonly sourceTiles: number;
}

interface Rgba {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

export class OrthoAtlasBaker {
  readonly #ctx: CompileContext;
  readonly #opts: OrthoOptions;
  readonly #cache = new Map<string, Promise<Rgba>>();
  readonly #counted = new Set<string>();
  /** Source photo tiles used, counted once per tile row (the lifetime of the decode cache). */
  fetchedTiles = 0;

  constructor(ctx: CompileContext, opts: OrthoOptions = DEFAULT_ORTHO_OPTIONS) {
    this.#ctx = ctx;
    this.#opts = opts;
  }

  #tile(x: number, y: number): Promise<Rgba> {
    const key = `${x}/${y}`;
    let pending = this.#cache.get(key);
    if (!pending) {
      const src = this.#ctx.config.gsiOrthoSource;
      const url = xyzTileUrl(src.tileUrlTemplate, src.zoom, x, y);
      pending = this.#ctx.fetcher.fetch(url).then((bytes) => {
        const img = jpeg.decode(bytes, {
          useTArray: true,
          formatAsRGBA: true,
          maxMemoryUsageInMB: 64,
        });
        if (img.width !== XYZ_TILE_PX || img.height !== XYZ_TILE_PX) {
          throw new Error(`${url}: expected a 256×256 photo tile, got ${img.width}×${img.height}.`);
        }
        return { width: img.width, height: img.height, data: img.data };
      });
      this.#cache.set(key, pending);
    }
    return pending;
  }

  /** Drops decoded source tiles (call between tile rows to bound memory). */
  releaseCache(): void {
    this.#cache.clear();
    this.#counted.clear();
  }

  #sourceTiles(tile: TileIndex): { x: number; y: number }[] {
    const box = planeRectToLonLatBox(this.#ctx.frame, tilePlaneRect(tile, 2));
    return xyzTilesCovering(box, this.#ctx.config.gsiOrthoSource.zoom);
  }

  /** Books the source tiles of `tile` without baking it (tile taken over from an earlier run). */
  countSourceTiles(tile: TileIndex): void {
    for (const t of this.#sourceTiles(tile)) {
      const key = `${t.x}/${t.y}`;
      if (!this.#counted.has(key)) {
        this.#counted.add(key);
        this.fetchedTiles += 1;
      }
    }
  }

  async bake(tile: TileIndex): Promise<BakedOrtho> {
    const src = this.#ctx.config.gsiOrthoSource;
    const size = this.#opts.sizePx;
    const needed = this.#sourceTiles(tile);
    this.countSourceTiles(tile);
    const tiles = new Map<string, Rgba>();
    await mapLimit(needed, this.#ctx.concurrency, async (t) => {
      tiles.set(`${t.x}/${t.y}`, await this.#tile(t.x, t.y));
    });
    const mpp = CITY_TILE_SIZE_M / size;
    const plane = new Float64Array(size * size * 2);
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const i = row * size + col;
        plane[i * 2] = tile.tx * CITY_TILE_SIZE_M + (col + 0.5) * mpp;
        plane[i * 2 + 1] = (tile.ty + 1) * CITY_TILE_SIZE_M - (row + 0.5) * mpp;
      }
    }
    const lonLat = unprojectJprcsArray(this.#ctx.epsg, plane);
    const out = new Uint8Array(size * size * 4);
    const fetchPx = (gx: number, gy: number, c: number): number => {
      const tx = Math.floor(gx / XYZ_TILE_PX);
      const ty = Math.floor(gy / XYZ_TILE_PX);
      const img = tiles.get(`${tx}/${ty}`);
      if (!img) {
        throw new Error(
          `Photo tile ${src.zoom}/${tx}/${ty} was not loaded for tile ${tile.tx}_${tile.ty}.`,
        );
      }
      return img.data[
        ((gy - ty * XYZ_TILE_PX) * XYZ_TILE_PX + (gx - tx * XYZ_TILE_PX)) * 4 + c
      ] as number;
    };
    for (let i = 0; i < size * size; i += 1) {
      const [gx, gy] = lonLatToGlobalPixel(
        lonLat[i * 2] as number,
        lonLat[i * 2 + 1] as number,
        src.zoom,
      );
      const fx = gx - 0.5;
      const fy = gy - 0.5;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const sx = fx - x0;
      const sy = fy - y0;
      for (let c = 0; c < 3; c += 1) {
        const v =
          fetchPx(x0, y0, c) * (1 - sx) * (1 - sy) +
          fetchPx(x0 + 1, y0, c) * sx * (1 - sy) +
          fetchPx(x0, y0 + 1, c) * (1 - sx) * sy +
          fetchPx(x0 + 1, y0 + 1, c) * sx * sy;
        out[i * 4 + c] = Math.round(v);
      }
      out[i * 4 + 3] = 255;
    }
    const encoded = jpeg.encode({ data: out, width: size, height: size }, this.#opts.jpegQuality);
    return {
      jpeg: new Uint8Array(encoded.data),
      widthPx: size,
      heightPx: size,
      metersPerPixel: mpp,
      sourceTiles: needed.length,
    };
  }
}
