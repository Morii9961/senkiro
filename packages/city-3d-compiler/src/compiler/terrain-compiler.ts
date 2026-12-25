/**
 * Terrain compiler: samples the GSI elevation tile mosaic (DEM5A first, DEM10B only where the
 * higher-priority product has no data) at the absolute 5 m lattice of every 256 m tile and writes
 * `terrain.bin` (SENK3D kind 2). Lattice samples sit on absolute multiples of the spacing on the
 * zone plane, so two neighbouring tiles evaluate bit-identical heights on their shared edge.
 *
 * Samples without data in every product stay "no data"; no height is ever made up.
 *
 * GSI DEM tiles are orthometric T.P. heights; they pass through the datum guard untouched and are
 * never geoid-corrected.
 */

import {
  type GsiDemSource,
  type TerrainGridData,
  type TileIndex,
  terrainLatticeForTile,
  unprojectJprcsArray,
} from '@senkiro/city-3d-core';
import { type CompileContext, planeRectToLonLatBox, tilePlaneRect } from './context.ts';
import type { DatasetHeightGuard } from './height-policy.ts';
import { mapLimit, SourceFetchError } from './sources/fetcher.ts';
import {
  type LonLatBox,
  lonLatToGlobalPixel,
  XYZ_TILE_PX,
  xyzTilesCovering,
  xyzTileUrl,
} from './sources/geo-grids.ts';
import { decodePngRgb } from './sources/png.ts';

export const GSI_ELEVATION_NA = 0x800000;

/** GSI elevation PNG pixel → metres (T.P.), or NaN for the no-data value 2^23. */
export function decodeGsiElevation(r: number, g: number, b: number): number {
  const x = (r << 16) | (g << 8) | b;
  if (x === GSI_ELEVATION_NA) {
    return Number.NaN;
  }
  return (x < GSI_ELEVATION_NA ? x : x - 0x1000000) * 0.01;
}

interface DemTile {
  readonly heights: Float32Array | null;
}

/** One GSI DEM product at its zoom: the fetched tiles plus bilinear sampling. */
class DemLayer {
  readonly source: GsiDemSource;
  readonly #tiles = new Map<string, DemTile>();
  missingTiles = 0;
  fetchedTiles = 0;

  constructor(source: GsiDemSource) {
    this.source = source;
  }

  async prepare(ctx: CompileContext, box: LonLatBox, guard: DatasetHeightGuard): Promise<void> {
    const wanted = xyzTilesCovering(box, this.source.zoom).filter(
      (t) => !this.#tiles.has(`${t.x}/${t.y}`),
    );
    await mapLimit(wanted, ctx.concurrency, async (t) => {
      const url = xyzTileUrl(this.source.tileUrlTemplate, this.source.zoom, t.x, t.y);
      let bytes: Uint8Array;
      try {
        bytes = await ctx.fetcher.fetch(url);
      } catch (error) {
        // GSI publishes no tile where a product has no coverage at all; that is "no data" for
        // this priority level, recorded in the statistics, never a substituted value.
        if (error instanceof SourceFetchError && error.code === 'NOT_FOUND') {
          this.missingTiles += 1;
          this.#tiles.set(`${t.x}/${t.y}`, { heights: null });
          return;
        }
        throw error;
      }
      const png = decodePngRgb(bytes);
      if (png.width !== XYZ_TILE_PX || png.height !== XYZ_TILE_PX) {
        throw new Error(
          `${url}: expected a 256×256 elevation tile, got ${png.width}×${png.height}.`,
        );
      }
      const heights = new Float32Array(XYZ_TILE_PX * XYZ_TILE_PX);
      for (let i = 0; i < heights.length; i += 1) {
        heights[i] = decodeGsiElevation(
          png.rgb[i * 3] as number,
          png.rgb[i * 3 + 1] as number,
          png.rgb[i * 3 + 2] as number,
        );
      }
      guard.passThrough(`${this.source.id}/${this.source.zoom}/${t.x}/${t.y}`, 'gsi-dem', heights);
      this.fetchedTiles += 1;
      this.#tiles.set(`${t.x}/${t.y}`, { heights });
    });
  }

