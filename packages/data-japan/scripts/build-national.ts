/**
 * Builds the national catalogues and the tile pack of P4-S1 from the checked KSJ archives.
 *
 *   stations        operators, lines, stations and the audit of published station IDs
 *   municipalities  市区町村 and the municipality of every station (first run: ~25 s)
 *   tiles           the two PMTiles archives, into the cache folder, and their checksums for Git
 *   pack            copies them to the pack folder with `pack-index.json`
 *
 * Any step can run alone. Prefecture results are cached under `artifacts/japan-national`; at
 * most SENKIRO_JAPAN_JOBS (default 4) prefectures are read at once.
 *
 * Run: `pnpm --filter @senkiro/data-japan run national:build [step…] [--replace]`
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { CACHE_DIR, log, tableLiteral, writeGenerated } from './lib/archives.ts';
import { loadMunicipalities, type MunicipalityData } from './lib/municipality-step.ts';
import { writeMunicipalityTables } from './lib/municipality-tables.ts';
import { PACK_FILES, writeManifest, writePack } from './lib/pack.ts';
import {
  buildRailCatalogue,
  lineText,
  newIdNamesakes,
  operatorText,
  type RailCatalogue,
  stationText,
} from './lib/rail-catalogue.ts';
import { loadNationalRailInputs, type NationalRailInputs } from './lib/station-inputs.ts';
import { buildMunicipalityTiles, buildRailTiles } from './lib/tile-archives.ts';

const TILE_CACHE = path.join(CACHE_DIR, 'tiles');

let loadedInputs: NationalRailInputs | undefined;
let loadedRail: RailCatalogue | undefined;
let loadedMunicipalities: Promise<MunicipalityData> | undefined;
const inputs = (): NationalRailInputs => {
  loadedInputs ??= loadNationalRailInputs();
  return loadedInputs;
};
const rail = (): RailCatalogue => {
  loadedRail ??= buildRailCatalogue(inputs());
  return loadedRail;
};
const municipalities = (): Promise<MunicipalityData> => {
  loadedMunicipalities ??= loadMunicipalities(
    inputs().build.stations.map(({ id, coordinates }) => ({ id, coordinates })),
  );
  return loadedMunicipalities;
};

function buildStations(): void {
  const { stations, priorMatches, groupCount } = inputs().build;
  const namesakes = newIdNamesakes(inputs());
  const stats = {
    stations: stations.length,
    stationGroups: groupCount,
    sourceFeatures: inputs().stationFeatures.length,
    stationCodes: new Set(inputs().stationFeatures.map((f) => f.stationCode)).size,
    operators: rail().operators.length,
    lines: rail().lines.length,
    priorStations: priorMatches.length,
    priorMatched: priorMatches.filter((m) => m.status === 'matched').length,
    priorMatchedReviewed: priorMatches.filter((m) => m.status === 'matched-reviewed').length,
    priorUnmatched: priorMatches.filter((m) => m.status === 'unmatched').length,
  };
  const statsText = Object.entries(stats)
    .map(([key, value]) => `  ${key}: ${value},\n`)
    .join('');
  writeGenerated(
    'national-rail.ts',
    `/** id, name */
export const OPERATOR_ROWS = ${tableLiteral(rail().operators.map(operatorText))};

/** id, name, operator row, operator types, railway types, related catalogue lines */
export const LINE_ROWS = ${tableLiteral(rail().lines.map(lineText))};
`,
  );
  writeGenerated(
    'national-stations.ts',
    `export const NATIONAL_STATION_STATS = {
${statsText}} as const;

/** id (empty: from the lowest code), name, operator row, lon, lat, codes, groups, line rows */
export const STATION_ROWS = ${tableLiteral(stations.map((s) => stationText(s, rail())))};
`,
  );
  writeGenerated(
    'prior-station-ids.ts',
    `/** prior id, catalogue, status, codes, prior name, N02 name, metres, failing checks, reason */
export const PRIOR_STATION_ROWS = ${tableLiteral(
      priorMatches.map((m) =>
        [
          m.priorId,
          m.catalog,
          m.status,
          m.stationCodes.join(','),
          m.priorNameJa,
          m.sourceNameJa ?? '',
          m.distanceMeters ?? '',
          m.failingChecks.join(','),
          m.reason ?? '',
        ].join('\t'),
      ),
    )};

/** national id, prior id, name, metres: same operator and name, another N02 station group */
export const NAMESAKE_ROWS = ${tableLiteral(
      namesakes.map((n) => [n.nationalId, n.priorId, n.nameJa, n.meters].join('\t')),
    )};
`,
  );
  log(`[national] ${JSON.stringify(stats)}`);
}

async function buildMunicipalities(): Promise<void> {
  const stats = writeMunicipalityTables(await municipalities(), inputs().build.stations);
  log(`[national] ${JSON.stringify(stats)}`);
}

async function buildTiles(): Promise<void> {
  const data = await municipalities();
  const files: Record<string, Buffer> = {
    [PACK_FILES.rail]: buildRailTiles(
      inputs(),
      rail(),
      new Map(data.stations.map((s) => [s.stationId, s.code])),
    ),
    [PACK_FILES.municipalities]: buildMunicipalityTiles(data),
    [PACK_FILES.borders]: gzipSync(
      data.municipalities
        .map((m) =>
          JSON.stringify({
            type: 'Feature',
            properties: { code: m.code, name: `${m.nameJa}${m.wardNameJa ?? ''}` },
            geometry: { type: 'MultiPolygon', coordinates: m.levels[m.levels.length - 1] },
          }),
        )
        .join('\n'),
      { level: 9 },
    ),
  };
  mkdirSync(TILE_CACHE, { recursive: true });
  for (const [name, bytes] of Object.entries(files)) {
    writeFileSync(path.join(TILE_CACHE, name), bytes);
    log(`[national] ${name}: ${(bytes.byteLength / 1024 / 1024).toFixed(2)} MiB`);
  }
  writeManifest(files);
}

function pack(): void {
  const files = Object.fromEntries(
    Object.values(PACK_FILES).map((name) => {
      const file = path.join(TILE_CACHE, name);
      if (!existsSync(file)) {
        throw new Error(`Missing ${file}; run the tiles step first`);
      }
      return [name, readFileSync(file)];
    }),
  );
  log(`[national] pack written to ${writePack(files, process.argv.includes('--replace'))}`);
}

const STEPS: Readonly<Record<string, () => void | Promise<void>>> = {
  stations: buildStations,
  municipalities: buildMunicipalities,
  tiles: buildTiles,
  pack,
};

const requested = process.argv.slice(2).filter((arg) => arg !== '--replace');
for (const step of requested.length > 0 ? requested : Object.keys(STEPS)) {
  const run = STEPS[step];
  if (run === undefined) {
    throw new Error(`Unknown step ${step}; use ${Object.keys(STEPS).join(', ')}`);
  }
  const started = Date.now();
  await run();
  log(`[national] ${step} done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
