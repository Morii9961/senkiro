import type { LocalMetricPosition, SpatialFrameSpec } from '@senkiro/contracts';
import { TOKYO_CORRIDOR_FRAME, tileCenter, tileIndexAt } from '@senkiro/rail-3d-core';

import type { DegradationStep, TileDescriptor } from '../types.ts';

export interface StreamSchedulerConfig {
  readonly frame?: SpatialFrameSpec;
  readonly prefetchSeconds?: number;
  readonly serviceDecelMps2?: number;
  readonly baseLookaheadM?: number;
  readonly maxLookaheadM?: number;
  readonly frustumHalfAngleDeg?: number;
  readonly lateralMarginM?: number;
  readonly rearHysteresisM?: number;
  readonly evictionHysteresisM?: number;
  readonly maxConcurrentLoads?: number;
  readonly maxCachedTiles?: number;
  readonly gpuBudgetBytes?: number;
}

export interface StreamCameraInput {
  readonly position: LocalMetricPosition;
  readonly forwardXZ: { readonly x: number; readonly z: number };
  readonly speedMps: number;
  readonly directionSign?: 1 | -1;
  readonly upcomingStopPosition?: LocalMetricPosition | null;
  readonly approachingStopDistanceM?: number | null;
}

export interface TilePriorityScore {
  readonly tileId: string;
  readonly score: number;
  readonly distanceM: number;
  readonly inForwardFrustum: boolean;
  readonly inBrakingZone: boolean;
  readonly isRearRetained: boolean;
}

export interface StreamPlan {
  readonly generation: number;
  readonly forwardWindowM: number;
  readonly brakingDistanceM: number;
  readonly toLoad: readonly TilePriorityScore[];
  readonly retained: readonly string[];
  readonly toEvict: readonly string[];
  readonly degradationSteps: readonly DegradationStep[];
}

export interface CachedTileEntry<T = unknown> {
  readonly tileId: string;
  readonly contentHash: string;
  readonly generation: number;
  readonly gpuBytes: number;
  readonly cpuBackingBytes: number;
  readonly payload: T;
  readonly lastTouchedSeq: number;
}

const DEGRADATION_ORDER: readonly DegradationStep[] = [
  'shed_optional_props',
  'shed_distant_high_res',
  'shed_clouds',
  'shed_reflections',
];

function normalizeXZ(v: { readonly x: number; readonly z: number }): {
  readonly x: number;
  readonly z: number;
} {
  const len = Math.hypot(v.x, v.z);
  if (!(len > 1e-9)) {
    return { x: 0, z: 1 };
  }
  return { x: v.x / len, z: v.z / len };
}

export function tileKey(ix: number, iz: number): string {
  return `${ix}:${iz}`;
}

export class TileLruCache<T = unknown> {
  private readonly entries = new Map<string, CachedTileEntry<T>>();
  private readonly contentIndex = new Map<string, string>();
  private accessSeq = 0;

  constructor(private readonly maxEntries: number) {
    if (!(Number.isInteger(maxEntries) && maxEntries > 0)) {
      throw new RangeError('TileLruCache maxEntries must be a positive integer');
    }
  }

  get size(): number {
    return this.entries.size;
  }

  has(tileId: string, expectedHash?: string): boolean {
    const entry = this.entries.get(tileId);
    if (!entry) {
      return false;
    }
    return expectedHash === undefined || entry.contentHash === expectedHash;
  }

  get(tileId: string, expectedHash?: string): CachedTileEntry<T> | undefined {
    const entry = this.entries.get(tileId);
    if (!entry) {
      return undefined;
    }
    if (expectedHash !== undefined && entry.contentHash !== expectedHash) {
      return undefined;
    }
    this.accessSeq += 1;
    const touched: CachedTileEntry<T> = { ...entry, lastTouchedSeq: this.accessSeq };
    this.entries.set(tileId, touched);
    return touched;
  }

