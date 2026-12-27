/**
 * Lightweight read-only coverage table for 3D rail corridors.
 *
 * Kept strictly free of `three`, `@senkiro/rail-3d-scene`, `@senkiro/rail-3d-assets`,
 * `@senkiro/rail-3d-core`, and `@senkiro/data-tokyo-3d` so the 2D Atlas entry chunk stays
 * well under the 200 KiB gzip budget.
 */
import {
  type AppHub,
  type AppRegion,
  type CorridorCoverageEntry,
  HUB_REGION,
  type Locale,
  type RailSceneCamera,
  type SkId,
} from '@senkiro/contracts';
import type { SearchPatch } from '../../app/search.ts';
import {
  SHIN_OKUBO_STATION_ID,
  SHINJUKU_PLATFORM_13_14_ID,
  TOKYO_CORE_SANDBOX_CORRIDOR_ID,
} from './coverage-ids.ts';
import { getWorldCorridor, WORLD_LINK_REGION } from './world-corridors.ts';

export { SHIN_OKUBO_STATION_ID, SHINJUKU_PLATFORM_13_14_ID, TOKYO_CORE_SANDBOX_CORRIDOR_ID };

export const SHIN_OKUBO_SHINJUKU_CORRIDOR_ID = 'shin-okubo-to-shinjuku-yamanote-inner';
export const SHIN_OKUBO_SHINJUKU_SCENE_VERSION = '1.0.0';
export const TOKYO_CORE_SANDBOX_SCENE_VERSION =
  getWorldCorridor(TOKYO_CORE_SANDBOX_CORRIDOR_ID)?.sceneVersion ?? '';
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

export interface HubWorldBridgePlace {
  readonly placeId: SkId<'place'>;
  /** The same platform in the 3D world: a station anchor of the corridor. */
  readonly anchorId: string;
  readonly label: Readonly<Record<Locale, string>>;
  /** Camera preset passed when jumping from this place into the 3D world (omit for default). */
  readonly camera?: RailSceneCamera;
  /** Whether selecting this place preserves the URL `trackNumber`. */
  readonly keepsTrackNumber?: boolean;
}

export interface HubWorldBridgeEntry {
  readonly hub: AppHub;
  /** `null` for a city on neither regional map: the map stays where it is. */
  readonly region: AppRegion | null;
  readonly corridor: string;
  readonly sceneVersion: string;
  /** Fallback place ID for the fullscreen header button when no eligible place is selected. */
  readonly defaultPlatformPlaceId: SkId<'place'>;
  readonly platforms: readonly HubWorldBridgePlace[];
  readonly exits: readonly VerifiedShinjukuStreetExit[];
  readonly excludedPlaceIds: ReadonlySet<string>;
}

export type HubWorldBridgeTarget =
  | {
      readonly bridge: HubWorldBridgeEntry;
      readonly kind: 'platform';
      readonly place: HubWorldBridgePlace;
    }
  | {
      readonly bridge: HubWorldBridgeEntry;
      readonly kind: 'exit';
      readonly exit: VerifiedShinjukuStreetExit;
    };

/** A hub whose platforms, but no street exits, are matched with the 3D world. */
function platformBridge(
  hub: AppHub,
  corridor: string,
  places: readonly (readonly [
    place: string,
    anchorId: string,
    zh: string,
    ja: string,
    en: string,
  ])[],
): HubWorldBridgeEntry {
  const platforms = places.map(([place, anchorId, zh, ja, en]) => ({
    placeId: `sk:place:${hub}:${place}` as SkId<'place'>,
    anchorId,
    label: { 'zh-CN': zh, ja, en },
    camera: 'platform_side' as const,
  }));
  const [first] = platforms;
  const world = getWorldCorridor(corridor);
  if (!first || !world) {
    throw new Error(`The bridge of ${hub} names no platform or an unknown corridor.`);
  }
  return Object.freeze({
    hub,
    region: HUB_REGION[hub],
    corridor,
    sceneVersion: world.sceneVersion,
    defaultPlatformPlaceId: first.placeId,
    platforms,
    exits: [],
    excludedPlaceIds: new Set<string>(),
  });
}

/**
 * Single data-driven registry of hub ↔ 3D real-world platform/exit bridges.
 * Adding a new hub requires only an entry here and its key in
 * `HUB_WORLD_BRIDGE_TRACK_PLACES` (`coverage-ids.ts`). Unlisted hubs stay completely silent.
 */
