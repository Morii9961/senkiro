/**
 * Lazy runtime helpers for the SENKIRO 3D v2 Tokyo Core Sandbox & Diorama viewport.
 * Imported ONLY from the lazy `rail-3d` slot chunk — never statically imported by the entry shell.
 */
import type { SkId } from '@senkiro/contracts';
import { ELIGIBLE_RIDE_SQL } from '@senkiro/local-db';
import { DEFAULT_V2_PBR_HDRI_MANIFEST } from '@senkiro/rail-3d-assets/materials-v2';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  type CorridorHonesty,
  type StationLiveBoardSnapshot,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  type TokyoHubId,
  type TokyoV2SandboxCorridors,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import {
  getPlateauAttributionText,
  TOKYO_CORE_PLATEAU_LAYERS,
  TOKYO_CORE_WARD_CODES,
  TOKYO_CORE_WARDS,
} from '@senkiro/rail-3d-scene/plateau';
import { GSI_DEM_ATTRIBUTION_TEXT } from '@senkiro/rail-3d-scene/terrain';
import type { DioramaShotId, FootprintRideInput } from '@senkiro/rail-3d-scene/v2-camera-sim';
import type {
  HeroDioramaAssetState,
  TokyoV2DioramaId,
  TokyoV2NetworkStatus,
  TokyoV2SceneMode,
} from '@senkiro/rail-3d-scene/v2-engine';
import { acquireLocalDb, releaseLocalDb } from '../../../slots/adapters/local-db-probe.tsx';

let cachedCorridorsPromise: Promise<TokyoV2SandboxCorridors> | null = null;

/**
 * Lazily loads `atlas-kanto` and builds the cleaned double-precision Tokyo V2 corridors.
 * Keeps `atlas-kanto` in its own async chunk so `bundle.spec.ts` stays 8/8 green.
 */
export function loadTokyoV2CorridorsAsync(): Promise<TokyoV2SandboxCorridors> {
  cachedCorridorsPromise ??= import('../../../slots/adapters/atlas-kanto.ts')
    .then(({ kantoPreviewAtlasBundle }) => {
      const { segments, stations } = kantoPreviewAtlasBundle.trackGraph;
      const yamanote = buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, stations);
      const chuoRapid = buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, stations);
      const shinkansenVista = buildCleanedCorridor(
        TOKAIDO_SHINKANSEN_VISTA_PLAN,
        segments,
        stations,
      );
      return { yamanote, chuoRapid, shinkansenVista };
    })
    .catch((error: unknown) => {
      cachedCorridorsPromise = null;
      throw error;
    });
  return cachedCorridorsPromise;
}

export interface TokyoFootprintReadResult {
  readonly rides: readonly FootprintRideInput[];
  readonly source: 'local_sqlite' | 'unavailable';
  readonly persistenceMode: string | null;
}

/**
 * Read-only query of the user's locally recorded Tokyo (`sk:segment:kanto:*`) rides in SQLite.
 * Never writes or fabricates rides; returns an empty list cleanly if SQLite is unavailable.
 */
export async function readLocalTokyoRiddenSegments(): Promise<TokyoFootprintReadResult> {
  let acquired = false;
  try {
    const { driver } = await acquireLocalDb();
    acquired = true;
    const rows = await driver.execute(
      `SELECT rs.ride_id, rs.segment_id
         FROM ride_segments AS rs
         JOIN ride_records AS rr ON rr.id = rs.ride_id
        WHERE ${ELIGIBLE_RIDE_SQL}
          AND rs.segment_id LIKE 'sk:segment:kanto:%'`,
    );
    const rides: FootprintRideInput[] = [];
    for (const row of rows) {
      const rideId = row[0];
      const segmentId = row[1];
      if (typeof rideId === 'string' && typeof segmentId === 'string') {
        rides.push({
          rideId: rideId as SkId<'ride'>,
          segmentId: segmentId as SkId<'segment'>,
        });
      }
    }
    return {
      rides,
      source: 'local_sqlite',
      persistenceMode: driver.persistenceMode ?? null,
    };
  } catch {
    return { rides: [], source: 'unavailable', persistenceMode: null };
  } finally {
    if (acquired) {
      releaseLocalDb();
    }
  }
}

export interface V2AttributionSummary {
  readonly plateauWardCount: number;
  readonly plateauLayerCount: number;
  readonly plateauWardNamesJa: readonly string[];
  readonly plateauAttributionText: string;
  readonly gsiDemAttributionText: string;
  readonly polyHavenMaterialCount: number;
  readonly polyHavenHdriCount: number;
  readonly polyHavenLicense: string;
  readonly yamanoteHonesty: CorridorHonesty;
}

export function getV2AttributionSummary(): V2AttributionSummary {
  return {
    plateauWardCount: TOKYO_CORE_WARD_CODES.length,
    plateauLayerCount: TOKYO_CORE_PLATEAU_LAYERS.length,
    plateauWardNamesJa: TOKYO_CORE_WARDS.map((w) => w.nameJa),
    plateauAttributionText: getPlateauAttributionText(TOKYO_CORE_WARD_CODES),
    gsiDemAttributionText: GSI_DEM_ATTRIBUTION_TEXT,
    polyHavenMaterialCount: DEFAULT_V2_PBR_HDRI_MANIFEST.materials.length,
    polyHavenHdriCount: DEFAULT_V2_PBR_HDRI_MANIFEST.hdris.length,
    polyHavenLicense: 'CC0-1.0 (Poly Haven PBR & 4-period HDRI)',
    yamanoteHonesty: YAMANOTE_LOOP_PLAN.honesty,
  };
}

export const RAIL_3D_V2_QA_GLOBAL = '__SENKIRO_RAIL_3D_V2_QA__';

export interface Rail3dV2QaState {
  readonly mode: TokyoV2SceneMode;
  readonly activeDiorama: TokyoV2DioramaId;
  readonly heroAssetState: HeroDioramaAssetState;
  readonly activeHub: TokyoHubId | null;
  readonly solarMinutesJst: number;
  readonly solarAltitudeDeg: number;
  readonly followingTrainId: string | null;
  readonly trainCount: number;
  readonly footprintEnabled: boolean;
  readonly footprintLitCount: number;
  readonly footprintNightGlowGain: number;
  readonly networkStatus: TokyoV2NetworkStatus;
  readonly activePlatformBoard: StationLiveBoardSnapshot | null;
  /** PLATEAU 2025 tiles currently mounted (lets QA/capture wait for streaming to settle). */
  readonly plateauLoadedTileCount: number;
  readonly plateauEstimatedBuildingCount: number;
}

export interface Rail3dV2QaHook {
  getState(): Rail3dV2QaState;
  setMode(mode: TokyoV2SceneMode, dioramaId?: TokyoV2DioramaId): void;
  flyToHub(hub: TokyoHubId): void;
  setDioramaShot(shot: DioramaShotId): void;
  setSolarMinutesJst(minutes: number): void;
  followTrainById(trainId: string): boolean;
  releaseTrainFollow(): void;
  setFootprintEnabled(enabled: boolean): void;
  previewFootprintSegments(segmentIds: readonly SkId<'segment'>[]): number;
}