  put(
    entry: Omit<CachedTileEntry<T>, 'lastTouchedSeq'>,
    onEvict?: (evicted: CachedTileEntry<T>) => void,
  ): void {
    this.accessSeq += 1;
    const prev = this.entries.get(entry.tileId);
    if (prev && prev.contentHash !== entry.contentHash) {
      this.contentIndex.delete(prev.contentHash);
      onEvict?.(prev);
    }
    const stored: CachedTileEntry<T> = { ...entry, lastTouchedSeq: this.accessSeq };
    this.entries.set(entry.tileId, stored);
    this.contentIndex.set(entry.contentHash, entry.tileId);

    while (this.entries.size > this.maxEntries) {
      let oldest: CachedTileEntry<T> | undefined;
      for (const candidate of this.entries.values()) {
        if (!oldest || candidate.lastTouchedSeq < oldest.lastTouchedSeq) {
          oldest = candidate;
        }
      }
      if (!oldest) {
        break;
      }
      this.entries.delete(oldest.tileId);
      this.contentIndex.delete(oldest.contentHash);
      onEvict?.(oldest);
    }
  }

  delete(tileId: string, onEvict?: (evicted: CachedTileEntry<T>) => void): boolean {
    const existing = this.entries.get(tileId);
    if (!existing) {
      return false;
    }
    this.entries.delete(tileId);
    this.contentIndex.delete(existing.contentHash);
    onEvict?.(existing);
    return true;
  }

  clear(onEvict?: (evicted: CachedTileEntry<T>) => void): void {
    if (onEvict) {
      for (const entry of this.entries.values()) {
        onEvict(entry);
      }
    }
    this.entries.clear();
    this.contentIndex.clear();
  }

  totalGpuBytes(): number {
    let sum = 0;
    for (const entry of this.entries.values()) {
      sum += entry.gpuBytes;
    }
    return sum;
  }

  totalCpuBackingBytes(): number {
    let sum = 0;
    for (const entry of this.entries.values()) {
      sum += entry.cpuBackingBytes;
    }
    return sum;
  }

  keys(): string[] {
    return [...this.entries.keys()];
  }
}

export class CorridorStreamScheduler<T = unknown> {
  private readonly frame: SpatialFrameSpec;
  private readonly prefetchSeconds: number;
  private readonly serviceDecelMps2: number;
  private readonly baseLookaheadM: number;
  private readonly maxLookaheadM: number;
  private readonly frustumCosLimit: number;
  private readonly lateralMarginM: number;
  private readonly rearHysteresisM: number;
  private readonly evictionHysteresisM: number;
  private readonly maxConcurrentLoads: number;
  private readonly gpuBudgetBytes: number;
  private readonly cache: TileLruCache<T>;
  private readonly catalog = new Map<string, TileDescriptor>();
  private readonly inFlight = new Map<string, number>();
  private generation = 1;
  private staleDroppedCount = 0;
  private lastDirectionSign: 1 | -1 = 1;

  constructor(config: StreamSchedulerConfig = {}) {
    this.frame = config.frame ?? TOKYO_CORRIDOR_FRAME;
    this.prefetchSeconds = config.prefetchSeconds ?? 8;
    this.serviceDecelMps2 = config.serviceDecelMps2 ?? 0.95;
    this.baseLookaheadM = config.baseLookaheadM ?? 360;
    this.maxLookaheadM = config.maxLookaheadM ?? 960;
    const halfAngleRad = ((config.frustumHalfAngleDeg ?? 55) * Math.PI) / 180;
    this.frustumCosLimit = Math.cos(halfAngleRad);
    this.lateralMarginM = config.lateralMarginM ?? 320;
    this.rearHysteresisM = config.rearHysteresisM ?? 220;
    this.evictionHysteresisM = config.evictionHysteresisM ?? 140;
    this.maxConcurrentLoads = config.maxConcurrentLoads ?? 4;
    this.gpuBudgetBytes = config.gpuBudgetBytes ?? 384 * 1024 * 1024;
    this.cache = new TileLruCache<T>(config.maxCachedTiles ?? 48);
  }

  get currentGeneration(): number {
    return this.generation;
  }

  get droppedStaleResponses(): number {
    return this.staleDroppedCount;
  }

  get inFlightCount(): number {
    return this.inFlight.size;
  }

  get cachedTileCount(): number {
    return this.cache.size;
  }

  registerTiles(tiles: readonly TileDescriptor[]): void {
    for (const tile of tiles) {
      this.catalog.set(tile.tileId, tile);
    }
  }

