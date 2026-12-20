import type {
  CleanedCorridor,
  HeroPlatformSpec,
  MultiTrainSchedule,
  StationLiveBoardSnapshot,
  TokyoHubId,
  TokyoV2SandboxCorridors,
} from '@senkiro/rail-3d-core/v2';
import type * as THREE from 'three';

import type {
  DioramaShot,
  DioramaShotId,
  FreeCameraRig,
  FreeCameraSnapshot,
} from '../camera/free-camera-rig.ts';
import type {
  FootprintNightGlowLayer,
  FootprintRideInput,
  FootprintUpdateResult,
} from '../footprint/footprint-night-glow-layer.ts';
import type { WebGL2ContextProbe } from '../gpu/capabilities.ts';
import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type {
  PlateauStreamingStats,
  TokyoPlateauCityLayer,
  TokyoPlateauCityLayerOptions,
} from '../plateau/tokyo-plateau-city-layer.ts';
import type { PhysicalSkyAndHdriRigOptions } from '../postfx/physical-sky-hdri-rig.ts';
import type { V2PostFxDiagnostics, V2PostFxPipelineOptions } from '../postfx/v2-postfx-pipeline.ts';
import type {
  SeriesGlbTemplateResult,
  TrainAnchor,
  TrainSeriesAppearance,
} from '../sim/multi-train-scene-driver.ts';
import type { StationBoardBroadcaster } from '../sim/station-board-broadcaster.ts';
import type {
  GsiTerrainStats,
  GsiTokyoTerrainLayer,
  GsiTokyoTerrainLayerOptions,
} from '../terrain/gsi-tokyo-terrain-layer.ts';
import type {
  GpuResourceCounts,
  LightingPresetId,
  QualityTier,
  SceneEngineEventListener,
  WebGL2Capabilities,
} from '../types.ts';

export type TokyoV2SceneMode = 'sandbox' | 'diorama';
export type TokyoV2DioramaId = 'shinjuku' | 'shibuya';

/**
 * Honest runtime status of the Wave 2 hero diorama slot:
 * - `'plateau_base_only'`: no Wave 2 hero GLB loader attached; displaying real PLATEAU 2025 base + cameras.
 * - `'loading'`: Wave 2 hero GLB loader is asynchronously fetching/building.
 * - `'mounted'`: Wave 2 hero diorama is mounted and its matching PLATEAU cutout box is active.
 * - `'degraded'`: loader failed or returned null; safely fell back to PLATEAU 2025 base.
 */
export type HeroDioramaAssetState = 'plateau_base_only' | 'loading' | 'mounted' | 'degraded';

export type TokyoV2NetworkStatus = 'online' | 'degraded_offline' | 'offline_fixture';

/** GSI DEM ground sampler in EPSG:6677 metres → TP metres (`null` when no tile covers it). */
export type GroundElevationSampler = (eastM: number, northM: number) => number | null;

export interface HeroDioramaLoadContext {
  readonly dioramaId: TokyoV2DioramaId;
  readonly qualityTier: QualityTier;
  readonly registry: GpuResourceRegistry;
  readonly signal: AbortSignal;
  /** V2-W3-S2 · Live GSI terrain sampler used to drop the diorama onto real ground. */
  readonly sampleGroundElevationTpM?: GroundElevationSampler;
}

/**
 * Live runtime hooks shared by hero dioramas and shared fixtures (V2-W3-S2). The engine calls
 * every hook that is present; all of them are optional so Wave 2 static mounts stay valid.
 */
export interface V2DynamicFixtureHooks {
  /** Platform board state changes (ATOS, timing indicator, signals, repeater). */
  readonly updateBoard?: (snapshot: StationLiveBoardSnapshot) => void;
  readonly updateSolarAltitude?: (solarAltitudeDeg: number) => void;
  /** Continuous `0..1440` JST solar axis (station clock hands). */
  readonly updateSolarMinutesJst?: (minutes: number) => void;
  /** Per-frame tick (ATOS bilingual rotation and `< 250 m` approach flash). */
  readonly update?: (dtSec: number) => void;
}

export interface MountedHeroDiorama extends V2DynamicFixtureHooks {
  readonly dioramaId: TokyoV2DioramaId;
  readonly root: THREE.Object3D;
  readonly label: string;
  readonly shots?: Partial<Record<DioramaShotId, DioramaShot>>;
  readonly boardPlatformId?: string;
  dispose(): void;
}

