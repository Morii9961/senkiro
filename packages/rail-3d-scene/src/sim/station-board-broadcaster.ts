/**
 * V2-W1-S3 · Broadcasts `StationLiveBoardSnapshot`s to platform widgets (W1-S2 ATOS LED shader,
 * W2 departure timing indicators / signals / clocks). Listeners only hear real state changes;
 * clock-hand consumers should read `latest()` every frame instead.
 */
import {
  computeStationLiveBoard,
  HERO_PLATFORMS,
  type HeroPlatformSpec,
  type MultiTrainSchedule,
  type StationLiveBoardOptions,
  type StationLiveBoardSnapshot,
  sameBoardState,
} from '@senkiro/rail-3d-core/v2';

export type StationBoardListener = (snapshot: StationLiveBoardSnapshot) => void;

export class StationBoardBroadcaster {
  private readonly platforms: Map<string, HeroPlatformSpec>;
  private readonly latestByPlatform = new Map<string, StationLiveBoardSnapshot>();
  private readonly listeners = new Map<string, Set<StationBoardListener>>();
  private disposed = false;

  constructor(
    private readonly schedule: MultiTrainSchedule,
    platforms: readonly HeroPlatformSpec[] = HERO_PLATFORMS,
    private readonly options: StationLiveBoardOptions = {},
  ) {
    this.platforms = new Map(platforms.map((p) => [p.platformId, p]));
    for (const platform of platforms) {
      // Validate bindings up front so a wrong platform fails at construction.
      schedule.service(platform.serviceId);
    }
  }

  get platformIds(): readonly string[] {
    return [...this.platforms.keys()];
  }

  /** Subscribe to one platform, or `'*'` for all. Returns an unsubscribe function. */
  subscribe(platformId: string, listener: StationBoardListener): () => void {
    if (this.disposed) {
      throw new Error('StationBoardBroadcaster is disposed');
    }
    if (platformId !== '*' && !this.platforms.has(platformId)) {
      throw new RangeError(`Unknown platform ${platformId}`);
    }
    const set = this.listeners.get(platformId) ?? new Set<StationBoardListener>();
    set.add(listener);
    this.listeners.set(platformId, set);
    return () => {
      set.delete(listener);
      if (set.size === 0) {
        this.listeners.delete(platformId);
      }
    };
  }

  get listenerCount(): number {
    let n = 0;
    for (const set of this.listeners.values()) {
      n += set.size;
    }
    return n;
  }

  /** Recompute every platform at `simS`; returns how many platforms changed state. */
  tick(simS: number): number {
    if (this.disposed) {
      return 0;
    }
    let changed = 0;
    for (const platform of this.platforms.values()) {
      const snapshot = computeStationLiveBoard(
        this.schedule.service(platform.serviceId),
        platform,
        simS,
        this.options,
      );
      const previous = this.latestByPlatform.get(platform.platformId);
      this.latestByPlatform.set(platform.platformId, snapshot);
      if (previous && sameBoardState(previous, snapshot)) {
        continue;
      }
      changed += 1;
      for (const key of [platform.platformId, '*']) {
        for (const listener of this.listeners.get(key) ?? []) {
          listener(snapshot);
        }
      }
    }
    return changed;
  }

  latest(platformId: string): StationLiveBoardSnapshot | null {
    return this.latestByPlatform.get(platformId) ?? null;
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    this.latestByPlatform.clear();
  }
}