  registerCorridorGrid(
    centers: readonly LocalMetricPosition[],
    radiusTiles = 1,
    contentHashPrefix = 'v1',
  ): TileDescriptor[] {
    const created: TileDescriptor[] = [];
    for (const point of centers) {
      const base = tileIndexAt(point, this.frame);
      for (let dx = -radiusTiles; dx <= radiusTiles; dx += 1) {
        for (let dz = -radiusTiles; dz <= radiusTiles; dz += 1) {
          const ix = base.ix + dx;
          const iz = base.iz + dz;
          const tileId = tileKey(ix, iz);
          if (this.catalog.has(tileId)) {
            continue;
          }
          const center = tileCenter({ ix, iz }, this.frame);
          const descriptor: TileDescriptor = {
            tileId,
            ix,
            iz,
            contentHash: `${contentHashPrefix}:${tileId}`,
            center,
            radiusM: Math.SQRT2 * (this.frame.tileSizeM * 0.5),
          };
          this.catalog.set(tileId, descriptor);
          created.push(descriptor);
        }
      }
    }
    return created;
  }

  /** Increment request generation on seek, reversal, corridor reset, or dispose. */
  bumpGeneration(): number {
    this.generation += 1;
    this.inFlight.clear();
    return this.generation;
  }

  computeBrakingDistanceM(speedMps: number): number {
    const v = Math.max(0, speedMps);
    return (v * v) / (2 * this.serviceDecelMps2);
  }

  plan(input: StreamCameraInput): StreamPlan {
    const directionSign = input.directionSign ?? 1;
    if (directionSign !== this.lastDirectionSign) {
      this.lastDirectionSign = directionSign;
      this.bumpGeneration();
    }

    const fwd = normalizeXZ(input.forwardXZ);
    const speedMps = Math.max(0, input.speedMps);
    const brakingDistanceM = this.computeBrakingDistanceM(speedMps);
    const forwardWindowM = Math.min(
      this.maxLookaheadM,
      this.baseLookaheadM + speedMps * this.prefetchSeconds + brakingDistanceM,
    );

    const candidates: TilePriorityScore[] = [];
    const retainedSet = new Set<string>();
    const toEvict: string[] = [];

    for (const tile of this.catalog.values()) {
      const dx = tile.center.x - input.position.x;
      const dz = tile.center.z - input.position.z;
      const dist = Math.hypot(dx, dz);
      const along = dx * fwd.x + dz * fwd.z;
      const lateral = Math.abs(dx * -fwd.z + dz * fwd.x);
      const cosAngle = dist > 1e-6 ? along / dist : 1;

      const inForwardFrustum =
        (along >= -tile.radiusM &&
          along <= forwardWindowM + tile.radiusM &&
          (cosAngle >= this.frustumCosLimit || lateral <= this.lateralMarginM + tile.radiusM)) ||
        dist <= this.frame.tileSizeM;

      let inBrakingZone = false;
      if (input.upcomingStopPosition) {
        const stopDist = Math.hypot(
          tile.center.x - input.upcomingStopPosition.x,
          tile.center.z - input.upcomingStopPosition.z,
        );
        const approachingWindow = Math.max(240, brakingDistanceM + 160);
        const trainToStop =
          input.approachingStopDistanceM ??
          Math.hypot(
            input.upcomingStopPosition.x - input.position.x,
            input.upcomingStopPosition.z - input.position.z,
          );
        if (
          trainToStop <= forwardWindowM + 120 &&
          stopDist <= Math.min(approachingWindow, this.frame.tileSizeM * 1.5)
        ) {
          inBrakingZone = true;
        }
      }

      const isCached = this.cache.has(tile.tileId, tile.contentHash);
      const isRearRetained =
        isCached &&
        along < 0 &&
        along >= -(this.rearHysteresisM + this.evictionHysteresisM + tile.radiusM) &&
        lateral <= this.lateralMarginM + this.evictionHysteresisM + tile.radiusM;

      const keepForForward =
        isCached &&
        along >= -this.rearHysteresisM &&
        along <= forwardWindowM + this.evictionHysteresisM + tile.radiusM &&
        lateral <= this.lateralMarginM + this.evictionHysteresisM + tile.radiusM;

      if (inForwardFrustum || inBrakingZone || isRearRetained || keepForForward) {
        retainedSet.add(tile.tileId);
      }

      if ((inForwardFrustum || inBrakingZone) && !isCached && !this.inFlight.has(tile.tileId)) {
        // Higher score = load sooner. Immediate train neighborhood & station braking zone top the queue.
        let score = 1000 / (1 + dist / 128);
        if (inForwardFrustum && along >= 0) {
          score += 250 * Math.max(0, cosAngle);
        }
        if (inBrakingZone) {
          score += 500;
        }
        if (tile.isStationZone) {
          score += 350;
        }
        candidates.push({
          tileId: tile.tileId,
          score,
          distanceM: dist,
          inForwardFrustum,
          inBrakingZone,
          isRearRetained: false,
        });
      }
    }

    for (const cachedId of this.cache.keys()) {
      if (!retainedSet.has(cachedId)) {
        toEvict.push(cachedId);
      }
    }

    candidates.sort((a, b) => b.score - a.score || a.distanceM - b.distanceM);
    const availableSlots = Math.max(0, this.maxConcurrentLoads - this.inFlight.size);
    const toLoad = candidates.slice(0, availableSlots);

    const degradationSteps = this.evaluateDegradationSteps();

    return {
      generation: this.generation,
      forwardWindowM,
      brakingDistanceM,
      toLoad,
      retained: [...retainedSet],
      toEvict,
      degradationSteps,
    };
  }