/**
 * Pluggable Wave 2 slot for W2-S1 (Shinjuku R1) and W2-S2 (Shibuya R1) hero dioramas.
 * Zero changes to `v2-engine` are required once Wave 2 loaders are supplied.
 */
export interface HeroDioramaLoader {
  readonly id: string;
  supports(dioramaId: TokyoV2DioramaId): boolean;
  load(ctx: HeroDioramaLoadContext): Promise<MountedHeroDiorama | null>;
}

export interface MountedSharedFixtures extends V2DynamicFixtureHooks {
  readonly root: THREE.Object3D;
  readonly fixtureCount: number;
  /** Hide stand-in clusters inside a hero diorama once its own fixtures are mounted. */
  readonly setHeroDioramaActive?: (dioramaId: TokyoV2DioramaId | null) => void;
  dispose(): void;
}

export interface SharedFixtureMountContext {
  readonly scene: THREE.Scene;
  readonly registry: GpuResourceRegistry;
  readonly qualityTier: QualityTier;
  /** V2-W3-S2 · Sandbox schedule, so fixtures can stand where simulated trains stop. */
  readonly schedule?: MultiTrainSchedule;
  readonly platforms?: readonly HeroPlatformSpec[];
  readonly sampleGroundElevationTpM?: GroundElevationSampler;
}

/**
 * Pluggable Wave 2 slot for W2-S3 shared railway fixtures (ATOS cabinets, platform clocks,
 * signals, overhead line gantries, E235/E233/N700S fleet meshes).
 */
export interface SharedFixtureProvider {
  readonly id: string;
  mount(ctx: SharedFixtureMountContext): MountedSharedFixtures;
}

export interface TokyoV2SceneEngineOptions {
  /** Cleaned Tokyo corridors (Yamanote loop, Chuo Rapid core, optional Shinkansen vista). */
  readonly corridors: TokyoV2SandboxCorridors;
  /** Optional custom schedule; defaults to `createMultiTrainSchedule(createTokyoV2SandboxServices(corridors))`. */
  readonly schedule?: MultiTrainSchedule;
  /** Optional platform list for `StationBoardBroadcaster`; defaults to `HERO_PLATFORMS`. */
  readonly platforms?: readonly HeroPlatformSpec[];
  readonly initialMode?: TokyoV2SceneMode;
  readonly initialDiorama?: TokyoV2DioramaId;
  readonly initialHub?: TokyoHubId;
  readonly initialWallTimeMs?: number;
  readonly initialSimTimeS?: number;
  readonly initialSimRate?: number;
  readonly initialSimPaused?: boolean;
  /** Continuous solar time in JST minutes (`0..1440`). Overrides `initialLightingPreset` if supplied. */
  readonly initialSolarMinutesJst?: number;
  readonly initialLightingPreset?: LightingPresetId;
  readonly solarDateIso?: string;
  readonly initialQualityTier?: QualityTier;
  readonly initialFootprintRides?: readonly FootprintRideInput[];
  readonly initialFootprintEnabled?: boolean;
  readonly reducedMotion?: boolean;
  /** Skip creating `THREE.WebGLRenderer` while running full scene graph & lifecycle (unit tests). */
  readonly headless?: boolean;
  /** Enable live CORS PLATEAU / GSI tile streaming when mounted (default: `!headless`). */
  readonly enableLiveNetworkStreaming?: boolean;
  readonly canvas?: HTMLCanvasElement | null;
  readonly glContextProbe?: WebGL2ContextProbe | null;
  readonly width?: number;
  readonly height?: number;
  readonly dpr?: number;
  readonly plateauOptions?: Partial<TokyoPlateauCityLayerOptions>;
  readonly terrainOptions?: Partial<GsiTokyoTerrainLayerOptions>;
  readonly postFxOptions?: Partial<V2PostFxPipelineOptions>;
  readonly skyOptions?: Partial<PhysicalSkyAndHdriRigOptions>;
  /** Pluggable Wave 2 hero diorama loader (Shinjuku / Shibuya). */
  readonly heroDioramaLoader?: HeroDioramaLoader | null;
  /** Pluggable Wave 2 shared railway fixtures provider. */
  readonly sharedFixtureProvider?: SharedFixtureProvider | null;
  /** V2-W3-S2 · Real fleet GLB consist templates keyed by `vehicleSeriesLabel`. */
  readonly trainSeriesTemplates?: Readonly<Partial<Record<string, THREE.Object3D>>>;
}

