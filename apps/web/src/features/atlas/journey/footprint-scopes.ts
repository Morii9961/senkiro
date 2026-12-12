/**
 * Full-screen footprint (P3.5-W4-S5): the area tree Japan → region → prefecture, the
 * camera frame each area jumps to, and the layered completion computed over it.
 *
 * View frames are approximate UI extents rounded to 0.05°, chosen for orientation like
 * `data/regions.ts`. They are not boundaries or any other geographic fact and decide no
 * count: a segment belongs to a prefecture only through its stations' municipality codes.
 */
import {
  computeJourneyCoverage,
  type JourneyCoverage,
  type LocalizedNames,
  makeLocalizedNames,
  type SkId,
  type TrackGraph,
  type TrackSegment,
} from '@senkiro/contracts';

export type FootprintRegionId = 'kansai' | 'kanto';
export type FootprintScopeId = 'japan' | FootprintRegionId | `pref-${string}`;

export interface FootprintBounds {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

export interface FootprintScope {
  readonly id: FootprintScopeId;
  readonly level: 'country' | 'region' | 'prefecture';
  readonly names: LocalizedNames;
  readonly parent: FootprintScopeId | null;
  readonly bounds: FootprintBounds;
  /** Two-digit JIS prefecture code, for prefecture scopes only. */
  readonly prefectureCode: string | null;
}

function scope(
  id: FootprintScopeId,
  level: FootprintScope['level'],
  parent: FootprintScopeId | null,
  names: { ja: string; en: string; zh: string },
  bounds: readonly [number, number, number, number],
  prefectureCode: string | null = null,
): FootprintScope {
  const [west, south, east, north] = bounds;
  return {
    id,
    level,
    parent,
    names: makeLocalizedNames({ ja: names.ja, en: names.en, zh: names.zh }),
    bounds: { west, south, east, north },
    prefectureCode,
  };
}

function prefecture(
  code: string,
  region: FootprintRegionId,
  names: { ja: string; en: string; zh: string },
  bounds: readonly [number, number, number, number],
): FootprintScope {
  return scope(`pref-${code}`, 'prefecture', region, names, bounds, code);
}

/** Country first, then each region followed by its prefectures in JIS code order. */
export const FOOTPRINT_SCOPES: readonly FootprintScope[] = [
  scope(
    'japan',
    'country',
    null,
    { ja: '全国', en: 'All Japan', zh: '全国' },
    [122.9, 24.0, 146.0, 45.6],
  ),
  scope(
    'kansai',
    'region',
    'japan',
    { ja: '関西', en: 'Kansai', zh: '关西' },
    [134.25, 33.4, 137.0, 35.8],
  ),
  prefecture(
    '24',
    'kansai',
    { ja: '三重県', en: 'Mie', zh: '三重县' },
    [135.85, 33.7, 137.0, 35.25],
  ),
  prefecture(
    '25',
    'kansai',
    { ja: '滋賀県', en: 'Shiga', zh: '滋贺县' },
    [135.75, 34.8, 136.45, 35.7],
  ),
  prefecture(
    '26',
    'kansai',
    { ja: '京都府', en: 'Kyoto', zh: '京都府' },
    [134.85, 34.7, 136.05, 35.8],
  ),
  prefecture(
    '27',
    'kansai',
    { ja: '大阪府', en: 'Osaka', zh: '大阪府' },
    [135.1, 34.25, 135.75, 35.05],
  ),
  prefecture(
    '28',
    'kansai',
    { ja: '兵庫県', en: 'Hyogo', zh: '兵库县' },
    [134.25, 34.15, 135.5, 35.7],
  ),
  prefecture(
    '29',
    'kansai',
    { ja: '奈良県', en: 'Nara', zh: '奈良县' },
    [135.55, 33.85, 136.25, 34.8],
  ),
  prefecture(
    '30',
    'kansai',
    { ja: '和歌山県', en: 'Wakayama', zh: '和歌山县' },
    [135.0, 33.4, 136.05, 34.4],
  ),
  scope(
    'kanto',
    'region',
    'japan',
    { ja: '関東', en: 'Kanto', zh: '关东' },
    [138.4, 34.9, 140.9, 37.15],
  ),
  prefecture(
    '08',
    'kanto',
    { ja: '茨城県', en: 'Ibaraki', zh: '茨城县' },
    [139.65, 35.7, 140.9, 36.95],
  ),
  prefecture(
    '09',
    'kanto',
    { ja: '栃木県', en: 'Tochigi', zh: '栃木县' },
    [139.3, 36.2, 140.3, 37.15],
  ),
  prefecture(
    '10',
    'kanto',
    { ja: '群馬県', en: 'Gunma', zh: '群马县' },
    [138.4, 35.95, 139.7, 37.05],
  ),
  prefecture(
    '11',
    'kanto',
    { ja: '埼玉県', en: 'Saitama', zh: '埼玉县' },
    [138.7, 35.75, 139.9, 36.3],
  ),
  prefecture(
    '12',
    'kanto',
    { ja: '千葉県', en: 'Chiba', zh: '千叶县' },
    [139.7, 34.9, 140.9, 36.1],
  ),
  prefecture(
    '13',
    'kanto',
    { ja: '東京都', en: 'Tokyo', zh: '东京都' },
    [138.9, 35.5, 139.95, 35.9],
  ),
  prefecture(
    '14',
    'kanto',
    { ja: '神奈川県', en: 'Kanagawa', zh: '神奈川县' },
    [138.9, 35.1, 139.8, 35.7],
  ),
];

const SCOPE_BY_ID = new Map(FOOTPRINT_SCOPES.map((item) => [item.id, item]));

export function getFootprintScope(id: FootprintScopeId): FootprintScope {
  const found = SCOPE_BY_ID.get(id);
  if (found === undefined) {
    throw new Error(`Unknown footprint scope: ${id}`);
  }
  return found;
}

export function isFootprintScopeId(value: string): value is FootprintScopeId {
  return SCOPE_BY_ID.has(value as FootprintScopeId);
}

export function childScopes(parent: FootprintScopeId): readonly FootprintScope[] {
  return FOOTPRINT_SCOPES.filter((item) => item.parent === parent);
}

/** The camera frame `[[west, south], [east, north]]` for a jump to the area. */
export function footprintJumpBounds(id: FootprintScopeId): [[number, number], [number, number]] {
  const { west, south, east, north } = getFootprintScope(id).bounds;
  return [
    [west, south],
    [east, north],
  ];
}

/** One region's catalog: its track and, where published, each station's prefecture. */
export interface FootprintRegionCatalog {
  readonly region: FootprintRegionId;
  readonly graph: TrackGraph;
  /**
   * Two-digit prefecture code of a station, or `null` when the catalog cannot say.
   * Absent: the region has no station-to-prefecture data, so its prefectures show no figures.
   */
  readonly stationPrefecture?: (stationId: SkId<'station'>) => string | null;
}

export interface FootprintScopeCompletion {
  readonly scopeId: FootprintScopeId;
  /** `null` when the area has no station data in this catalog: show no figures. */
  readonly coverage: JourneyCoverage | null;
  /** Segments in the area whose stations give no prefecture (region level only). */
  readonly unassignedSegments: number;
}

export interface FootprintCompletion {
  readonly byScope: ReadonlyMap<FootprintScopeId, FootprintScopeCompletion>;
  /** Regions whose catalog was supplied; the country total covers only these. */
  readonly regionsWithData: readonly FootprintRegionId[];
}

/** Segments valid on the catalog date (the same rule as the Journey lighting layer). */
export function segmentsOnDate(
  segments: readonly TrackSegment[],
  catalogDate: string,
): TrackSegment[] {
  return segments.filter(
    (segment) =>
      !(
        (segment.validFrom && segment.validFrom > catalogDate) ||
        (segment.validTo && segment.validTo <= catalogDate)
      ),
  );
}

/**
 * Layered completion: country → region → prefecture. Lit segments are matched strictly by
 * segment ID. A segment counts toward each prefecture one of its two stations lies in, so a
 * segment crossing a prefecture line counts on both sides; a region's figure counts it once.
 */
export function computeFootprintCompletion(
  catalogs: readonly FootprintRegionCatalog[],
  litSegmentIds: ReadonlySet<SkId<'segment'>> | Iterable<SkId<'segment'>>,
  catalogDate: string,
): FootprintCompletion {
  const lit = new Set<SkId<'segment'>>(litSegmentIds);
  const byScope = new Map<FootprintScopeId, FootprintScopeCompletion>();
  const countrySegments: TrackSegment[] = [];
  const regionsWithData: FootprintRegionId[] = [];

  for (const catalog of catalogs) {
    const segments = segmentsOnDate(catalog.graph.segments, catalogDate);
    regionsWithData.push(catalog.region);
    countrySegments.push(...segments);
    const perPrefecture = new Map<string, TrackSegment[]>();
    let unassigned = 0;
    if (catalog.stationPrefecture !== undefined) {
      for (const segment of segments) {
        const codes = new Set<string>();
        for (const stationId of [segment.fromStationId, segment.toStationId]) {
          const code = catalog.stationPrefecture(stationId);
          if (code !== null) {
            codes.add(code);
          }
        }
        if (codes.size === 0) {
          unassigned += 1;
        }
        for (const code of codes) {
          const list = perPrefecture.get(code) ?? [];
          list.push(segment);
          perPrefecture.set(code, list);
        }
      }
    }
    byScope.set(catalog.region, {
      scopeId: catalog.region,
      coverage: computeJourneyCoverage(segments, lit),
      unassignedSegments: unassigned,
    });
    for (const child of childScopes(catalog.region)) {
      const list =
        catalog.stationPrefecture === undefined || child.prefectureCode === null
          ? undefined
          : perPrefecture.get(child.prefectureCode);
      byScope.set(child.id, {
        scopeId: child.id,
        coverage: list === undefined ? null : computeJourneyCoverage(list, lit),
        unassignedSegments: 0,
      });
    }
  }

  byScope.set('japan', {
    scopeId: 'japan',
    coverage: catalogs.length === 0 ? null : computeJourneyCoverage(countrySegments, lit),
    unassignedSegments: 0,
  });
  for (const item of FOOTPRINT_SCOPES) {
    if (!byScope.has(item.id)) {
      byScope.set(item.id, { scopeId: item.id, coverage: null, unassignedSegments: 0 });
    }
  }
  return { byScope, regionsWithData };
}

/**
 * The prefecture of a Kansai station from its municipality code; for a station whose
 * municipality is ambiguous, the prefecture its candidates share (else `null`).
 */
export function makeStationPrefectureResolver(
  stationCodes: ReadonlyMap<SkId<'station'>, string | null>,
  unresolved: readonly { stationId: SkId<'station'>; candidateCodes: readonly string[] }[],
): (stationId: SkId<'station'>) => string | null {
  const candidates = new Map(unresolved.map((row) => [row.stationId, row.candidateCodes]));
  return (stationId) => {
    const code = stationCodes.get(stationId);
    if (code !== null && code !== undefined) {
      return code.slice(0, 2);
    }
    const prefectures = new Set((candidates.get(stationId) ?? []).map((item) => item.slice(0, 2)));
    return prefectures.size === 1 ? ([...prefectures][0] ?? null) : null;
  };
}

/** Bounds of a line's segment geometry, or `null` when it has none. */
export function lineGeometryBounds(
  segments: readonly TrackSegment[],
  lineId: SkId<'line'>,
): [[number, number], [number, number]] | null {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const segment of segments) {
    if (!segment.railLineIds.includes(lineId)) {
      continue;
    }
    for (const [lon, lat] of segment.geometry) {
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  }
  return Number.isFinite(west)
    ? [
        [west, south],
        [east, north],
      ]
    : null;
}