export const HUB_WORLD_BRIDGES: Readonly<Partial<Record<AppHub, HubWorldBridgeEntry>>> =
  Object.freeze({
    shinjuku: Object.freeze({
      hub: 'shinjuku',
      region: 'kanto',
      corridor: TOKYO_CORE_SANDBOX_CORRIDOR_ID,
      sceneVersion: TOKYO_CORE_SANDBOX_SCENE_VERSION,
      defaultPlatformPlaceId: SHINJUKU_PLATFORM_13_14_ID,
      platforms: Object.freeze([
        Object.freeze({
          placeId: SHINJUKU_PLATFORM_13_14_ID,
          anchorId: 'shinjuku',
          label: Object.freeze({
            'zh-CN': 'JR 13·14 号站台',
            ja: 'JR 13・14 番線ホーム',
            en: 'JR Tracks 13·14 platform',
          }),
          camera: 'platform_side' as const,
          keepsTrackNumber: true,
        }),
      ]),
      exits: VERIFIED_SHINJUKU_STREET_EXITS,
      excludedPlaceIds: EXCLUDED_SHINJUKU_UNDERGROUND_MALLS,
    }),
    shibuya: platformBridge('shibuya', TOKYO_CORE_SANDBOX_CORRIDOR_ID, [
      ['jr-east-platform-1-2', 'shibuya', 'JR 1·2 号站台', 'JR 1・2番線', 'JR Platforms 1·2'],
    ]),
    yokohama: platformBridge('yokohama', 'yokohama-minatomirai', [
      [
        'tokyu-minatomirai-platform-1-2',
        'yokohama-minatomirai-line',
        '东急东横线・港未来线 1·2 号站台',
        '東急東横線・みなとみらい線 1・2番線',
        'Tokyu Toyoko Line / Minatomirai Line Platforms 1·2',
      ],
    ]),
    umeda: platformBridge('umeda', 'osaka-umeda-loop', [
      ['jr-1-2', 'osaka', 'JR 1·2 号站台', 'JR 1・2番のりば', 'JR Platforms 1·2'],
    ]),
    namba: platformBridge('namba', 'osaka-namba', [
      [
        'sennichimae-platform-1-2',
        'namba',
        '千日前线 1·2 号站台',
        '千日前線 1・2番のりば',
        'Sennichimae Line Platforms 1·2',
      ],
    ]),
    kyoto: platformBridge('kyoto', 'kyoto-station-shijo', [
      [
        'subway-platform',
        'kyoto-subway',
        '乌丸线 1·2 号站台',
        '烏丸線 1・2番のりば',
        'Karasuma Line Platforms 1·2',
      ],
    ]),
    nagoya: platformBridge('nagoya', 'nagoya-meieki-sakae', [
      [
        'subway-higashiyama-platform-1-2',
        'nagoya-subway',
        '地铁东山线 1·2 号站台',
        '地下鉄東山線 1・2番のりば',
        'Higashiyama Line Platforms 1·2',
      ],
    ]),
    sapporo: platformBridge('sapporo', 'sapporo-chuo', [
      [
        'subway-sapporo-namboku-platform-1-2',
        'sapporo-subway',
        '札幌 南北线 1·2 号站台',
        'さっぽろ 南北線 1・2番のりば',
        'Sapporo, Namboku Line Platforms 1·2',
      ],
      [
        'subway-odori-namboku-platform-1',
        'odori',
        '大通 南北线 1 号站台',
        '大通 南北線 1番のりば',
        'Odori, Namboku Line Platform 1',
      ],
      [
        'subway-odori-namboku-platform-2',
        'odori',
        '大通 南北线 2 号站台',
        '大通 南北線 2番のりば',
        'Odori, Namboku Line Platform 2',
      ],
    ]),
  });

/** The in-station platform that belongs to a station of a 3D corridor, or `null` without one. */
export function findStationPlatform(
  corridor: string,
  anchorId: string | null | undefined,
): { readonly bridge: HubWorldBridgeEntry; readonly place: HubWorldBridgePlace } | null {
  for (const bridge of Object.values(HUB_WORLD_BRIDGES)) {
    const place =
      bridge.corridor === corridor && bridge.platforms.find((p) => p.anchorId === anchorId);
    if (place) {
      return { bridge, place };
    }
  }
  return null;
}

/** Look up the 3D real-world bridge entry for a hub, or `null` if none is published. */
export function getHubWorldBridge(hub: AppHub | undefined): HubWorldBridgeEntry | null {
  if (hub === undefined) {
    return null;
  }
  return HUB_WORLD_BRIDGES[hub] ?? null;
}

/** Resolve a selected place inside a hub to its registered 3D world bridge target, or `null`. */
export function resolveHubWorldBridgeTarget(
  hub: AppHub | undefined,
  selection: string | null | undefined,
): HubWorldBridgeTarget | null {
  const bridge = getHubWorldBridge(hub);
  if (bridge === null || !selection || bridge.excludedPlaceIds.has(selection)) {
    return null;
  }
  const place = bridge.platforms.find((entry) => entry.placeId === selection);
  if (place !== undefined) {
    return { bridge, kind: 'platform', place };
  }
  const exit = bridge.exits.find(
    (entry) => entry.placeId === selection || entry.streetLevelPlaceId === selection,
  );
  if (exit !== undefined) {
    return { bridge, kind: 'exit', exit };
  }
  return null;
}

/** Whether a place inside `hub` can directly jump into the 3D world under the current step-free mode. */
export function isHubPlaceEligibleForWorld(
  hub: AppHub | undefined,
  placeId: string | null | undefined,
  stepFree: boolean,
): boolean {
  const target = resolveHubWorldBridgeTarget(hub, placeId);
  if (target === null) {
    return false;
  }
  if (target.kind === 'platform') {
    return true;
  }
  return !(stepFree && !target.exit.eligibleForStepFreeMode);
}

/** Build the URL search patch that enters the 3D real-world view for a resolved bridge target. */
export function buildHubWorldSearchPatch(target: HubWorldBridgeTarget): SearchPatch {
  return {
    region: WORLD_LINK_REGION,
    module: 'atlas',
    corridor: target.bridge.corridor,
    sceneVersion: target.bridge.sceneVersion,
    camera: target.kind === 'platform' ? target.place.camera : undefined,
    hub: undefined,
    level: undefined,
    selection: undefined,
    hubFrom: undefined,
    hubTo: undefined,
    trackNumber: undefined,
  };
}

/** Look up a verified Shinjuku street exit anchor by selection ID. */
export function getVerifiedShinjukuExit(
  selection: string | null | undefined,
): VerifiedShinjukuStreetExit | null {
  const target = resolveHubWorldBridgeTarget('shinjuku', selection);
  return target?.kind === 'exit' ? target.exit : null;
}