export interface TokyoV2SceneSnapshot {
  readonly mounted: boolean;
  readonly disposed: boolean;
  readonly degradedNoWebGL2: boolean;
  readonly contextLost: boolean;
  readonly mode: TokyoV2SceneMode;
  readonly activeDiorama: TokyoV2DioramaId;
  readonly heroAssetState: HeroDioramaAssetState;
  readonly heroAssetLabel: string;
  readonly sharedFixturesCount: number;
  /** V2-W3-S2 · `'glb'` once a real fleet consist replaced the proxy massing for that series. */
  readonly trainFleetAppearance: Readonly<Record<string, TrainSeriesAppearance>>;
  readonly activeHub: TokyoHubId | null;
  readonly solarMinutesJst: number;
  readonly solarJstIso: string;
  readonly solarAltitudeDeg: number;
  readonly lightingPresetHint: LightingPresetId;
  readonly qualityTier: QualityTier;
  readonly simTimeS: number;
  readonly simRate: number;
  readonly simPaused: boolean;
  readonly camera: FreeCameraSnapshot;
  readonly followingTrain: TrainAnchor | null;
  readonly trainCount: number;
  readonly liveBoards: Readonly<Record<string, StationLiveBoardSnapshot>>;
  readonly activePlatformBoard: StationLiveBoardSnapshot | null;
  readonly footprintEnabled: boolean;
  readonly footprintLitCount: number;
  readonly footprintNightGlowGain: number;
  readonly networkStatus: TokyoV2NetworkStatus;
  readonly plateauStats: PlateauStreamingStats;
  readonly terrainStats: GsiTerrainStats;
  readonly postFx: V2PostFxDiagnostics | null;
  readonly exposure: number;
  readonly resourceCounts: GpuResourceCounts;
  readonly capabilities: WebGL2Capabilities;
}

export interface TokyoV2SceneEngineController {
  mount(canvas?: HTMLCanvasElement | null): WebGL2Capabilities;
  dispose(): void;
  step(wallTimeMs: number): TokyoV2SceneSnapshot;
  setMode(
    mode: TokyoV2SceneMode,
    options?: {
      readonly dioramaId?: TokyoV2DioramaId;
      readonly hub?: TokyoHubId;
      readonly shot?: DioramaShotId;
    },
  ): void;
  setDiorama(dioramaId: TokyoV2DioramaId, shot?: DioramaShotId): void;
  setDioramaShot(shot: DioramaShotId): void;
  flyToHub(
    hub: TokyoHubId,
    options?: { readonly distanceM?: number; readonly tiltDeg?: number },
  ): void;
  pickTrainAtNdc(ndcX: number, ndcY: number): TrainAnchor | null;
  followTrainById(trainId: string): boolean;
  releaseTrainFollow(): void;
  setSolarMinutesJst(minutes: number): void;
  setLightingPreset(preset: LightingPresetId): void;
  setQualityTier(tier: QualityTier): void;
  setSimPaused(wallTimeMs: number, paused: boolean): void;
  setSimRate(wallTimeMs: number, rate: number): void;
  seekSimTime(wallTimeMs: number, simS: number): void;
  setFootprintRides(rides: readonly FootprintRideInput[]): FootprintUpdateResult;
  setFootprintEnabled(enabled: boolean): void;
  setReducedMotion(reduced: boolean): void;
  setViewport(width: number, height: number, dpr?: number): void;
  setHeroDioramaLoader(loader: HeroDioramaLoader | null): void;
  setSharedFixtureProvider(provider: SharedFixtureProvider | null): void;
  /** V2-W3-S2 · Inject (or with `null` revert) a real fleet GLB consist for one series. */
  setTrainSeriesGlbTemplate(
    series: string,
    template: THREE.Object3D | null,
  ): SeriesGlbTemplateResult;
  resetCamera(): void;
  getState(): TokyoV2SceneSnapshot;
  onEvent(listener: SceneEngineEventListener): () => void;
  getCameraRig(): FreeCameraRig;
  getPlateauLayer(): TokyoPlateauCityLayer;
  getTerrainLayer(): GsiTokyoTerrainLayer;
  getFootprintLayer(): FootprintNightGlowLayer;
  getBroadcaster(): StationBoardBroadcaster;
  getCorridors(): readonly CleanedCorridor[];
  getScene(): THREE.Scene;
}
