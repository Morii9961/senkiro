/**
 * `CityTileStreamManager`: decides which tiles (and which parts of them) should be resident for
 * the current camera, loads them through a `TileDecoder` (normally the Web Worker), and releases
 * them under an LRU memory budget so the renderer can free GPU resources.
 *
 * Rings by horizontal distance from the eye to the tile square:
 *   near ≤ nearM : terrain + ortho + mesh + GI probes (everything)
 *   mid  ≤ midM  : terrain + ortho + mesh (buildings and street scene, no GI)
 *   far  ≤ farM  : terrain + ortho (cheap backdrop)
 * Tiles outside the view frustum keep their ring but load after visible ones. Parts above a
 * tile's current ring are released once it falls `hysteresis` beyond the ring; tiles beyond
 * `farM × hysteresis` are released entirely.
 *
 * Failures are reported through `onError` with a `CityTileStreamError` and the tile is marked
 * failed. Nothing is ever substituted for a missing tile.
 */

import { CITY_TILE_SIZE_M } from '@senkiro/city-3d-core';
import {
  PACK_MANIFEST_FILE,
  type PackManifest,
  type PackTile,
  parsePackManifest,
} from '../pack-manifest.ts';
import {
  CityTileStreamError,
  type TileDecoder,
  type TilePart,
  type TilePayload,
} from './protocol.ts';
import { type FetchLike, joinUrl } from './tile-loader.ts';

export type TileLevel = 0 | 1 | 2 | 3;
/** Parts required at each level (0 = not wanted). */
export const LEVEL_PARTS: Readonly<Record<TileLevel, readonly TilePart[]>> = {
  0: [],
  1: ['terrain', 'ortho'],
  2: ['terrain', 'ortho', 'mesh'],
  3: ['terrain', 'ortho', 'mesh', 'gi'],
};

export interface StreamRings {
  readonly nearM: number;
  readonly midM: number;
  readonly farM: number;
  readonly hysteresis: number;
}

export const DEFAULT_MAX_RESIDENT_BYTES = 512 * 1024 * 1024;
export const DEFAULT_RINGS: StreamRings = { nearM: 384, midM: 1024, farM: 2560, hysteresis: 1.25 };

/** Plane a·e + b·n + c·up + d ≥ 0 is inside (absolute zone-plane ENU). */
export type FrustumPlane = readonly [number, number, number, number];

export interface StreamView {
  /** Eye position: absolute zone-plane easting, northing and orthometric height. */
  readonly eye: readonly [number, number, number];
  readonly frustum?: readonly FrustumPlane[];
}

export interface TileReadyEvent {
  readonly key: string;
  readonly tile: PackTile;
  readonly level: TileLevel;
  /** Only the parts loaded by this request. */
  readonly payload: TilePayload;
}

export interface CityTileStreamOptions {
  readonly baseUrl: string;
  readonly manifest: PackManifest;
  readonly decoder: TileDecoder;
  readonly rings?: StreamRings;
  readonly maxConcurrentLoads?: number;
  /** Resident payload budget in bytes (LRU eviction beyond it). */
  readonly maxResidentBytes?: number;
  readonly onTileReady?: (event: TileReadyEvent) => void;
  /** The renderer must dispose GPU resources for these parts. */
  readonly onTileReleased?: (key: string, parts: readonly TilePart[]) => void;
  readonly onError?: (error: CityTileStreamError) => void;
}

interface Resident {
  readonly tile: PackTile;
  parts: Set<TilePart>;
  bytesByPart: Map<TilePart, number>;
  lastUsed: number;
}

export interface StreamStats {
  readonly residentTiles: number;
  readonly residentBytes: number;
  readonly inflight: number;
  readonly loadsStarted: number;
  readonly loadsCompleted: number;
  readonly loadsFailed: number;
  readonly loadsCancelled: number;
  readonly partsReleased: number;
  readonly tilesReleased: number;
  readonly failedTiles: number;
}

function partBytes(payload: TilePayload): Map<TilePart, number> {
  const out = new Map<TilePart, number>();
  const sum = (v: unknown): number => {
    if (ArrayBuffer.isView(v)) {
      return v.byteLength;
    }
    if (Array.isArray(v)) {
      return v.reduce((n: number, x) => n + sum(x), 0);
    }
    if (v !== null && typeof v === 'object') {
      return Object.values(v).reduce((n: number, x) => n + sum(x), 0);
    }
    return 0;
  };
  for (const part of ['terrain', 'ortho', 'mesh', 'gi'] as const) {
    if (payload[part]) {
      out.set(part, sum(payload[part]));
    }
  }
  return out;
}

