/**
 * National KSJ readers for the full-screen footprint map (P3.5-W4-S5 stage 2).
 *
 * - N02 (鉄道データ, e.g. N02-25): every railroad section in Japan as plain line strings,
 *   read from the archive's UTF-8 GeoJSON whatever the edition year in its file name.
 * - N03 (行政区域, e.g. N03-2026, one archive per prefecture): municipality polygons from
 *   the archive's GeoJSON, dissolved into the prefecture's outline by cancelling the edges
 *   two municipalities share (N03 polygons share exact vertices along common borders).
 *
 * Pure TypeScript on top of the existing read-only `zip-reader`; no new dependencies.
 * Coordinates stay in the source's JGD2011 longitude/latitude (treated as WGS 84 for
 * display, as the existing KSJ pipeline does).
 */
import { openZipFile, type ReadOnlyZipArchive } from './zip-reader.ts';

export type LonLatPair = readonly [number, number];

export interface KsjNationalRailSection {
  /** N02_001 鉄道区分コード. */
  readonly railwayType: string;
  /** N02_002 事業者種別コード (1 = 新幹線, 2 = JR在来線, 3 = 公営, 4 = 民営, 5 = 第三セクター). */
  readonly operatorType: string;
  /** N02_003 路線名. */
  readonly lineName: string;
  /** N02_004 運営会社. */
  readonly operatorName: string;
  readonly coordinates: readonly LonLatPair[];
}

export interface KsjNationalRailArchive {
  readonly entryName: string;
  readonly sections: readonly KsjNationalRailSection[];
}

function findEntry(zip: ReadOnlyZipArchive, pattern: RegExp, what: string): string {
  const name = zip.listEntries().find((entry) => pattern.test(entry));
  if (name === undefined) {
    throw new Error(`No ${what} entry in the archive (looked for ${pattern})`);
  }
  return name;
}

interface GeoJsonLike {
  features: {
    properties: Record<string, unknown> | null;
    geometry: { type: string; coordinates: unknown } | null;
  }[];
}

function text(value: unknown): string {
  return typeof value === 'string'
    ? value
    : value === null || value === undefined
      ? ''
      : String(value);
}

/** Reads every railroad section of an N02 archive (any edition: `UTF-8/N02-YY_RailroadSection.geojson`). */
export function readKsjNationalRailSections(zipPath: string): KsjNationalRailArchive {
  const zip = openZipFile(zipPath);
  const entryName = findEntry(
    zip,
    /(^|\/)UTF-8\/N02-\d+_RailroadSection\.geojson$/,
    'N02 RailroadSection',
  );
  const fc = JSON.parse(zip.readText(entryName)) as GeoJsonLike;
  const sections: KsjNationalRailSection[] = [];
  for (const feature of fc.features) {
    const geometry = feature.geometry;
    const props = feature.properties ?? {};
    const lines: LonLatPair[][] =
      geometry?.type === 'LineString'
        ? [geometry.coordinates as LonLatPair[]]
        : geometry?.type === 'MultiLineString'
          ? (geometry.coordinates as LonLatPair[][])
          : [];
    for (const coordinates of lines) {
      if (coordinates.length < 2) {
        continue;
      }
      sections.push({
        railwayType: text(props.N02_001),
        operatorType: text(props.N02_002),
        lineName: text(props.N02_003),
        operatorName: text(props.N02_004),
        coordinates,
      });
    }
  }
  return { entryName, sections };
}

/** One N02 `Station` feature: a platform polyline of one line at one station. */
export interface KsjNationalStationFeature {
  /** N02_001 鉄道区分コード. */
  readonly railwayType: string;
  /** N02_002 事業者種別コード. */
  readonly operatorType: string;
  /** N02_003 路線名. */
  readonly lineName: string;
  /** N02_004 運営会社. */
  readonly operatorName: string;
  /** N02_005 駅名. */
  readonly stationName: string;
  /** N02_005c 駅コード. */
  readonly stationCode: string;
  /** N02_005g グループコード: same name within 300 m; the code of the member nearest the centroid. */
  readonly groupCode: string;
  readonly coordinates: readonly LonLatPair[];
}

export interface KsjNationalStationArchive {
  readonly entryName: string;
  readonly features: readonly KsjNationalStationFeature[];
}

