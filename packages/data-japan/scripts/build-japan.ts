/**
 * Builds `tiles/japan-national.pmtiles`, `src/generated/national.ts` and
 * `src/generated/kanto-station-prefectures.ts` from the official KSJ archives (P3.5-W4-S5
 * stages 2–3). Reproducible: every input archive is checked against
 * the URL, byte size and SHA-256 recorded in `src/raw-archives.ts` before it is read.
 *
 * Inputs (never committed), under `SENKIRO_RAW_DIR` (default `E:\Workteree\SENKIRO-raw`):
 *   n02/N02-25_GML.zip                 鉄道データ 2025年度版
 *   n03/N03-20260101_PP_GML.zip        行政区域 2026年版, one per prefecture (PP = 01…47)
 *
 * Run: `pnpm --filter @senkiro/data-japan run data:build`
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import { buildPmtilesArchive, type GeoJsonFeature, simplifyCoords } from '@senkiro/data-pipeline';
import {
  approximateRingArea,
  type LonLatPair,
  readKsjNationalRailSections,
  readKsjPrefectureOutline,
} from '../../data-pipeline/src/ksj-national-reader.ts';
import { JAPAN_RAW_ARCHIVES } from '../src/raw-archives.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const TILES_FILE = path.join(PKG_ROOT, 'tiles', 'japan-national.pmtiles');
const GENERATED_FILE = path.join(PKG_ROOT, 'src', 'generated', 'national.ts');
const KANTO_GENERATED_FILE = path.join(
  PKG_ROOT,
  'src',
  'generated',
  'kanto-station-prefectures.ts',
);
const RAW_DIR = process.env.SENKIRO_RAW_DIR?.trim() || 'E:\\Workteree\\SENKIRO-raw';

const log = (message: string): void => {
  process.stdout.write(`${message}\n`);
};

const MIN_ZOOM = 3;
const MAX_ZOOM = 12;
/** Pre-simplification before tiling (degrees); geojson-vt then simplifies per zoom. */
const RAIL_TOLERANCE = 0.00008;
const OUTLINE_TOLERANCE = 0.0004;
/** Outline parts smaller than this (cos-scaled square degrees, ≈ 0.05 km²) are dropped. */
const MIN_PART_AREA = 5e-6;
/** Parts at least this share of the largest part decide the camera frame. */
const FRAME_SHARE = 0.1;
/** Kanto preview stations are assigned only to these prefectures (茨城…神奈川). */
const KANTO_PREFECTURE_CODES = ['08', '09', '10', '11', '12', '13', '14'] as const;
/** A station this close to another prefecture's outline is ambiguous and stays unassigned. */
const BORDER_BUFFER_METERS = 50;

function sha256(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex').toUpperCase();
}

function verifiedArchive(relative: string): string {
  const spec = JAPAN_RAW_ARCHIVES.find((item) => item.file === relative);
  if (spec === undefined) {
    throw new Error(`${relative} is not recorded in src/raw-archives.ts`);
  }
  const file = path.join(RAW_DIR, ...relative.split('/'));
  if (!existsSync(file)) {
    throw new Error(`Missing ${file}; download it from ${spec.url}`);
  }
  const bytes = readFileSync(file).byteLength;
  const hash = sha256(file);
  if (bytes !== spec.bytes || hash !== spec.sha256) {
    throw new Error(
      `${file}: expected ${spec.bytes} B / ${spec.sha256}, found ${bytes} B / ${hash} (re-download from ${spec.url})`,
    );
  }
  return file;
}

const round = (value: number): number => Math.round(value * 1e5) / 1e5;

function closeRing(ring: LonLatPair[]): LonLatPair[] {
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first !== undefined && last !== undefined && (first[0] !== last[0] || first[1] !== last[1])) {
    return [...ring, first];
  }
  return ring;
}

