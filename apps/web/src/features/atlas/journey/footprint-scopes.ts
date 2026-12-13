/**
 * Full-screen footprint (P3.5-W4-S5): the area tree all Japan → eight regions → 47
 * prefectures, the camera frame each area jumps to, and the layered completion over it.
 *
 * Frames come from `@senkiro/data-japan` (measured from the KSJ N03-2026 outlines); they
 * are camera views and decide no count. A segment belongs to a prefecture only through its
 * stations' municipality codes; completion counts only the Kansai and Kanto catalogues (D4).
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
import {
  JAPAN_FRAME,
  JAPAN_PREFECTURES,
  JAPAN_REGIONS,
  type JapanBounds,
  type JapanRegionId,
  regionFrame,
} from '@senkiro/data-japan';

/** The station catalogues the footprint can count. */
export type FootprintRegionId = 'kansai' | 'kanto';
export type FootprintScopeId = 'japan' | JapanRegionId | `pref-${string}`;

/** The eight-region scope each counted catalogue fills. */
export const CATALOG_SCOPE: Readonly<Record<FootprintRegionId, JapanRegionId>> = {
  kansai: 'kinki',
  kanto: 'kanto',
};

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

function toBounds([west, south, east, north]: JapanBounds): FootprintBounds {
  return { west, south, east, north };
}

/** Country first, then each region followed by its prefectures in JIS code order. */
export const FOOTPRINT_SCOPES: readonly FootprintScope[] = [
  {
    id: 'japan',
    level: 'country',
    names: makeLocalizedNames({ ja: '全国', en: 'All Japan', zh: '全国' }),
    parent: null,
    bounds: toBounds(JAPAN_FRAME),
    prefectureCode: null,
  },
  ...JAPAN_REGIONS.flatMap((region): FootprintScope[] => [
    {
      id: region.id,
      level: 'region',
      names: region.names,
      parent: 'japan',
      bounds: toBounds(regionFrame(region.id)),
      prefectureCode: null,
    },
    ...JAPAN_PREFECTURES.filter((item) => item.region === region.id).map(
      (item): FootprintScope => ({
        id: `pref-${item.code}`,
        level: 'prefecture',
        names: item.names,
        parent: region.id,
        bounds: toBounds(item.frame),
        prefectureCode: item.code,
      }),
    ),
  ]),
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
    const regionScope = CATALOG_SCOPE[catalog.region];
    byScope.set(regionScope, {
      scopeId: regionScope,
      coverage: computeJourneyCoverage(segments, lit),
      unassignedSegments: unassigned,
    });
    for (const child of childScopes(regionScope)) {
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
