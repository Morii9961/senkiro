/**
 * Lightweight read-only coverage table for 3D rail corridors.
 *
 * Kept strictly free of `three`, `@senkiro/rail-3d-scene`, `@senkiro/rail-3d-assets`,
 * `@senkiro/rail-3d-core`, and `@senkiro/data-tokyo-3d` so the 2D Atlas entry chunk stays
 * well under the 200 KiB gzip budget.
 */
import type { AppRegion, CorridorCoverageEntry, SkId } from '@senkiro/contracts';

export const SHIN_OKUBO_SHINJUKU_CORRIDOR_ID = 'shin-okubo-to-shinjuku-yamanote-inner';
export const SHIN_OKUBO_SHINJUKU_SCENE_VERSION = '1.0.0';
export const SHIN_OKUBO_STATION_ID: SkId<'station'> = 'sk:station:kanto:jr-east-shin-okubo';
export const SHINJUKU_STATION_ID: SkId<'station'> = 'sk:station:kanto:jr-east-shinjuku';
export const SHINJUKU_COMPLEX_ID: SkId<'complex'> = 'sk:complex:kanto:shinjuku';
export const SHINJUKU_1F_LEVEL_ID: SkId<'level'> = 'sk:level:shinjuku:jr-east-shinjuku-1f';
export const SHINJUKU_PLATFORM_13_14_ID: SkId<'place'> = 'sk:place:shinjuku:jr-east-shinjuku-13-14';
export const SHINJUKU_B1F_NORTH_CONCOURSE_ID: SkId<'place'> =
  'sk:place:shinjuku:jr-b1f-north-concourse';

/** Official Yamanote Line colour (isolated in HTML/CSS outside WebGL tone mapping). */
export const YAMANOTE_LINE_COLOR = '#9ACD32';

export interface CorridorCoverageSpec extends CorridorCoverageEntry {
  readonly region: AppRegion;
  readonly lineId: SkId<'line'>;
  readonly lineColor: string;
  readonly departureTrack: string;
  readonly arrivalTrack: '14';
  readonly representativeVehicle: string;
  readonly arrivalFidelity: 'schematic';
  readonly doorSyncAllowed: false;
  readonly platformDoorsAtArrival: 'none';
  readonly arrivalHub: 'shinjuku';
  readonly arrivalLevelId: SkId<'level'>;
  readonly arrivalPlaceId: SkId<'place'>;
  readonly northConcoursePlaceId: SkId<'place'>;
}

export const CORRIDOR_COVERAGE: readonly CorridorCoverageSpec[] = Object.freeze([
  Object.freeze({
    corridorId: SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
    sceneVersion: SHIN_OKUBO_SHINJUKU_SCENE_VERSION,
    region: 'kanto',
    lineId: 'sk:line:kanto:jr-east-yamanote',
    lineColor: YAMANOTE_LINE_COLOR,
    fromStationId: SHIN_OKUBO_STATION_ID,
    toStationId: SHINJUKU_STATION_ID,
    physicalTrackId: 'shin-okubo-shinjuku-inner-loop-14',
    departureTrack: '2',
    arrivalTrack: '14',
    representativeVehicle: 'E235-000',
    arrivalFidelity: 'schematic',
    doorSyncAllowed: false,
    platformDoorsAtArrival: 'none',
    arrivalHub: 'shinjuku',
    arrivalLevelId: SHINJUKU_1F_LEVEL_ID,
    arrivalPlaceId: SHINJUKU_PLATFORM_13_14_ID,
    northConcoursePlaceId: SHINJUKU_B1F_NORTH_CONCOURSE_ID,
    cameraPresets: ['forward', 'side_window', 'platform_side'] as const,
    provenance: {
      sourceIds: [
        'sk:source:plateau:13104-bldg-lod2-2025',
        'sk:source:plateau:13113-bldg-lod2-2025',
        'sk:source:plateau:13114-bldg-tran-2025',
        'sk:source:jp:gsi-dem5a-png',
        'sk:source:jp:gsi-dem10b-png',
        'sk:source:jp:mlit-ksj-n02-24',
        'sk:source:senkiro:procedural-pbr-3d',
      ],
      dataNature: 'derived' as const,
      lastVerifiedAt: '2026-12-13',
      note: 'PLATEAU 2025 + GSI DEM5A/10B + MLIT N02-24; schematic arrival only (D3D-1).',
    },
  }),
]);

export interface VerifiedShinjukuStreetExit {
  readonly placeId: SkId<'place'>;
  readonly streetLevelPlaceId: SkId<'place'>;
  readonly stepFree: boolean | null;
  readonly eligibleForStepFreeMode: boolean;
  readonly label: { readonly 'zh-CN': string; readonly ja: string; readonly en: string };
}

/**
 * Verified street exit anchors from W0-S2 (`shinjuku-anchor-control-points.json`).
 * Underground mall exclusion zones (`west-exit-underground-plaza`, `subnade-underground-mall`)
 * are explicitly excluded and never receive a street-return action.
 */
export const VERIFIED_SHINJUKU_STREET_EXITS: readonly VerifiedShinjukuStreetExit[] = Object.freeze([
  {
    placeId: 'sk:place:shinjuku:jr-east-exit',
    streetLevelPlaceId: 'sk:place:shinjuku:jr-1f-east-exit-street-level',
    stepFree: null,
    eligibleForStepFreeMode: false,
    label: { 'zh-CN': 'JR 东口', ja: 'JR 東口', en: 'JR East Exit' },
  },
  {
    placeId: 'sk:place:shinjuku:jr-southeast-street',
    streetLevelPlaceId: 'sk:place:shinjuku:jr-1f-southeast-street-level',
    stepFree: true,
    eligibleForStepFreeMode: true,
    label: { 'zh-CN': 'JR 东南口', ja: 'JR 東南口', en: 'JR Southeast Exit' },
  },
]);

export const EXCLUDED_SHINJUKU_UNDERGROUND_MALLS: ReadonlySet<string> = new Set([
  'sk:place:shinjuku:west-exit-underground-plaza',
  'sk:place:shinjuku:subnade-underground-mall',
]);

/** Look up the 3D corridor entry for a station in the active region, or `null` if uncovered. */
export function getCorridorForStation(
  stationId: SkId<'station'>,
  region: AppRegion,
): CorridorCoverageSpec | null {
  return (
    CORRIDOR_COVERAGE.find(
      (entry) => entry.region === region && entry.fromStationId === stationId,
    ) ?? null
  );
}

/** Look up a corridor by its URL `corridor` parameter. */
export function getCorridorById(corridorId: string | undefined): CorridorCoverageSpec | null {
  if (corridorId === undefined) {
    return null;
  }
  return CORRIDOR_COVERAGE.find((entry) => entry.corridorId === corridorId) ?? null;
}

/** Look up a verified Shinjuku street exit anchor by selection ID. */
export function getVerifiedShinjukuExit(
  selection: string | null | undefined,
): VerifiedShinjukuStreetExit | null {
  if (!selection || EXCLUDED_SHINJUKU_UNDERGROUND_MALLS.has(selection)) {
    return null;
  }
  return (
    VERIFIED_SHINJUKU_STREET_EXITS.find(
      (exit) => exit.placeId === selection || exit.streetLevelPlaceId === selection,
    ) ?? null
  );
}
