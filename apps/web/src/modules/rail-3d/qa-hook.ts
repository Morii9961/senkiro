import type {
  InspectionSubject,
  QualityTier,
  SixViewMode,
  WorldRuntime,
  WorldSnapshot,
} from '@senkiro/world-3d-runtime';
import { useRail3dStore } from '../../features/rail-3d/rail-3d-store.ts';

/** Read-only state and the same controls the HUD has, for end-to-end checks. */
export interface World3dQaHook {
  readonly mounted: boolean;
  readonly ready: boolean;
  readonly tilesLoaded: number;
  readonly tilesTotal: number;
  readonly buildings: number;
  readonly fps: number;
  readonly frameMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly viewMode: SixViewMode | null;
  readonly gpuObjects: number;
  readonly notFound: number;
  /** Whether leaving puts back a remembered map position (false for a direct link). */
  readonly hasAtlasReturnSnapshot: boolean;
  /** Mounts so far, and whether the last unmount freed every tracked object. */
  readonly mounts: number;
  readonly lastDispose: ReturnType<WorldRuntime['dispose']> | null;
  snapshot(): WorldSnapshot | null;
  setViewMode(mode: SixViewMode): void;
  setLocalHour(hour: number): void;
  setQuality(quality: QualityTier): void;
  flyToHub(hubId: string): void;
  selectCar(carNumber: number): void;
  /** Close look at a departure board or a train sign; `null` gives the camera back. */
  inspect(subject: InspectionSubject | null, hubId?: string): void;
  /** Places the platform walker ~4 m before a station's stair mouth (outer prompt zone). */
  approachStair(hubId: string): boolean;
  /** Enters the nearby station explorer from the outer stair prompt zone (same as pressing E). */
  enterNearbyStair(): boolean;
  /** Texts now on every departure board and on the train's signs. */
  signs(): ReturnType<WorldRuntime['signTexts']> | null;
}

const KEY = '__SENKIRO_3D_V3_QA__';
declare global {
  interface Window {
    [KEY]?: World3dQaHook;
  }
}

let mounts = 0;

function hook(
  runtime: WorldRuntime | null,
  lastDispose: World3dQaHook['lastDispose'],
): World3dQaHook {
  const snap = () => runtime?.snapshot() ?? null;
  return {
    mounted: runtime !== null,
    mounts,
    lastDispose,
    get ready() {
      return snap()?.ready ?? false;
    },
    get tilesLoaded() {
      return snap()?.tilesResident ?? 0;
    },
    get tilesTotal() {
      return snap()?.tilesTotal ?? 0;
    },
    get buildings() {
      return snap()?.buildings ?? 0;
    },
    get fps() {
      return snap()?.fps ?? 0;
    },
    get frameMs() {
      return snap()?.frameMs ?? 0;
    },
    get drawCalls() {
      return snap()?.drawCalls ?? 0;
    },
    get triangles() {
      return snap()?.triangles ?? 0;
    },
    get viewMode() {
      return snap()?.viewMode ?? null;
    },
    get gpuObjects() {
      return Object.values(snap()?.gpu ?? {}).reduce((a, b) => a + b, 0);
    },
    get notFound() {
      return snap()?.assets.notFound ?? 0;
    },
    get hasAtlasReturnSnapshot() {
      return useRail3dStore.getState().returnSnapshot !== null;
    },
    snapshot: snap,
    setViewMode: (mode) => runtime?.setViewMode(mode),
    setLocalHour: (hour) => runtime?.setLocalHour(hour),
    setQuality: (quality) => runtime?.setQuality(quality),
    flyToHub: (hubId) => runtime?.flyToHub(hubId),
    selectCar: (carNumber) => runtime?.selectCar(carNumber),
    inspect: (subject, hubId) => runtime?.inspect(subject, hubId ?? null),
    approachStair: (hubId) => runtime?.approachStair(hubId) ?? false,
    enterNearbyStair: () => runtime?.enterNearbyStair() ?? false,
    signs: () => runtime?.signTexts() ?? null,
  };
}

export function publishQaHook(runtime: WorldRuntime): void {
  mounts += 1;
  window[KEY] = hook(runtime, window[KEY]?.lastDispose ?? null);
}

export function retireQaHook(result: ReturnType<WorldRuntime['dispose']>): void {
  window[KEY] = hook(null, result);
}