/** Reads every station feature of an N02 archive, in source order; a blank key field is an error. */
export function readKsjNationalStations(zipPath: string): KsjNationalStationArchive {
  const zip = openZipFile(zipPath);
  const entryName = findEntry(zip, /(^|\/)UTF-8\/N02-\d+_Station\.geojson$/, 'N02 Station');
  const fc = JSON.parse(zip.readText(entryName)) as GeoJsonLike;
  const features = fc.features.map((feature, index): KsjNationalStationFeature => {
    const props = feature.properties ?? {};
    if (feature.geometry?.type !== 'LineString') {
      throw new Error(`${entryName} #${index}: expected a LineString platform`);
    }
    const read = (key: string): string => {
      const value = text(props[key]);
      if (value === '') {
        throw new Error(`${entryName} #${index}: ${key} is blank`);
      }
      return value;
    };
    return {
      railwayType: read('N02_001'),
      operatorType: read('N02_002'),
      lineName: read('N02_003'),
      operatorName: read('N02_004'),
      stationName: read('N02_005'),
      stationCode: read('N02_005c'),
      groupCode: read('N02_005g'),
      coordinates: feature.geometry.coordinates as LonLatPair[],
    };
  });
  return { entryName, features };
}

/** One municipality (市区町村; a ward for the designated cities) of an N03 archive. */
export interface KsjMunicipality {
  /** N03_007 全国地方公共団体コード. `PP000` marks land no municipality owns (所属未定地). */
  readonly code: string;
  /** N03_001 都道府県名. */
  readonly prefectureNameJa: string;
  /** N03_002 北海道の振興局名. */
  readonly subprefectureNameJa: string | null;
  /** N03_003 郡名. */
  readonly districtNameJa: string | null;
  /** N03_004 市区町村名. */
  readonly nameJa: string;
  /** N03_005 政令指定都市の行政区名. */
  readonly wardNameJa: string | null;
  /** Polygons at source precision, outer ring first. */
  readonly polygons: readonly (readonly (readonly LonLatPair[])[])[];
}

/** Reads one N03 prefecture archive, joining the features of each municipality; sorted by code. */
export function readKsjMunicipalities(zipPath: string): {
  readonly entryName: string;
  readonly municipalities: readonly KsjMunicipality[];
} {
  const zip = openZipFile(zipPath);
  const entryName = findEntry(zip, /N03-\d+_\d{2}\.geojson$/, 'N03 GeoJSON');
  const fc = JSON.parse(zip.readText(entryName)) as GeoJsonLike;
  const byCode = new Map<string, { labels: string; item: KsjMunicipality; polygons: Ring[][] }>();
  for (const [index, feature] of fc.features.entries()) {
    const props = feature.properties ?? {};
    const optional = (key: string): string | null => text(props[key]) || null;
    const code = text(props.N03_007);
    if (!/^\d{5}$/.test(code)) {
      throw new Error(`${entryName} #${index}: N03_007 is not a five-digit code: "${code}"`);
    }
    const labels = JSON.stringify(props);
    let entry = byCode.get(code);
    if (entry === undefined) {
      const polygons: Ring[][] = [];
      const item: KsjMunicipality = {
        code,
        prefectureNameJa: text(props.N03_001),
        subprefectureNameJa: optional('N03_002'),
        districtNameJa: optional('N03_003'),
        nameJa: text(props.N03_004),
        wardNameJa: optional('N03_005'),
        polygons,
      };
      if (item.prefectureNameJa === '' || item.nameJa === '') {
        throw new Error(`${entryName} #${index}: ${code} has no name`);
      }
      entry = { labels, item, polygons };
      byCode.set(code, entry);
    } else if (entry.labels !== labels) {
      throw new Error(`${entryName}: ${code} has two names: ${entry.labels} and ${labels}`);
    }
    entry.polygons.push(...polygonsOf(feature.geometry));
  }
  const municipalities = [...byCode.values()]
    .map((entry) => entry.item)
    .sort((a, b) => (a.code < b.code ? -1 : 1));
  return { entryName, municipalities };
}

export interface KsjPrefectureOutline {
  readonly entryName: string;
  /** Two-digit JIS prefecture code, from the municipality codes (N03_007). */
  readonly prefectureCode: string;
  /** N03_001 都道府県名. */
  readonly prefectureNameJa: string;
  readonly municipalityCount: number;
  readonly sourceVertexCount: number;
  /** Closed outer rings after dissolving shared municipal borders (first point repeated last). */
  readonly rings: readonly LonLatPair[][];
}

type Ring = readonly LonLatPair[];

