/**
 * Lightweight read-only coverage table for 3D rail corridors.
 *
 * Kept strictly free of `three`, `@senkiro/rail-3d-scene`, `@senkiro/rail-3d-assets`,
 * `@senkiro/rail-3d-core`, and `@senkiro/data-tokyo-3d` so the 2D Atlas entry chunk stays
 * well under the 200 KiB gzip budget.
 */
import type { AppRegion, CorridorCoverageEntry, Locale, SkId } from '@senkiro/contracts';
import {
  SHIN_OKUBO_STATION_ID,
  SHINJUKU_PLATFORM_13_14_ID,
  TOKYO_CORE_SANDBOX_CORRIDOR_ID,
} from './coverage-ids.ts';

export { SHIN_OKUBO_STATION_ID, SHINJUKU_PLATFORM_13_14_ID, TOKYO_CORE_SANDBOX_CORRIDOR_ID };

export const SHIN_OKUBO_SHINJUKU_CORRIDOR_ID = 'shin-okubo-to-shinjuku-yamanote-inner';
export const SHIN_OKUBO_SHINJUKU_SCENE_VERSION = '1.0.0';
export const TOKYO_CORE_SANDBOX_SCENE_VERSION = '2.0.0';
export const SHINJUKU_STATION_ID: SkId<'station'> = 'sk:station:kanto:jr-east-shinjuku';
export const SHINJUKU_COMPLEX_ID: SkId<'complex'> = 'sk:complex:kanto:shinjuku';
export const SHINJUKU_1F_LEVEL_ID: SkId<'level'> = 'sk:level:shinjuku:jr-east-shinjuku-1f';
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

export function isTokyoSandboxCorridor(corridorId: string | undefined): boolean {
  return corridorId === TOKYO_CORE_SANDBOX_CORRIDOR_ID;
}

export type TokyoSandboxHubId =
  | 'shinjuku'
  | 'shibuya'
  | 'tokyo'
  | 'akihabara'
  | 'ueno'
  | 'ikebukuro'
  | 'harajuku'
  | 'shinagawa';

export interface TokyoSandboxHubMeta {
  readonly id: TokyoSandboxHubId;
  readonly code: string;
  readonly label: Readonly<Record<Locale, string>>;
}

export const TOKYO_SANDBOX_HUBS: readonly TokyoSandboxHubMeta[] = Object.freeze([
  { id: 'shinjuku', code: 'JY17', label: { 'zh-CN': '新宿', ja: '新宿', en: 'Shinjuku' } },
  { id: 'shibuya', code: 'JY20', label: { 'zh-CN': '涩谷', ja: '渋谷', en: 'Shibuya' } },
  { id: 'tokyo', code: 'JY01', label: { 'zh-CN': '东京', ja: '東京', en: 'Tokyo' } },
  { id: 'akihabara', code: 'JY03', label: { 'zh-CN': '秋叶原', ja: '秋葉原', en: 'Akihabara' } },
  { id: 'ueno', code: 'JY05', label: { 'zh-CN': '上野', ja: '上野', en: 'Ueno' } },
  { id: 'ikebukuro', code: 'JY13', label: { 'zh-CN': '池袋', ja: '池袋', en: 'Ikebukuro' } },
  { id: 'harajuku', code: 'JY19', label: { 'zh-CN': '原宿', ja: '原宿', en: 'Harajuku' } },
  { id: 'shinagawa', code: 'JY25', label: { 'zh-CN': '品川', ja: '品川', en: 'Shinagawa' } },
]);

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
