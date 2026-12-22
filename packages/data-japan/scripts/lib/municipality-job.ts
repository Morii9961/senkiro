/**
 * One N03 prefecture: names, label points, borders at three levels of detail and the stations
 * in or near each municipality. Runs in its own process; the result is cached by its inputs.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  type AreaCandidate,
  indexAreas,
  polygonLabelPoint,
  simplifySharedBorders,
} from '../../../data-pipeline/src/ksj-national-municipalities.ts';
import {
  approximateRingArea,
  type LonLatPair,
  readKsjMunicipalities,
} from '../../../data-pipeline/src/ksj-national-reader.ts';
import { archiveSpec, CACHE_DIR, verifiedArchive } from './archives.ts';

/** Raise when this file or the geometry functions change the result. */
const JOB_REVISION = 1;

/** Same rule as the Kanto prefecture table of Phase 3.5. */
export const BORDER_BUFFER_METERS = 50;

/**
 * Tolerance in degrees and smallest part in cos-scaled square degrees, chosen to stay below half
 * a pixel at the level's highest zoom. 1 square degree is about 12,300 km².
 */
export const BORDER_LEVELS = [
  { name: 'coarse', minZoom: 3, maxZoom: 6, tolerance: 0.0035, minArea: 4e-4 },
  { name: 'medium', minZoom: 7, maxZoom: 9, tolerance: 0.0005, minArea: 8e-6 },
  { name: 'fine', minZoom: 10, maxZoom: 12, tolerance: 0.00007, minArea: 4e-7 },
] as const;

export interface StationPoint {
  readonly id: string;
  readonly coordinates: LonLatPair;
}

export interface MunicipalityResult {
  readonly code: string;
  readonly prefectureNameJa: string;
  readonly subprefectureNameJa: string | null;
  readonly districtNameJa: string | null;
  readonly nameJa: string;
  readonly wardNameJa: string | null;
  readonly labelPoint: LonLatPair;
  /** One polygon list per entry of {@link BORDER_LEVELS}. */
  readonly levels: readonly (readonly (readonly (readonly LonLatPair[])[])[])[];
}

export interface PrefectureResult {
  readonly municipalities: readonly MunicipalityResult[];
  readonly candidates: Readonly<Record<string, readonly AreaCandidate[]>>;
  readonly sourceVertices: number;
}

export const n03File = (prefecture: string): string => `n03/N03-20260101_${prefecture}_GML.zip`;

export function jobCacheFile(prefecture: string, stations: readonly StationPoint[]): string {
  const key = createHash('sha256')
    .update(
      JSON.stringify([
        JOB_REVISION,
        archiveSpec(n03File(prefecture)).sha256,
        BORDER_BUFFER_METERS,
        BORDER_LEVELS,
        stations.map((s) => [s.id, s.coordinates]),
      ]),
    )
    .digest('hex')
    .slice(0, 16);
  return path.join(CACHE_DIR, 'municipalities', `${prefecture}-${key}.json.gz`);
}

export function readJobResult(file: string): PrefectureResult {
  return JSON.parse(gunzipSync(readFileSync(file)).toString('utf8')) as PrefectureResult;
}

const round = (value: number, digits: number): number =>
  Math.round(value * 10 ** digits) / 10 ** digits;

export function runPrefectureJob(prefecture: string, stations: readonly StationPoint[]): void {
  const target = jobCacheFile(prefecture, stations);
  if (existsSync(target)) {
    return;
  }
  const { entryName, municipalities } = readKsjMunicipalities(verifiedArchive(n03File(prefecture)));
  const foreign = municipalities.find((m) => !m.code.startsWith(prefecture));
  if (foreign !== undefined) {
    throw new Error(`${entryName} holds ${foreign.code}`);
  }
  const areas = indexAreas(municipalities, BORDER_BUFFER_METERS);
  const candidates: Record<string, readonly AreaCandidate[]> = {};
  for (const station of stations) {
    const found = areas.candidates(station.coordinates);
    if (found.length > 0) {
      candidates[station.id] = found;
    }
  }
  const levels = BORDER_LEVELS.map(({ tolerance, minArea }) =>
    simplifySharedBorders(
      municipalities.map((m) => m.polygons),
      tolerance,
      minArea,
    ),
  );
  const result: PrefectureResult = {
    municipalities: municipalities.map(({ polygons: _, ...labels }, i) => {
      const fine = levels[levels.length - 1]?.[i] ?? [];
      const largest = fine.reduce((a, b) =>
        approximateRingArea(b[0] ?? []) > approximateRingArea(a[0] ?? []) ? b : a,
      );
      const [lon, lat] = polygonLabelPoint(largest);
      return {
        ...labels,
        labelPoint: [round(lon, 5), round(lat, 5)],
        // Seven digits (1 cm) only drop floating-point noise; equal source points stay equal.
        levels: levels.map((level) =>
          (level[i] ?? []).map((polygon) =>
            polygon.map((ring) => ring.map(([x, y]) => [round(x, 7), round(y, 7)] as const)),
          ),
        ),
      };
    }),
    candidates,
    sourceVertices: municipalities.reduce(
      (sum, m) => sum + m.polygons.flat().reduce((n, ring) => n + ring.length, 0),
      0,
    ),
  };
  mkdirSync(path.dirname(target), { recursive: true });
  const partial = `${target}.${process.pid}.tmp`;
  writeFileSync(partial, gzipSync(JSON.stringify(result)));
  renameSync(partial, target);
}