export class CityTileStreamManager {
  readonly manifest: PackManifest;
  readonly #opts: CityTileStreamOptions;
  readonly #rings: StreamRings;
  readonly #byKey: Map<string, PackTile>;
  readonly #resident = new Map<string, Resident>();
  readonly #inflight = new Map<string, { parts: TilePart[]; controller: AbortController }>();
  readonly #failed = new Map<string, CityTileStreamError>();
  #frame = 0;
  #desired = new Map<string, { level: TileLevel; priority: number }>();
  /** The part of `#desired` that fits the byte budget, in priority order. */
  readonly #admitted = new Map<string, { level: TileLevel; priority: number }>();
  /** Decoded sizes seen so far (kept after release: numbers only, bounded by the pack). */
  readonly #measured = new Map<string, Map<TilePart, number>>();
  readonly #maxBytes: number;
  #stats = {
    loadsStarted: 0,
    loadsCompleted: 0,
    loadsFailed: 0,
    loadsCancelled: 0,
    partsReleased: 0,
    tilesReleased: 0,
  };
  #disposed = false;

  constructor(options: CityTileStreamOptions) {
    this.#opts = options;
    this.manifest = options.manifest;
    this.#rings = options.rings ?? DEFAULT_RINGS;
    this.#maxBytes = options.maxResidentBytes ?? DEFAULT_MAX_RESIDENT_BYTES;
    this.#byKey = new Map(options.manifest.tiles.map((t) => [t.key, t]));
  }

  /** Fetches and validates `pack-manifest.json`; a missing or invalid manifest throws. */
  static async open(
    baseUrl: string,
    decoder: TileDecoder,
    fetchFn: FetchLike,
    options: Omit<CityTileStreamOptions, 'baseUrl' | 'manifest' | 'decoder'> = {},
  ): Promise<CityTileStreamManager> {
    const url = joinUrl(baseUrl, PACK_MANIFEST_FILE);
    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await fetchFn(url);
    } catch (error) {
      throw new CityTileStreamError({
        code: 'MANIFEST_MISSING',
        message: error instanceof Error ? error.message : String(error),
        tileKey: null,
        url,
      });
    }
    if (!response.ok) {
      throw new CityTileStreamError({
        code: 'MANIFEST_MISSING',
        message: `HTTP ${response.status}; the city pack has not been compiled or deployed`,
        tileKey: null,
        url,
      });
    }
    let manifest: PackManifest;
    try {
      manifest = parsePackManifest(
        JSON.parse(new TextDecoder().decode(await response.arrayBuffer())),
      );
    } catch (error) {
      throw new CityTileStreamError({
        code: 'MANIFEST_INVALID',
        message: error instanceof Error ? error.message : String(error),
        tileKey: null,
        url,
      });
    }
    return new CityTileStreamManager({ ...options, baseUrl, manifest, decoder });
  }

  #distance(tile: PackTile, e: number, n: number): number {
    const minE = tile.tx * CITY_TILE_SIZE_M;
    const minN = tile.ty * CITY_TILE_SIZE_M;
    const dx = Math.max(minE - e, 0, e - (minE + CITY_TILE_SIZE_M));
    const dy = Math.max(minN - n, 0, n - (minN + CITY_TILE_SIZE_M));
    return Math.hypot(dx, dy);
  }

  #inFrustum(tile: PackTile, planes: readonly FrustumPlane[] | undefined): boolean {
    if (!planes || planes.length === 0) {
      return true;
    }
    const minE = tile.tx * CITY_TILE_SIZE_M;
    const minN = tile.ty * CITY_TILE_SIZE_M;
    const [z0, z1] = tile.heightRangeM;
    for (const [a, b, c, d] of planes) {
      // Positive vertex of the AABB along the plane normal.
      const e = a >= 0 ? minE + CITY_TILE_SIZE_M : minE;
      const n = b >= 0 ? minN + CITY_TILE_SIZE_M : minN;
      const u = c >= 0 ? z1 : z0;
      if (a * e + b * n + c * u + d < 0) {
        return false;
      }
    }
    return true;
  }

  #levelFor(distance: number, scale: number): TileLevel {
    const r = this.#rings;
    if (distance <= r.nearM * scale) {
      return 3;
    }
    if (distance <= r.midM * scale) {
      return 2;
    }
    return distance <= r.farM * scale ? 1 : 0;
  }

  /** Call once per frame (or when the camera moves). */
  update(view: StreamView): void {
    if (this.#disposed) {
      return;
    }
    this.#frame += 1;
    const [e, n] = view.eye;
    const desired = new Map<string, { level: TileLevel; priority: number }>();
    for (const tile of this.manifest.tiles) {
      const d = this.#distance(tile, e, n);
      const level = this.#levelFor(d, 1);
      const keep = this.#levelFor(d, this.#rings.hysteresis);
      const resident = this.#resident.get(tile.key);
      if (resident) {
        if (keep > 0) {
          resident.lastUsed = this.#frame;
        }
        this.#downgrade(tile.key, resident, keep);
      }
      if (level > 0) {
        const visible = this.#inFrustum(tile, view.frustum);
        desired.set(tile.key, {
          level,
          priority: d * (visible ? 1 : 4) + (visible ? 0 : CITY_TILE_SIZE_M),
        });
      }
    }
    // Cancel in-flight loads that are no longer wanted at all.
    for (const [key, job] of this.#inflight) {
      const tile = this.#byKey.get(key) as PackTile;
      if (this.#levelFor(this.#distance(tile, e, n), this.#rings.hysteresis) === 0) {
        job.controller.abort();
      }
    }
    this.#desired = desired;
    this.#admit();
    this.#enforceBudget();
    this.#pump();
  }

  #downgrade(key: string, resident: Resident, keepLevel: TileLevel): void {
    const allowed = new Set(LEVEL_PARTS[keepLevel]);
    const drop = [...resident.parts].filter((p) => !allowed.has(p));
    if (drop.length === 0) {
      return;
    }
    this.#release(key, resident, drop);
  }

  #release(key: string, resident: Resident, parts: readonly TilePart[]): void {
    for (const p of parts) {
      resident.parts.delete(p);
      resident.bytesByPart.delete(p);
    }
    this.#stats.partsReleased += parts.length;
    if (resident.parts.size === 0) {
      this.#resident.delete(key);
      this.#stats.tilesReleased += 1;
    }
    this.#opts.onTileReleased?.(key, parts);
  }

  /** Bytes a part occupies when resident: measured once loaded, else its file size. */
  #partCost(tile: PackTile, part: TilePart): number {
    const known = this.#measured.get(tile.key)?.get(part);
    if (known !== undefined) {
      return known;
    }
    const files = tile.files;
    return {
      terrain: files.terrain,
      ortho: files.ortho,
      mesh: files.mesh,
      gi: files.giProbes,
    }[part].bytes;
  }

  /**
   * Chooses, in priority order, the tiles that fit the byte budget (lowering a tile's level when
   * only its cheaper parts fit). Only admitted tiles are loaded, so an over-tight budget settles
   * on the nearest tiles instead of evicting and reloading forever. The first tile is always
   * admitted.
   */
  #admit(): void {
    const max = this.#maxBytes;
    this.#admitted.clear();
    let total = 0;
    for (const [key, d] of [...this.#desired].sort((x, y) => x[1].priority - y[1].priority)) {
      const tile = this.#byKey.get(key) as PackTile;
      let level = d.level;
      let cost = 0;
      for (; level > 0; level = (level - 1) as TileLevel) {
        cost = LEVEL_PARTS[level].reduce((n, part) => n + this.#partCost(tile, part), 0);
        if (total + cost <= max || this.#admitted.size === 0) {
          break;
        }
      }
      if (level === 0) {
        break;
      }
      total += cost;
      this.#admitted.set(key, { level, priority: d.priority });
    }
  }

  #pump(): void {
    const limit = this.#opts.maxConcurrentLoads ?? 4;
    // `#admitted` is already in priority order.
    for (const [key, d] of this.#admitted) {
      if (this.#inflight.size >= limit) {
        return;
      }
      if (this.#inflight.has(key) || this.#failed.has(key)) {
        continue;
      }
      const have = this.#resident.get(key)?.parts;
      const missing = LEVEL_PARTS[d.level].filter((part) => !have?.has(part));
      if (missing.length > 0) {
        this.#start(key, missing, d.level);
      }
    }
  }

  #start(key: string, parts: TilePart[], level: TileLevel): void {
    const tile = this.#byKey.get(key) as PackTile;
    const controller = new AbortController();
    this.#inflight.set(key, { parts, controller });
    this.#stats.loadsStarted += 1;
    this.#opts.decoder
      .load(
        {
          baseUrl: this.#opts.baseUrl,
          cityId: this.manifest.cityId,
          epsg: this.manifest.epsg,
          tile,
          parts,
        },
        controller.signal,
      )
      .then(
        (payload) => {
          this.#inflight.delete(key);
          if (this.#disposed) {
            return;
          }
          if (controller.signal.aborted) {
            this.#stats.loadsCancelled += 1;
            this.#pump();
            return;
          }
          this.#stats.loadsCompleted += 1;
          const resident = this.#resident.get(key) ?? {
            tile,
            parts: new Set<TilePart>(),
            bytesByPart: new Map<TilePart, number>(),
            lastUsed: this.#frame,
          };
          const measured = this.#measured.get(key) ?? new Map<TilePart, number>();
          for (const [p, bytes] of partBytes(payload)) {
            resident.parts.add(p);
            resident.bytesByPart.set(p, bytes);
            measured.set(p, bytes);
          }
          this.#measured.set(key, measured);
          resident.lastUsed = this.#frame;
          this.#resident.set(key, resident);
          this.#opts.onTileReady?.({ key, tile, level, payload });
          this.#enforceBudget();
          this.#pump();
        },
        (error: unknown) => {
          this.#inflight.delete(key);
          if (this.#disposed) {
            return;
          }
          const err =
            error instanceof CityTileStreamError
              ? error
              : new CityTileStreamError({
                  code: 'WORKER_FAILED',
                  message: error instanceof Error ? error.message : String(error),
                  tileKey: key,
                  url: null,
                });
          if (err.code === 'ABORTED') {
            this.#stats.loadsCancelled += 1;
          } else {
            this.#stats.loadsFailed += 1;
            this.#failed.set(key, err);
            this.#opts.onError?.(err);
          }
          this.#pump();
        },
      );
  }

  /** Releases memory beyond the budget: tiles that are not admitted, least recently used first. */
  #enforceBudget(): void {
    const max = this.#maxBytes;
    let total = this.residentBytes;
    // Two passes: the second one runs after re-admission with the now-measured sizes.
    for (let pass = 0; pass < 2 && total > max; pass += 1) {
      this.#admit();
      const distance = (key: string): number =>
        this.#desired.get(key)?.priority ?? Number.POSITIVE_INFINITY;
      const order = [...this.#resident]
        .filter(([key]) => !this.#admitted.has(key))
        .sort((x, y) => x[1].lastUsed - y[1].lastUsed || distance(y[0]) - distance(x[0]));
      for (const [key, resident] of order) {
        if (total <= max) {
          break;
        }
        const bytes = [...resident.bytesByPart.values()].reduce((sum, n) => sum + n, 0);
        this.#release(key, resident, [...resident.parts]);
        total -= bytes;
      }
      for (const [key, d] of this.#admitted) {
        const resident = this.#resident.get(key);
        if (total > max && resident) {
          this.#downgrade(key, resident, d.level);
        }
      }
      total = this.residentBytes;
    }
  }

  get residentBytes(): number {
    let total = 0;
    for (const r of this.#resident.values()) {
      for (const b of r.bytesByPart.values()) {
        total += b;
      }
    }
    return total;
  }

  residentParts(key: string): readonly TilePart[] {
    return [...(this.#resident.get(key)?.parts ?? [])];
  }

  failure(key: string): CityTileStreamError | null {
    return this.#failed.get(key) ?? null;
  }

  /** Forgets a failure so the tile may be requested again (e.g. after redeploying the pack). */
  retry(key: string): void {
    this.#failed.delete(key);
    this.#pump();
  }

  /** Counters for leak tests and debug overlays. */
  debugStats(): StreamStats {
    return {
      ...this.#stats,
      residentTiles: this.#resident.size,
      residentBytes: this.residentBytes,
      inflight: this.#inflight.size,
      failedTiles: this.#failed.size,
    };
  }

  /** Resolves when nothing is loading (tests and loading screens). */
  async idle(): Promise<void> {
    while (this.#inflight.size > 0) {
      await new Promise((r) => setTimeout(r, 1));
    }
  }

  dispose(): void {
    this.#disposed = true;
    for (const job of this.#inflight.values()) {
      job.controller.abort();
    }
    this.#inflight.clear();
    for (const [key, r] of [...this.#resident]) {
      this.#release(key, r, [...r.parts]);
    }
    this.#opts.decoder.dispose();
  }
}
