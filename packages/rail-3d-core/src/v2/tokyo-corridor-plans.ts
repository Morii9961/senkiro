/**
 * V2-W1-S3 · Read-only leg plans for the Tokyo sandbox lines.
 *
 * Every leg references an existing `TrackSegment` id that the V2-W0-S1 audit
 * (`docs/3d-research/v2-hero-anchors-and-corridors.json`) found in the repository. No station,
 * leg or coordinate is invented here: the seven Yamanote stations missing from the repo stay
 * missing, and the three two-vertex straight chords are labelled as such.
 */
import type { SkId } from '@senkiro/contracts';

export type CorridorTopology = 'loop' | 'open';
export type LegGeometryQuality = 'polyline' | 'two_vertex_straight_chord';

export interface CorridorLegPlan {
  readonly segmentId: SkId<'segment'>;
  readonly fromStationId: SkId<'station'>;
  readonly toStationId: SkId<'station'>;
  /** Traversal recorded by the audit; the builder re-derives it and fails on disagreement. */
  readonly expectedTraversal: 'stored_order' | 'reversed_vs_stored_order' | null;
  readonly geometryQuality: LegGeometryQuality;
  /** Line whose segment is borrowed when the leg is not registered under the modelled line. */
  readonly borrowedFromLineId: SkId<'line'> | null;
}

export interface MissingStationRecord {
  readonly code: string;
  readonly nameJa: string;
}

export interface StationCodeMismatch {
  readonly nameJa: string;
  readonly expected: string;
  readonly repoStationCode: string;
}

/** Honest data-nature flags every consumer must surface. */
export interface CorridorHonesty {
  readonly auditSource: 'docs/3d-research/v2-hero-anchors-and-corridors.json';
  readonly coverageClaim: string;
  readonly missingStationsCount: number;
  readonly missingStations: readonly MissingStationRecord[];
  readonly straightChordLegCount: number;
  readonly stationCodeMismatches: readonly StationCodeMismatch[];
  /** No surveyed rail-top height exists for any vertex. */
  readonly railTopElevationM: null;
  readonly elevationKind: 'schematic_derived';
  readonly doorSyncAllowed: false;
  readonly notes: readonly string[];
}

export interface CorridorStopPolicy {
  readonly stationId: SkId<'station'>;
  /** `false` for geometry waypoints that the modelled service passes without stopping. */
  readonly serviceStops: boolean;
}

export interface CorridorPlan {
  readonly corridorId: string;
  readonly lineId: SkId<'line'>;
  readonly displayNameJa: string;
  readonly topology: CorridorTopology;
  readonly legs: readonly CorridorLegPlan[];
  readonly stopPolicy: readonly CorridorStopPolicy[];
  readonly honesty: CorridorHonesty;
}

const AUDIT = 'docs/3d-research/v2-hero-anchors-and-corridors.json' as const;

const st = (slug: string) => `sk:station:kanto:${slug}` as SkId<'station'>;
const seg = (slug: string) => `sk:segment:kanto:${slug}` as SkId<'segment'>;
const line = (slug: string) => `sk:line:kanto:${slug}` as SkId<'line'>;

function yamanoteWestLeg(from: string, to: string): CorridorLegPlan {
  return {
    segmentId: seg(`jr-east-yamanote--jr-east-${from}--jr-east-${to}`),
    fromStationId: st(`jr-east-${from}`),
    toStationId: st(`jr-east-${to}`),
    expectedTraversal: 'stored_order',
    geometryQuality: 'polyline',
    borrowedFromLineId: null,
  };
}

const WEST_ARC = [
  'shinagawa',
  'osaki',
  'gotanda',
  'meguro',
  'ebisu',
  'shibuya',
  'harajuku',
  'yoyogi',
  'shinjuku',
  'shin-okubo',
  'takadanobaba',
  'mejiro',
  'ikebukuro',
  'otsuka',
  'sugamo',
  'komagome',
  'tabata',
] as const;

const YAMANOTE_MISSING: readonly MissingStationRecord[] = Object.freeze([
  { code: 'JY04', nameJa: '御徒町' },
  { code: 'JY06', nameJa: '鶯谷' },
  { code: 'JY08', nameJa: '西日暮里' },
  { code: 'JY26', nameJa: '高輪ゲートウェイ' },
  { code: 'JY27', nameJa: '田町' },
  { code: 'JY28', nameJa: '浜松町' },
  { code: 'JY30', nameJa: '有楽町' },
]);