function polygonsOf(geometry: { type: string; coordinates: unknown } | null): Ring[][] {
  if (geometry?.type === 'Polygon') {
    return [geometry.coordinates as Ring[]];
  }
  if (geometry?.type === 'MultiPolygon') {
    return geometry.coordinates as Ring[][];
  }
  return [];
}

const pointKey = ([lon, lat]: LonLatPair): string => `${lon},${lat}`;

/**
 * Dissolves polygons that share exact borders into outline rings: an edge used by two
 * polygons (in opposite directions) is interior and dropped; the edges left are walked into
 * closed rings. Holes come back as rings too (an enclave's border is kept).
 */
export function dissolveSharedEdges(polygons: readonly (readonly Ring[])[]): LonLatPair[][] {
  const edges = new Map<string, { from: LonLatPair; to: LonLatPair }>();
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (let i = 0; i + 1 < ring.length; i++) {
        const a = ring[i];
        const b = ring[i + 1];
        if (a === undefined || b === undefined) {
          continue;
        }
        const ka = pointKey(a);
        const kb = pointKey(b);
        if (ka === kb) {
          continue;
        }
        const reverse = `${kb}|${ka}`;
        if (edges.has(reverse)) {
          edges.delete(reverse);
        } else {
          edges.set(`${ka}|${kb}`, { from: a, to: b });
        }
      }
    }
  }
  const outgoing = new Map<string, { from: LonLatPair; to: LonLatPair }[]>();
  for (const edge of edges.values()) {
    const key = pointKey(edge.from);
    const list = outgoing.get(key);
    if (list === undefined) {
      outgoing.set(key, [edge]);
    } else {
      list.push(edge);
    }
  }
  const rings: LonLatPair[][] = [];
  for (const [startKey, list] of outgoing) {
    while (list.length > 0) {
      const first = list.pop();
      if (first === undefined) {
        break;
      }
      const ring: LonLatPair[] = [first.from, first.to];
      let cursor = pointKey(first.to);
      let guard = edges.size + 1;
      while (cursor !== startKey && guard-- > 0) {
        const next = outgoing.get(cursor)?.pop();
        if (next === undefined) {
          break;
        }
        ring.push(next.to);
        cursor = pointKey(next.to);
      }
      if (cursor === startKey && ring.length >= 4) {
        rings.push(ring);
      }
    }
  }
  return rings;
}

/** Reads one N03 prefecture archive (`N03-YYYYMMDD_PP_GML.zip`) and dissolves it to the prefecture. */
export function readKsjPrefectureOutline(zipPath: string): KsjPrefectureOutline {
  const zip = openZipFile(zipPath);
  const entryName = findEntry(zip, /N03-\d+_\d{2}\.geojson$/, 'N03 GeoJSON');
  const fc = JSON.parse(zip.readText(entryName)) as GeoJsonLike;
  const polygons: Ring[][] = [];
  const codes = new Set<string>();
  const names = new Set<string>();
  const municipalities = new Set<string>();
  let sourceVertexCount = 0;
  for (const feature of fc.features) {
    const props = feature.properties ?? {};
    const code = text(props.N03_007);
    if (code.length >= 2) {
      codes.add(code.slice(0, 2));
      municipalities.add(code);
    }
    if (text(props.N03_001) !== '') {
      names.add(text(props.N03_001));
    }
    for (const polygon of polygonsOf(feature.geometry)) {
      for (const ring of polygon) {
        sourceVertexCount += ring.length;
      }
      polygons.push(polygon);
    }
  }
  if (codes.size !== 1 || names.size !== 1) {
    throw new Error(
      `${entryName}: expected one prefecture, found codes [${[...codes]}] names [${[...names]}]`,
    );
  }
  return {
    entryName,
    prefectureCode: [...codes][0] as string,
    prefectureNameJa: [...names][0] as string,
    municipalityCount: municipalities.size,
    sourceVertexCount,
    rings: dissolveSharedEdges(polygons),
  };
}

/** Planar ring area in square degrees scaled by cos(latitude) (comparison only). */
export function approximateRingArea(ring: readonly LonLatPair[]): number {
  if (ring.length < 4) {
    return 0;
  }
  const cos = Math.cos((((ring[0]?.[1] ?? 35) as number) * Math.PI) / 180);
  let area = 0;
  for (let i = 0; i + 1 < ring.length; i++) {
    const a = ring[i] as LonLatPair;
    const b = ring[i + 1] as LonLatPair;
    area += a[0] * cos * b[1] - b[0] * cos * a[1];
  }
  return Math.abs(area) / 2;
}
