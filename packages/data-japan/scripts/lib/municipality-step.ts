/** Runs the prefecture jobs a few at a time and joins their results. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type AreaCandidate,
  decideArea,
} from '../../../data-pipeline/src/ksj-national-municipalities.ts';
import { JAPAN_RAW_ARCHIVES } from '../../src/raw-archives.ts';
import { CACHE_DIR, log } from './archives.ts';
import {
  jobCacheFile,
  type MunicipalityResult,
  readJobResult,
  type StationPoint,
} from './municipality-job.ts';

const WORKER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'municipality-worker.ts');
/** Each job peaks near 1.5 GB for the largest prefecture, so the default stays small. */
const JOBS = Math.max(1, Number(process.env.SENKIRO_JAPAN_JOBS ?? 4) || 4);

function runWorker(stationsFile: string, prefecture: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['--max-old-space-size=3072', WORKER, stationsFile, prefecture],
      { stdio: ['ignore', 'inherit', 'inherit'] },
    );
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Prefecture ${prefecture} failed with exit code ${code}`));
      }
    });
  });
}

export interface StationMunicipality {
  readonly stationId: string;
  readonly code: string | null;
  readonly reason: 'border' | 'outside' | 'unowned-land' | null;
  readonly candidates: readonly AreaCandidate[];
}

export interface MunicipalityData {
  /** Without the `PP000` land no municipality owns; sorted by code. */
  readonly municipalities: readonly MunicipalityResult[];
  readonly unowned: readonly MunicipalityResult[];
  readonly stations: readonly StationMunicipality[];
  readonly sourceVertices: number;
}

export async function loadMunicipalities(
  stations: readonly StationPoint[],
): Promise<MunicipalityData> {
  const specs = JAPAN_RAW_ARCHIVES.filter((item) => item.prefectureCode !== undefined);
  const todo = specs
    .filter((s) => !existsSync(jobCacheFile(s.prefectureCode as string, stations)))
    .sort((a, b) => b.bytes - a.bytes)
    .map((s) => s.prefectureCode as string);
  if (todo.length > 0) {
    log(`[national] ${todo.length} prefectures to read, ${JOBS} at a time`);
    mkdirSync(CACHE_DIR, { recursive: true });
    const stationsFile = path.join(CACHE_DIR, 'station-points.json');
    writeFileSync(stationsFile, JSON.stringify(stations));
    await Promise.all(
      Array.from({ length: JOBS }, async () => {
        for (let next = todo.shift(); next !== undefined; next = todo.shift()) {
          await runWorker(stationsFile, next);
        }
      }),
    );
  }
  const all: MunicipalityResult[] = [];
  const candidates = new Map<string, AreaCandidate[]>();
  let sourceVertices = 0;
  for (const spec of specs) {
    const result = readJobResult(jobCacheFile(spec.prefectureCode as string, stations));
    all.push(...result.municipalities);
    sourceVertices += result.sourceVertices;
    for (const [id, found] of Object.entries(result.candidates)) {
      candidates.set(id, [...(candidates.get(id) ?? []), ...found]);
    }
  }
  all.sort((a, b) => (a.code < b.code ? -1 : 1));
  return {
    municipalities: all.filter((m) => !m.code.endsWith('000')),
    unowned: all.filter((m) => m.code.endsWith('000')),
    stations: stations.map(({ id }) => {
      const found = candidates.get(id) ?? [];
      return { stationId: id, ...decideArea(found), candidates: found };
    }),
    sourceVertices,
  };
}
