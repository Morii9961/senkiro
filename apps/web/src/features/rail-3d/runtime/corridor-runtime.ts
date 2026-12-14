/**
 * Real Shin-Okubo (JY16) → Shinjuku (JY17 Track 14) corridor assembly and QA hook types.
 * Strictly lazy-loaded inside `apps/web/src/slots/adapters/rail-3d.tsx`.
 */
import type { PhysicalTrack, RailSceneCamera, StoppingAnchor } from '@senkiro/contracts';
import {
  SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK,
  SHIN_OKUBO_SHINJUKU_PROVENANCE,
} from '@senkiro/data-tokyo-3d';
import {
  extendTrackWithNorthBuffer,
  NORTH_STAGING_BUFFER_FROM_CP02_M,
} from '@senkiro/rail-3d-assets';
import {
  compileShinjukuCorridor,
  createRunTimeline,
  createShinjukuCorridorStops,
  type E235Consist,
  type RunTimeline,
  readE235Dimensions,
} from '@senkiro/rail-3d-core';
import type {
  DeterministicRegressionConfig,
  LightingPresetId,
  QualityTier,
  RailSceneRegressionHook,
  RenderTelemetryStats,
  SideWindowSide,
} from '@senkiro/rail-3d-scene';
import e235Evidence from '../../../../../../docs/3d-research/e235-dimensions.json';
import corridorEvidence from '../../../../../../docs/3d-research/shinjuku-anchor-control-points.json';
import type { StoredAtlasSnapshot } from '../rail-3d-store.ts';
import type { Rail3dFallbackKind } from './hud-messages.ts';

export const CORRIDOR_DURATION_MS = 70_000;
export const CORRIDOR_ARRIVAL_START_MS = 60_000;
export const CORRIDOR_ARRIVAL_DWELL_MS = 62_000;

export const CORRIDOR_CHECKPOINTS = {
  K0: 0,
  K1: 8_000,
  K2: 30_000,
  K3: 52_000,
  K4: 62_000,
} as const;

export type CorridorCheckpointId = keyof typeof CORRIDOR_CHECKPOINTS;

export interface CorridorRuntimeBundle {
  readonly track: PhysicalTrack;
  readonly arcShiftM: number;
  readonly consist: E235Consist;
  readonly timeline: RunTimeline;
  readonly departureStop: StoppingAnchor;
  readonly arrivalStop: StoppingAnchor;
}

let cachedBundle: CorridorRuntimeBundle | null = null;

/**
 * Compile and cache the real buffered Shin-Okubo → Shinjuku corridor track, E235-000 consist,
 * D3D-1 schematic stops (`doorSyncAllowed: false`), and deterministic K0–K4 timeline.
 */
export function getShinOkuboShinjukuRuntimeBundle(): CorridorRuntimeBundle {
  if (cachedBundle !== null) {
    return cachedBundle;
  }
  const baseTrack = compileShinjukuCorridor(corridorEvidence).track;
  const northExtensionM = NORTH_STAGING_BUFFER_FROM_CP02_M - 50.1;
  const { track, arcShiftM } = extendTrackWithNorthBuffer(baseTrack, northExtensionM);
  const consist = readE235Dimensions(e235Evidence);

  // Lead coupler at Shin-Okubo CP-02 (240 m > 220 m consist length) → Shinjuku Track 14
  const departureSM = Math.max(240, Math.round(50.1 + arcShiftM));
  const arrivalSM = Math.min(track.lengthM - 2, Math.round(1220 + arcShiftM));
  const { departure, arrival } = createShinjukuCorridorStops(departureSM, arrivalSM);

  const timeline = createRunTimeline({
    knots: [
      { timeMs: 0, arcSM: departureSM, speedMps: 0 },
      { timeMs: 30_000, arcSM: Math.round((departureSM + arrivalSM) * 0.5), speedMps: 18 },
      { timeMs: CORRIDOR_ARRIVAL_START_MS, arcSM: arrivalSM, speedMps: 0 },
      { timeMs: CORRIDOR_DURATION_MS, arcSM: arrivalSM, speedMps: 0 },
    ],
    doorWindows: [
      {
        openingMs: 61_000,
        openMs: 63_400,
        closingMs: 66_000,
        closedMs: 68_800,
      },
    ],
    checkpoints: CORRIDOR_CHECKPOINTS,
  });

  cachedBundle = {
    track,
    arcShiftM,
    consist,
    timeline,
    departureStop: departure,
    arrivalStop: arrival,
  };
  return cachedBundle;
}

export interface Rail3dQaUiSnapshot {
  readonly corridorId: string;
  readonly sceneVersion: string;
  readonly cameraPreset: RailSceneCamera;
  readonly sideWindowSide: SideWindowSide;
  readonly lightingPreset: LightingPresetId;
  readonly qualityTier: QualityTier;
  readonly scriptTimeMs: number;
  readonly durationMs: number;
  readonly paused: boolean;
  readonly arrived: boolean;
  readonly doorSyncAllowed: boolean;
  readonly arrivalFidelity: 'schematic';
  readonly fallbackKind: Rail3dFallbackKind | null;
  readonly e235SourceKind: 'glb_draco' | 'parametric_fallback';
  readonly heroLoadedCount: number;
  readonly heroFailedCount: number;
  readonly hasAtlasReturnSnapshot: boolean;
}

/**
 * Controlled QA regression hook mounted on `window.__SENKIRO_RAIL_3D_QA__` for W3-S2
 * deterministic K0–K5 four-period captures and frame-time telemetry.
 */
export interface Rail3dWindowQaHook extends RailSceneRegressionHook {
  applyDeterministicState(config: DeterministicRegressionConfig): RenderTelemetryStats;
  getUiState(): Rail3dQaUiSnapshot;
  getAtlasReturnSnapshot(): StoredAtlasSnapshot | null;
  getProvenanceAttributions(): readonly string[];
}

export const RAIL_3D_QA_GLOBAL = '__SENKIRO_RAIL_3D_QA__';

export function getCorridorManifestData() {
  return {
    manifest: SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data.manifest,
    provenance: SHIN_OKUBO_SHINJUKU_PROVENANCE,
  };
}