  #pixel(px: number, py: number): number {
    const tx = Math.floor(px / XYZ_TILE_PX);
    const ty = Math.floor(py / XYZ_TILE_PX);
    const tile = this.#tiles.get(`${tx}/${ty}`);
    if (!tile) {
      throw new Error(
        `DEM layer ${this.source.id} was not prepared for tile ${this.source.zoom}/${tx}/${ty}.`,
      );
    }
    if (!tile.heights) {
      return Number.NaN;
    }
    return tile.heights[(py - ty * XYZ_TILE_PX) * XYZ_TILE_PX + (px - tx * XYZ_TILE_PX)] as number;
  }

  /** Bilinear between pixel centres; NaN if any of the four neighbours has no data. */
  sample(lonDeg: number, latDeg: number): number {
    const [gx, gy] = lonLatToGlobalPixel(lonDeg, latDeg, this.source.zoom);
    const fx = gx - 0.5;
    const fy = gy - 0.5;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const sx = fx - x0;
    const sy = fy - y0;
    const h00 = this.#pixel(x0, y0);
    const h10 = this.#pixel(x0 + 1, y0);
    const h01 = this.#pixel(x0, y0 + 1);
    const h11 = this.#pixel(x0 + 1, y0 + 1);
    return h00 * (1 - sx) * (1 - sy) + h10 * sx * (1 - sy) + h01 * (1 - sx) * sy + h11 * sx * sy;
  }
}

export interface TerrainTileStats {
  readonly samples: number;
  /** Samples per DEM source id, in priority order. */
  readonly bySource: Readonly<Record<string, number>>;
  readonly noData: number;
  readonly minHeightM: number | null;
  readonly maxHeightM: number | null;
}

export interface CompiledTerrainTile {
  readonly tile: TileIndex;
  readonly grid: TerrainGridData;
  readonly stats: TerrainTileStats;
  readonly attributionIds: readonly string[];
}

export class TerrainCompiler {
  readonly #ctx: CompileContext;
  readonly #layers: DemLayer[];
  readonly #guard: DatasetHeightGuard;

  constructor(ctx: CompileContext, guard: DatasetHeightGuard) {
    this.#ctx = ctx;
    this.#guard = guard;
    this.#layers = [...ctx.config.gsiDemSources]
      .sort((a, b) => a.priority - b.priority)
      .map((s) => new DemLayer(s));
  }

  /** Fetches every DEM tile needed by `tiles` (one lattice step of margin). */
  async prepare(tiles: readonly TileIndex[]): Promise<void> {
    for (const tile of tiles) {
      const box = planeRectToLonLatBox(this.#ctx.frame, tilePlaneRect(tile, 16));
      for (const layer of this.#layers) {
        await layer.prepare(this.#ctx, box, this.#guard);
      }
    }
  }

  fetchSummary(): { sourceId: string; fetchedTiles: number; missingTiles: number }[] {
    return this.#layers.map((l) => ({
      sourceId: l.source.id,
      fetchedTiles: l.fetchedTiles,
      missingTiles: l.missingTiles,
    }));
  }

  compileTile(tile: TileIndex): CompiledTerrainTile {
    const lattice = terrainLatticeForTile(tile);
    const count = lattice.cols * lattice.rows;
    const plane = new Float64Array(count * 2);
    for (let r = 0; r < lattice.rows; r += 1) {
      for (let c = 0; c < lattice.cols; c += 1) {
        const i = r * lattice.cols + c;
        plane[i * 2] = lattice.originEasting + c * lattice.spacingM;
        plane[i * 2 + 1] = lattice.originNorthing + r * lattice.spacingM;
      }
    }
    const lonLat = unprojectJprcsArray(this.#ctx.epsg, plane);
    const heights = new Float32Array(count);
    const bySource: Record<string, number> = {};
    for (const layer of this.#layers) {
      bySource[layer.source.id] = 0;
    }
    let noData = 0;
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < count; i += 1) {
      const lon = lonLat[i * 2] as number;
      const lat = lonLat[i * 2 + 1] as number;
      let h = Number.NaN;
      for (const layer of this.#layers) {
        h = layer.sample(lon, lat);
        if (!Number.isNaN(h)) {
          bySource[layer.source.id] = (bySource[layer.source.id] as number) + 1;
          break;
        }
      }
      heights[i] = h;
      if (Number.isNaN(h)) {
        noData += 1;
      } else {
        const f = heights[i] as number;
        min = Math.min(min, f);
        max = Math.max(max, f);
      }
    }
    // Open water has no elevation in any product: the grid then says "no data" throughout, credited
    // to the products that say so. Whether that is plausible is the pack compiler's decision.
    const used =
      noData === count
        ? this.#layers
        : this.#layers.filter((l) => (bySource[l.source.id] as number) > 0);
    const attributionIds = [...new Set(used.map((l) => l.source.attributionId))];
    return {
      tile,
      attributionIds,
      grid: {
        epsg: this.#ctx.epsg,
        tile,
        packScope: false,
        meta: { cityId: this.#ctx.config.cityId, attributionIds },
        originEasting: lattice.originEasting,
        originNorthing: lattice.originNorthing,
        spacingM: lattice.spacingM,
        cols: lattice.cols,
        rows: lattice.rows,
        heights,
      },
      stats: {
        samples: count,
        bySource,
        noData,
        minHeightM: Number.isFinite(min) ? min : null,
        maxHeightM: Number.isFinite(max) ? max : null,
      },
    };
  }
}