const YAMANOTE_CODE_MISMATCHES: readonly StationCodeMismatch[] = Object.freeze([
  { nameJa: '東京', expected: 'JY01', repoStationCode: 'JT01' },
  { nameJa: '神田', expected: 'JY02', repoStationCode: 'JK27' },
  { nameJa: '秋葉原', expected: 'JY03', repoStationCode: 'JK28' },
  { nameJa: '上野', expected: 'JY05', repoStationCode: 'JK30' },
  { nameJa: '日暮里', expected: 'JY07', repoStationCode: 'JK32' },
  { nameJa: '新橋', expected: 'JY29', repoStationCode: 'JT02' },
]);

function borrowedLeg(
  segmentSlug: string,
  from: string,
  to: string,
  traversal: CorridorLegPlan['expectedTraversal'],
  quality: LegGeometryQuality,
  borrowed: string | null,
): CorridorLegPlan {
  return {
    segmentId: seg(segmentSlug),
    fromStationId: st(from),
    toStationId: st(to),
    expectedTraversal: traversal,
    geometryQuality: quality,
    borrowedFromLineId: borrowed === null ? null : line(borrowed),
  };
}

/**
 * Yamanote loop in chain order Shinagawa → Osaki → … → Tabata → … → Tokyo → Shinagawa, i.e. the
 * clockwise 外回り direction (the audit labels the registered arc "外回りのうち西半周").
 */
export const YAMANOTE_LOOP_PLAN: CorridorPlan = Object.freeze({
  corridorId: 'tokyo-v2:yamanote-loop',
  lineId: line('jr-east-yamanote'),
  displayNameJa: '山手線（仓内可运行闭环，缺 7 站）',
  topology: 'loop',
  legs: Object.freeze([
    ...WEST_ARC.slice(0, -1).map((from, i) => yamanoteWestLeg(from, WEST_ARC[i + 1] as string)),
    borrowedLeg(
      'jr-east-tohoku--jr-east-nippori--jr-east-tabata',
      'jr-east-tabata',
      'jr-east-nippori',
      'reversed_vs_stored_order',
      'polyline',
      'jr-east-tohoku',
    ),
    borrowedLeg(
      'jr-east-tohoku--jr-east-ueno--jr-east-nippori',
      'jr-east-nippori',
      'jr-east-ueno',
      'reversed_vs_stored_order',
      'two_vertex_straight_chord',
      'jr-east-tohoku',
    ),
    borrowedLeg(
      'jr-east-tohoku--jr-east-akihabara--jr-east-ueno',
      'jr-east-ueno',
      'jr-east-akihabara',
      'reversed_vs_stored_order',
      'two_vertex_straight_chord',
      'jr-east-tohoku',
    ),
    borrowedLeg(
      'jr-east-tohoku--jr-east-kanda--jr-east-akihabara',
      'jr-east-akihabara',
      'jr-east-kanda',
      'reversed_vs_stored_order',
      'polyline',
      'jr-east-tohoku',
    ),
    borrowedLeg(
      'jr-east-tohoku--jr-east-tokyo--jr-east-kanda',
      'jr-east-kanda',
      'jr-east-tokyo',
      'reversed_vs_stored_order',
      'polyline',
      'jr-east-tohoku',
    ),
    borrowedLeg(
      'jr-east-tokaido--jr-east-tokyo--jr-east-shimbashi',
      'jr-east-tokyo',
      'jr-east-shimbashi',
      'stored_order',
      'two_vertex_straight_chord',
      'jr-east-tokaido',
    ),
    borrowedLeg(
      'jr-east-tokaido--jr-east-shimbashi--jr-east-shinagawa',
      'jr-east-shimbashi',
      'jr-east-shinagawa',
      'stored_order',
      'polyline',
      'jr-east-tokaido',
    ),
  ]),
  stopPolicy: Object.freeze(
    [
      ...WEST_ARC.map((slug) => `jr-east-${slug}`),
      'jr-east-nippori',
      'jr-east-ueno',
      'jr-east-akihabara',
      'jr-east-kanda',
      'jr-east-tokyo',
      'jr-east-shimbashi',
    ].map((slug) => ({ stationId: st(slug), serviceStops: true })),
  ),
  honesty: Object.freeze({
    auditSource: AUDIT,
    coverageClaim:
      '23 of 30 JY stations present: 16 registered Yamanote legs (Shinagawa→Tabata) + 7 east-half legs borrowed from Tohoku/Tokaido segments. Not a surveyed 30-station loop.',
    missingStationsCount: 7,
    missingStations: YAMANOTE_MISSING,
    straightChordLegCount: 3,
    stationCodeMismatches: YAMANOTE_CODE_MISMATCHES,
    railTopElevationM: null,
    elevationKind: 'schematic_derived',
    doorSyncAllowed: false,
    notes: Object.freeze([
      'East half uses jr-east-tohoku / jr-east-tokaido segment geometry as the Yamanote alignment proxy.',
      'Nippori→Ueno, Ueno→Akihabara and Tokyo→Shimbashi are two-vertex straight chords (audit F2).',
      'Missing stations are not interpolated; trains run through their positions without stopping.',
    ]),
  }),
});