function signedArea(ring: readonly LonLatPair[]): number {
  let area = 0;
  for (let i = 0; i + 1 < ring.length; i++) {
    const a = ring[i] as LonLatPair;
    const b = ring[i + 1] as LonLatPair;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area / 2;
}

/** GeoJSON exterior rings run counter-clockwise; in tile space (y down) that is MVT's clockwise. */
function counterClockwise(ring: LonLatPair[]): LonLatPair[] {
  return signedArea(ring) < 0 ? [...ring].reverse() : ring;
}

function insideRing([x, y]: LonLatPair, ring: readonly LonLatPair[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as LonLatPair;
    const [xj, yj] = ring[j] as LonLatPair;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function bounds(ring: readonly LonLatPair[]): [number, number, number, number] {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const [lon, lat] of ring) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return [west, south, east, north];
}

/** A point well inside the ring: the grid point farthest from the ring's vertices. */
function labelPoint(ring: readonly LonLatPair[]): [number, number] {
  const [west, south, east, north] = bounds(ring);
  let best: [number, number] = [(west + east) / 2, (south + north) / 2];
  let bestScore = -1;
  const steps = 24;
  for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const p: LonLatPair = [
        west + ((east - west) * i) / steps,
        south + ((north - south) * j) / steps,
      ];
      if (!insideRing(p, ring)) {
        continue;
      }
      let nearest = Infinity;
      for (const [x, y] of ring) {
        nearest = Math.min(nearest, (x - p[0]) ** 2 + (y - p[1]) ** 2);
      }
      if (nearest > bestScore) {
        bestScore = nearest;
        best = [p[0], p[1]];
      }
    }
  }
  return [round(best[0]), round(best[1])];
}

interface RingIndex {
  readonly ring: readonly LonLatPair[];
  readonly box: [number, number, number, number];
}

const indexRings = (rings: readonly (readonly LonLatPair[])[]): RingIndex[] =>
  rings.map((ring) => ({ ring, box: bounds(ring) }));

/** Even-odd over every full-precision outline ring of one prefecture (holes included). */
function insideOutline(point: LonLatPair, rings: readonly RingIndex[]): boolean {
  let inside = false;
  for (const { ring, box } of rings) {
    if (point[0] < box[0] || point[0] > box[2] || point[1] < box[1] || point[1] > box[3]) {
      continue;
    }
    if (insideRing(point, ring)) {
      inside = !inside;
    }
  }
  return inside;
}