  markRequested(tileId: string, generation = this.generation): boolean {
    if (generation !== this.generation) {
      return false;
    }
    this.inFlight.set(tileId, generation);
    return true;
  }

  /**
   * Commit a decoded tile only if its request generation matches the active generation
   * and its contentHash matches the registered manifest entry.
   */
  commitLoaded(
    tileId: string,
    generation: number,
    contentHash: string,
    payload: T,
    gpuBytes: number,
    cpuBackingBytes: number,
    onEvict?: (evicted: CachedTileEntry<T>) => void,
  ): {
    readonly accepted: boolean;
    readonly reason: 'accepted' | 'stale_generation' | 'hash_mismatch';
  } {
    if (generation !== this.generation) {
      this.staleDroppedCount += 1;
      return { accepted: false, reason: 'stale_generation' };
    }
    const descriptor = this.catalog.get(tileId);
    if (descriptor && descriptor.contentHash !== contentHash) {
      this.inFlight.delete(tileId);
      this.staleDroppedCount += 1;
      return { accepted: false, reason: 'hash_mismatch' };
    }
    this.inFlight.delete(tileId);
    this.cache.put(
      { tileId, contentHash, generation, gpuBytes, cpuBackingBytes, payload },
      onEvict,
    );
    return { accepted: true, reason: 'accepted' };
  }

  failRequest(tileId: string, generation: number): void {
    if (this.inFlight.get(tileId) === generation) {
      this.inFlight.delete(tileId);
    }
  }

  evictTiles(tileIds: readonly string[], onEvict?: (evicted: CachedTileEntry<T>) => void): number {
    let evicted = 0;
    for (const id of tileIds) {
      if (this.cache.delete(id, onEvict)) {
        evicted += 1;
      }
    }
    return evicted;
  }

  getCached(tileId: string): CachedTileEntry<T> | undefined {
    return this.cache.get(tileId);
  }

  getActiveTileIds(): string[] {
    return this.cache.keys();
  }

  totalGpuBytes(): number {
    return this.cache.totalGpuBytes();
  }

  totalCpuBackingBytes(): number {
    return this.cache.totalCpuBackingBytes();
  }

  evaluateDegradationSteps(): readonly DegradationStep[] {
    const ratio = this.cache.totalGpuBytes() / this.gpuBudgetBytes;
    if (ratio <= 0.75) {
      return [];
    }
    if (ratio <= 0.85) {
      return DEGRADATION_ORDER.slice(0, 1);
    }
    if (ratio <= 0.95) {
      return DEGRADATION_ORDER.slice(0, 2);
    }
    if (ratio <= 1.05) {
      return DEGRADATION_ORDER.slice(0, 3);
    }
    return DEGRADATION_ORDER;
  }

  clear(onEvict?: (evicted: CachedTileEntry<T>) => void): void {
    this.bumpGeneration();
    this.cache.clear(onEvict);
  }
}