/** Chuo Rapid core section Shinjuku → Tokyo (上り), shuttle-operated in the sandbox. */
export const CHUO_RAPID_CORE_PLAN: CorridorPlan = Object.freeze({
  corridorId: 'tokyo-v2:chuo-rapid-shinjuku-tokyo',
  lineId: line('jr-east-chuo'),
  displayNameJa: '中央線快速（新宿↔東京 核心段）',
  topology: 'open',
  legs: Object.freeze([
    borrowedLeg(
      'jr-east-yamanote--jr-east-yoyogi--jr-east-shinjuku',
      'jr-east-shinjuku',
      'jr-east-yoyogi',
      'reversed_vs_stored_order',
      'polyline',
      'jr-east-yamanote',
    ),
    borrowedLeg(
      'jr-east-chuo--jr-east-yotsuya--jr-east-yoyogi',
      'jr-east-yoyogi',
      'jr-east-yotsuya',
      'reversed_vs_stored_order',
      'polyline',
      null,
    ),
    borrowedLeg(
      'jr-east-chuo--jr-east-ochanomizu--jr-east-yotsuya',
      'jr-east-yotsuya',
      'jr-east-ochanomizu',
      'reversed_vs_stored_order',
      'polyline',
      null,
    ),
    borrowedLeg(
      'jr-east-chuo--jr-east-kanda--jr-east-ochanomizu',
      'jr-east-ochanomizu',
      'jr-east-kanda',
      'reversed_vs_stored_order',
      'polyline',
      null,
    ),
    borrowedLeg(
      'jr-east-tohoku--jr-east-tokyo--jr-east-kanda',
      'jr-east-kanda',
      'jr-east-tokyo',
      'reversed_vs_stored_order',
      'polyline',
      'jr-east-tohoku',
    ),
  ]),
  stopPolicy: Object.freeze([
    { stationId: st('jr-east-shinjuku'), serviceStops: true },
    { stationId: st('jr-east-yoyogi'), serviceStops: false },
    { stationId: st('jr-east-yotsuya'), serviceStops: true },
    { stationId: st('jr-east-ochanomizu'), serviceStops: true },
    { stationId: st('jr-east-kanda'), serviceStops: true },
    { stationId: st('jr-east-tokyo'), serviceStops: true },
  ]),
  honesty: Object.freeze({
    auditSource: AUDIT,
    coverageClaim:
      'Repo has no direct Shinjuku→Yotsuya leg; Shinjuku→Yoyogi (shared with Yamanote) + Yoyogi→Yotsuya are spliced. Yoyogi is a geometry waypoint only.',
    missingStationsCount: 0,
    missingStations: Object.freeze([]),
    straightChordLegCount: 0,
    stationCodeMismatches: Object.freeze([]),
    railTopElevationM: null,
    elevationKind: 'schematic_derived',
    doorSyncAllowed: false,
    notes: Object.freeze([
      'Kanda→Tokyo reuses the jr-east-tohoku segment (audit: shared by Tohoku and Chuo).',
    ]),
  }),
});

/**
 * Distant N700S illustration on the repo's Tokaido Shinkansen Tokyo↔Shinagawa segment. This is a
 * scenery proxy only; it is not checked by the V2-W0-S1 fold audit.
 */
