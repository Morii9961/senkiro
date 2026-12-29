import {
  type FleetLodLevel,
  fleetLodPath,
  pickFleetLod,
} from '@senkiro/rail-3d-assets/p4-fleet-lod';
import type * as THREE from 'three';
import { WorldRuntimeError } from './errors.ts';
import {
  disposeTemplateGeometry,
  type ImagePool,
  inSlices,
  type ModelSource,
  type Steps,
} from './glb-kit.ts';
import type { FleetPackRef } from './rail-alignment.ts';
import type { CarModel } from './train-models.ts';

export type { FleetLodLevel };

const ORDER: readonly FleetLodLevel[] = ['near', 'mid', 'far'];
/** A level no car has asked for in this time is given back: the next car often needs the same. */
export const LINGER_S = 4;
/** Before a download that failed is tried again. */
const RETRY_S = 30;
/** Work on a model per slice, before and after the first picture. */
const SLICE_MS = { curtain: 40, live: 4 } as const;

export interface FleetLevelsOptions {
  readonly pack: FleetPackRef;
  /** Model files of the train, without extension. */
  readonly files: readonly string[];
  readonly models: ModelSource;
  readonly bake: (file: string, root: THREE.Object3D, level: FleetLodLevel) => Steps<CarModel>;
}

interface Entry {
  readonly file: string;
  readonly level: FleetLodLevel;
  state: 'loading' | 'ready' | 'failed';
  model: CarModel | null;
  /** Asked for since the last sweep. A long frame must not count against what is on show. */
  wanted: boolean;
  /** Time without being asked for, or since the download failed. */
  idleS: number;
}

/**
 * The cars of a pack train at three levels of detail. Cars ask in every frame for what they show
 * and what they would rather show; what nobody asks for any more is dropped.
 */
export class FleetLevels {
  readonly #o: FleetLevelsOptions;
  readonly #entries = new Map<string, Entry>();
  readonly #pools = new Map<FleetLodLevel, ImagePool>();
  #closed = false;
  /** The world is on show: models are worked on in short slices between the frames. */
  live = false;

  private constructor(options: FleetLevelsOptions) {
    this.#o = options;
  }

  /**
   * Starts with the middle level of every car, which has the doors, bogies and signs of the original
   * in their places. Null where the pack has no levels of this train.
   */
  static async open(options: FleetLevelsOptions): Promise<FleetLevels | null> {
    const { files, pack } = options;
    if (files.some((f) => fleetLodPath(pack, f, 'mid') === null)) {
      return null;
    }
    const levels = new FleetLevels(options);
    try {
      await Promise.all(files.map((f) => levels.#load(levels.#entry(f, 'mid'))));
      return levels;
    } catch (error) {
      levels.dispose();
      if (error instanceof WorldRuntimeError && error.code === 'ASSET_MISSING') {
        return null;
      }
      throw error;
    }
  }

  /** The baked model once it is there; asks for it otherwise. To be called again in every frame. */
  want(file: string, level: FleetLodLevel): CarModel | null {
    const known = this.#entries.get(`${level}/${file}`);
    if (known?.state === 'failed') {
      if (known.idleS < RETRY_S) {
        return null;
      }
      this.#entries.delete(`${level}/${file}`);
    }
    const entry = this.#entry(file, level);
    if (entry.state === 'loading' && entry !== known) {
      // A car keeps the level it has when a better one cannot be read; the ledger has the failure.
      void this.#load(entry).catch(() => undefined);
    }
    entry.wanted = true;
    return entry.model;
  }

  /** No use waiting for this level now. */
  failed(file: string, level: FleetLodLevel): boolean {
    return this.#entries.get(`${level}/${file}`)?.state === 'failed';
  }

  /** Lets time pass and returns the models that are no longer needed. */
  sweep(dt: number): CarModel[] {
    const dropped: CarModel[] = [];
    for (const [key, entry] of this.#entries) {
      entry.idleS = entry.wanted ? 0 : entry.idleS + dt;
      entry.wanted = false;
      if (entry.state === 'ready' && entry.idleS > LINGER_S) {
        this.#entries.delete(key);
        dropped.push(entry.model as CarModel);
        const { level } = entry;
        if (![...this.#entries.values()].some((e) => e.level === level && e.state !== 'failed')) {
          this.#pools.delete(level);
        }
      }
    }
    return dropped;
  }

  dispose(): void {
    this.#closed = true;
    this.#entries.clear();
    this.#pools.clear();
  }

  #entry(file: string, level: FleetLodLevel): Entry {
    const key = `${level}/${file}`;
    let entry = this.#entries.get(key);
    if (!entry) {
      entry = { file, level, state: 'loading', model: null, wanted: true, idleS: 0 };
      this.#entries.set(key, entry);
    }
    return entry;
  }

  async #load(entry: Entry): Promise<void> {
    const { file, level } = entry;
    let pool = this.#pools.get(level);
    if (!pool) {
      pool = new Map();
      this.#pools.set(level, pool);
    }
    try {
      const path = fleetLodPath(this.#o.pack, file, level);
      if (path === null) {
        throw new WorldRuntimeError('ASSET_MISSING', `${file} has no level ${level}.`, file);
      }
      const root = await this.#o.models.load(path, pool);
      if (this.#closed) {
        disposeTemplateGeometry(root);
        return;
      }
      entry.model = await inSlices(
        this.#o.bake(file, root, level),
        () => SLICE_MS[this.live ? 'live' : 'curtain'],
      );
      entry.state = 'ready';
    } catch (error) {
      entry.state = 'failed';
      entry.wanted = false;
      entry.idleS = 0;
      throw error;
    }
  }
}

/** Steps between two levels. */
const gap = (a: FleetLodLevel, b: FleetLodLevel) => Math.abs(ORDER.indexOf(a) - ORDER.indexOf(b));

/**
 * Levels that suit a car at `distanceM` better than the one on show, best first; none when that one
 * is right. `heading` is the level being prepared, if any: it holds against flicker as well.
 */
export function betterLevels(
  distanceM: number,
  shown: FleetLodLevel,
  heading: FleetLodLevel = shown,
): FleetLodLevel[] {
  const wanted = pickFleetLod(distanceM, heading);
  return ORDER.filter((l) => gap(l, wanted) < gap(shown, wanted)).sort(
    (a, b) => gap(a, wanted) - gap(b, wanted),
  );
}

/** Whether `a` has more detail than `b`. */
export const isFiner = (a: FleetLodLevel, b: FleetLodLevel): boolean =>
  ORDER.indexOf(a) < ORDER.indexOf(b);