/** Shortest distance (metres, local equirectangular) from a point to the outline's edges. */
function outlineDistance(point: LonLatPair, rings: readonly RingIndex[], cutoff: number): number {
  const mx = 111_320 * Math.cos((point[1] * Math.PI) / 180);
  const my = 110_574;
  const pad = (cutoff * 2) / my;
  let best = Infinity;
  for (const { ring, box } of rings) {
    if (
      point[0] < box[0] - pad * 2 ||
      point[0] > box[2] + pad * 2 ||
      point[1] < box[1] - pad ||
      point[1] > box[3] + pad
    ) {
      continue;
    }
    for (let i = 0; i + 1 < ring.length; i++) {
      const a = ring[i] as LonLatPair;
      const b = ring[i + 1] as LonLatPair;
      const ax = (a[0] - point[0]) * mx;
      const ay = (a[1] - point[1]) * my;
      const bx = (b[0] - point[0]) * mx;
      const by = (b[1] - point[1]) * my;
      const dx = bx - ax;
      const dy = by - ay;
      const len = dx * dx + dy * dy;
      const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}

interface KantoStationException {
  readonly stationId: string;
  readonly nameJa: string;
  readonly reason: 'border' | 'outside';
  /** Prefectures the station lies in or within the buffer of. */
  readonly candidates: readonly string[];
}

/**
 * Assigns every Kanto preview station to one of 08–14 by point-in-polygon against the
 * full-precision N03-2026 outlines. A station inside one prefecture but within
 * BORDER_BUFFER_METERS of another (or inside none) gets `null`: the catalog cannot say.
 */
function assignKantoStations(outlines: ReadonlyMap<string, readonly RingIndex[]>) {
  const assignments: Record<string, string | null> = {};
  const exceptions: KantoStationException[] = [];
  const byPrefecture: Record<string, number> = Object.fromEntries(
    KANTO_PREFECTURE_CODES.map((code) => [code, 0]),
  );
  const stations = [...kantoTrackGraph.stations].sort((a, b) => a.id.localeCompare(b.id));
  for (const station of stations) {
    const point = station.coordinates as unknown as LonLatPair;
    const inside = KANTO_PREFECTURE_CODES.filter((code) =>
      insideOutline(point, outlines.get(code) ?? []),
    );
    const near = KANTO_PREFECTURE_CODES.filter(
      (code) =>
        !inside.includes(code) &&
        outlineDistance(point, outlines.get(code) ?? [], BORDER_BUFFER_METERS) <
          BORDER_BUFFER_METERS,
    );
    const only = inside.length === 1 && near.length === 0 ? inside[0] : undefined;
    if (only !== undefined) {
      assignments[station.id] = only;
      byPrefecture[only] = (byPrefecture[only] ?? 0) + 1;
      continue;
    }
    assignments[station.id] = null;
    exceptions.push({
      stationId: station.id,
      nameJa: station.names.ja ?? station.id,
      reason: inside.length === 0 ? 'outside' : 'border',
      candidates: [...inside, ...near].sort(),
    });
  }
  return {
    assignments,
    exceptions,
    stats: {
      stations: stations.length,
      assigned: stations.length - exceptions.length,
      border: exceptions.filter((item) => item.reason === 'border').length,
      outside: exceptions.filter((item) => item.reason === 'outside').length,
      byPrefecture,
    },
  };
}

function main(): void {
  const started = Date.now();
  const railFile = verifiedArchive('n02/N02-25_GML.zip');
  const rail = readKsjNationalRailSections(railFile);
  let railVertices = 0;
  const railFeatures: GeoJsonFeature[] = rail.sections.map((section) => {
    const coordinates = simplifyCoords(section.coordinates, RAIL_TOLERANCE);
    railVertices += coordinates.length;
    return {
      type: 'Feature',
      properties: { t: Number(section.operatorType) || 0 },
      geometry: { type: 'LineString', coordinates },
    };
  });
  log(
    `[japan] ${rail.entryName}: ${rail.sections.length} sections, ${railVertices} vertices after simplification`,
  );

  const prefectureFeatures: GeoJsonFeature[] = [];
  const geometry: Record<
    string,
    { frame: [number, number, number, number]; labelPoint: [number, number]; parts: number }
  > = {};
  const stats: Record<string, { municipalities: number; sourceVertices: number; parts: number }> =
    {};
  let outlineVertices = 0;
  const kantoOutlines = new Map<string, readonly RingIndex[]>();
  for (const spec of JAPAN_RAW_ARCHIVES.filter((item) => item.file.startsWith('n03/'))) {
    const outline = readKsjPrefectureOutline(verifiedArchive(spec.file));
    const code = outline.prefectureCode;
    if (spec.prefectureCode !== code) {
      throw new Error(`${spec.file} holds prefecture ${code}, expected ${spec.prefectureCode}`);
    }
    if ((KANTO_PREFECTURE_CODES as readonly string[]).includes(code)) {
      kantoOutlines.set(code, indexRings(outline.rings));
    }
    const parts = outline.rings
      .map((ring) => closeRing(simplifyCoords(ring, OUTLINE_TOLERANCE) as LonLatPair[]))
      .filter((ring) => ring.length >= 4 && approximateRingArea(ring) >= MIN_PART_AREA)
      .map(counterClockwise)
      .sort((a, b) => approximateRingArea(b) - approximateRingArea(a));
    const largest = parts[0];
    if (largest === undefined) {
      throw new Error(`${spec.file}: no outline left after simplification`);
    }
    const largestArea = approximateRingArea(largest);
    const framed = parts.filter((ring) => approximateRingArea(ring) >= largestArea * FRAME_SHARE);
    const boxes = framed.map(bounds);
    geometry[code] = {
      frame: [
        round(Math.min(...boxes.map((b) => b[0]))),
        round(Math.min(...boxes.map((b) => b[1]))),
        round(Math.max(...boxes.map((b) => b[2]))),
        round(Math.max(...boxes.map((b) => b[3]))),
      ],
      labelPoint: labelPoint(largest),
      parts: parts.length,
    };
    stats[code] = {
      municipalities: outline.municipalityCount,
      sourceVertices: outline.sourceVertexCount,
      parts: parts.length,
    };
    for (const ring of parts) {
      outlineVertices += ring.length;
      prefectureFeatures.push({
        type: 'Feature',
        properties: { code, name: outline.prefectureNameJa },
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
    }
    log(
      `[japan] ${spec.file}: ${outline.prefectureNameJa} ${outline.municipalityCount} municipalities, ${outline.sourceVertexCount} → ${parts.reduce((n, r) => n + r.length, 0)} vertices in ${parts.length} parts`,
    );
  }

  const archive = buildPmtilesArchive({
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    bounds: [122.5, 20, 154.5, 46],
    center: [137, 36, 5],
    layers: [
      {
        name: 'prefectures',
        featureCollection: { type: 'FeatureCollection', features: prefectureFeatures },
      },
      { name: 'rail', featureCollection: { type: 'FeatureCollection', features: railFeatures } },
    ],
    metadata: {
      name: 'SENKIRO all-Japan display layer',
      attribution: [
        '「国土数値情報（鉄道データ）」（国土交通省）をもとに SENKIRO 作成',
        '「国土数値情報（行政区域データ）」（国土交通省）をもとに SENKIRO 作成',
      ].join(' | '),
      sources: JAPAN_RAW_ARCHIVES.map(({ file, sha256: hash }) => ({ file, sha256: hash })),
    },
  });
  mkdirSync(path.dirname(TILES_FILE), { recursive: true });
  writeFileSync(TILES_FILE, archive);

  const generated = `// Generated by scripts/build-japan.ts — do not edit manually.
import type { JapanBounds } from '../index.ts';

export const JAPAN_NATIONAL_ARCHIVE = ${JSON.stringify(
    {
      file: 'tiles/japan-national.pmtiles',
      bytes: archive.byteLength,
      sha256: createHash('sha256').update(archive).digest('hex').toUpperCase(),
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      layers: ['prefectures', 'rail'],
      railSections: railFeatures.length,
      railVertices,
      prefectureParts: prefectureFeatures.length,
      outlineVertices,
      railTolerance: RAIL_TOLERANCE,
      outlineTolerance: OUTLINE_TOLERANCE,
      minPartArea: MIN_PART_AREA,
    },
    null,
    2,
  )} as const;

export const GENERATED_PREFECTURE_STATS: Readonly<
  Record<string, { municipalities: number; sourceVertices: number; parts: number }>
> = ${JSON.stringify(stats)};

export const GENERATED_PREFECTURE_GEOMETRY: Readonly<
  Record<string, { frame: JapanBounds; labelPoint: readonly [number, number] }>
> = ${JSON.stringify(
    Object.fromEntries(
      Object.entries(geometry).map(([code, { frame, labelPoint: point }]) => [
        code,
        { frame, labelPoint: point },
      ]),
    ),
  )};
`;
  writeFileSync(GENERATED_FILE, generated);

  const kanto = assignKantoStations(kantoOutlines);
  const kantoGenerated = `// Generated by scripts/build-japan.ts — do not edit manually.
// Kanto preview station → prefecture, by point-in-polygon on full-precision KSJ N03-2026
// outlines (08–14). \`null\`: within ${BORDER_BUFFER_METERS} m of another prefecture, or outside 08–14.

export const KANTO_STATION_PREFECTURE_RULE = ${JSON.stringify({
    source: 'KSJ N03-2026',
    prefectureCodes: KANTO_PREFECTURE_CODES,
    borderBufferMeters: BORDER_BUFFER_METERS,
    precision: 'full (no simplification)',
  })} as const;

export const KANTO_STATION_PREFECTURE_STATS = ${JSON.stringify(kanto.stats)} as const;

export const KANTO_STATION_PREFECTURE_EXCEPTIONS: readonly {
  readonly stationId: string;
  readonly nameJa: string;
  readonly reason: 'border' | 'outside';
  readonly candidates: readonly string[];
}[] = ${JSON.stringify(kanto.exceptions)};

export const KANTO_STATION_PREFECTURES: Readonly<Record<string, string | null>> = ${JSON.stringify(kanto.assignments)};
`;
  writeFileSync(KANTO_GENERATED_FILE, kantoGenerated);
  log(
    `[japan] Kanto stations: ${kanto.stats.assigned}/${kanto.stats.stations} assigned, ${kanto.stats.border} on a border, ${kanto.stats.outside} outside 08–14 ${JSON.stringify(kanto.stats.byPrefecture)}`,
  );
  for (const item of kanto.exceptions) {
    log(`[japan]   ${item.reason} ${item.stationId} ${item.nameJa} [${item.candidates.join(',')}]`);
  }
  log(
    `[japan] wrote ${TILES_FILE} (${(archive.byteLength / 1024 / 1024).toFixed(2)} MiB) in ${((Date.now() - started) / 1000).toFixed(1)} s`,
  );
}

main();