export const TOKAIDO_SHINKANSEN_VISTA_PLAN: CorridorPlan = Object.freeze({
  corridorId: 'tokyo-v2:tokaido-shinkansen-vista',
  lineId: 'sk:line:kanto:jr-central-tokaido-shinkansen' as SkId<'line'>,
  displayNameJa: '東海道新幹線（远景示意 東京↔品川）',
  topology: 'open',
  legs: Object.freeze<CorridorLegPlan[]>([
    {
      segmentId:
        'sk:segment:kanto:jr-central-tokaido-shinkansen--jr-central-tokyo--jr-central-shinagawa' as SkId<'segment'>,
      fromStationId: 'sk:station:kanto:jr-central-tokyo' as SkId<'station'>,
      toStationId: 'sk:station:kanto:jr-central-shinagawa' as SkId<'station'>,
      expectedTraversal: null,
      geometryQuality: 'polyline',
      borrowedFromLineId: null,
    },
  ]),
  stopPolicy: Object.freeze([
    { stationId: 'sk:station:kanto:jr-central-tokyo' as SkId<'station'>, serviceStops: true },
    { stationId: 'sk:station:kanto:jr-central-shinagawa' as SkId<'station'>, serviceStops: true },
  ]),
  honesty: Object.freeze({
    auditSource: AUDIT,
    coverageClaim: 'Distant scenery illustration only; segment not covered by the fold audit.',
    missingStationsCount: 0,
    missingStations: Object.freeze([]),
    straightChordLegCount: 0,
    stationCodeMismatches: Object.freeze([]),
    railTopElevationM: null,
    elevationKind: 'schematic_derived',
    doorSyncAllowed: false,
    notes: Object.freeze(['N700S run is a vista illustration, not a timetable.']),
  }),
});

export const TOKYO_V2_CORRIDOR_PLANS: readonly CorridorPlan[] = Object.freeze([
  YAMANOTE_LOOP_PLAN,
  CHUO_RAPID_CORE_PLAN,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
]);

export const TOKYO_HUB_IDS = [
  'shinjuku',
  'shibuya',
  'tokyo',
  'akihabara',
  'ueno',
  'ikebukuro',
  'harajuku',
  'shinagawa',
] as const;
export type TokyoHubId = (typeof TOKYO_HUB_IDS)[number];

export interface HubFlyToAnchor {
  readonly hub: TokyoHubId;
  readonly stationId: SkId<'station'>;
  readonly nameJa: string;
  readonly lon: number;
  readonly lat: number;
  /** EPSG:6677 east/north from the audit (station marker, not platform centre). */
  readonly epsg6677: { readonly eastM: number; readonly northM: number };
  readonly railTopElevationM: null;
}

const hub = (
  id: TokyoHubId,
  nameJa: string,
  lon: number,
  lat: number,
  eastM: number,
  northM: number,
): HubFlyToAnchor =>
  Object.freeze({
    hub: id,
    stationId: st(`jr-east-${id}`),
    nameJa,
    lon,
    lat,
    epsg6677: Object.freeze({ eastM, northM }),
    railTopElevationM: null,
  });

/** Copied verbatim from `hubFlyToAnchors.hubs` (tests assert equality with the JSON). */
export const TOKYO_HUB_FLY_TO_ANCHORS: Readonly<Record<TokyoHubId, HubFlyToAnchor>> = Object.freeze(
  {
    shinjuku: hub('shinjuku', '新宿', 139.70061, 35.68976, -12012.322, -34411.47),
    shibuya: hub('shibuya', '渋谷', 139.70174, 35.65785, -11914.791, -37951.766),
    tokyo: hub('tokyo', '東京', 139.76664, 35.68085, -6036.849, -35406.032),
    akihabara: hub('akihabara', '秋葉原', 139.77292, 35.69772, -5467.254, -33534.805),
    ueno: hub('ueno', '上野', 139.77655, 35.71349, -5137.736, -31785.438),
    ikebukuro: hub('ikebukuro', '池袋', 139.7105, 35.72903, -11111.761, -30055.919),
    harajuku: hub('harajuku', '原宿', 139.70275, 35.67156, -11821.322, -36430.876),
    shinagawa: hub('shinagawa', '品川', 139.73844, 35.62927, -8594.94, -41126.299),
  },
);
