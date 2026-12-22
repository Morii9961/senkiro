/**
 * PostGIS import of the national catalogue.
 *
 *   postgis.ts sql [file]   writes schema and data as one SQL file for `psql -f`
 *   postgis.ts verify       loads everything into PGlite with PostGIS and checks the result
 *
 * Needs the tile pack (municipality borders) and the raw N02 archive (line geometry).
 */
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { gunzipSync } from 'node:zlib';
import { PGlite } from '@electric-sql/pglite';
import { postgis } from '@electric-sql/pglite-postgis';
import { JAPAN_NATIONAL_SOURCES } from '../src/index.ts';
import { JAPAN_LINES, JAPAN_OPERATORS } from '../src/lines.ts';
import { JAPAN_MUNICIPALITIES } from '../src/municipalities.ts';
import { JAPAN_STATIONS } from '../src/stations.ts';
import { CACHE_DIR, log } from './lib/archives.ts';
import { PACK_DIR, PACK_FILES, PACK_VERSION, packProblems } from './lib/pack.ts';
import { importStatements, type PostgisInput, schemaSql } from './lib/postgis.ts';
import { buildRailCatalogue } from './lib/rail-catalogue.ts';
import { loadNationalRailInputs } from './lib/station-inputs.ts';

function loadInput(): PostgisInput {
  const problems = packProblems(PACK_DIR);
  if (problems.length > 0) {
    throw new Error(`Pack ${PACK_DIR}:\n${problems.join('\n')}`);
  }
  const borders = new Map<string, unknown>();
  const lines = gunzipSync(readFileSync(path.join(PACK_DIR, PACK_FILES.borders))).toString('utf8');
  for (const line of lines.split('\n')) {
    const { properties, geometry } = JSON.parse(line) as {
      properties: { code: string };
      geometry: { coordinates: unknown };
    };
    borders.set(properties.code, geometry.coordinates);
  }
  const inputs = loadNationalRailInputs();
  const rail = buildRailCatalogue(inputs);
  const lineGeometry = new Map<string, unknown[]>();
  for (const section of inputs.sections) {
    const index = rail.lineIndex.get(`${section.operatorName}::${section.lineName}`) ?? -1;
    const id = rail.lines[index]?.id ?? '';
    const list = lineGeometry.get(id) ?? [];
    list.push(section.coordinates);
    lineGeometry.set(id, list);
  }
  return {
    version: PACK_VERSION,
    attribution: JAPAN_NATIONAL_SOURCES.map((s) => s.attributionText).join(' | '),
    license: 'CC BY 4.0',
    operators: JAPAN_OPERATORS,
    lines: JAPAN_LINES,
    lineGeometry,
    stations: JAPAN_STATIONS,
    municipalities: JAPAN_MUNICIPALITIES,
    borders,
  };
}

async function writeSql(target: string): Promise<void> {
  mkdirSync(path.dirname(target), { recursive: true });
  const input = loadInput();
  await pipeline(
    Readable.from(
      (function* () {
        yield `${schemaSql()}\n`;
        for (const statement of importStatements(input)) {
          yield `${statement}\n`;
        }
      })(),
    ),
    createWriteStream(target),
  );
  log(`[postgis] ${target}`);
}

async function verify(): Promise<void> {
  const db = await PGlite.create({ extensions: { postgis } });
  const one = async <T>(sql: string): Promise<T> => (await db.query<T>(sql)).rows[0] as T;
  let last = Date.now();
  const lap = (): string => {
    const now = Date.now();
    const text = `${((now - last) / 1000).toFixed(1)} s`;
    last = now;
    return text;
  };
  const expectEqual = (what: string, actual: unknown, expected: unknown): void => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(
        `${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
      );
    }
    log(`[postgis] ok: ${what} = ${JSON.stringify(actual)} (${lap()})`);
  };
  try {
    await db.exec(schemaSql());
    const version = await one<{ v: string }>('SELECT postgis_version() AS v');
    log(`[postgis] PGlite with PostGIS ${version.v} (${lap()})`);
    const input = loadInput();
    log(`[postgis] input read (${lap()})`);
    for (const statement of importStatements(input)) {
      await db.exec(statement);
    }
    log(`[postgis] loaded (${lap()})`);
    for (const [table, expected] of Object.entries({
      municipality: JAPAN_MUNICIPALITIES.length,
      operator: JAPAN_OPERATORS.length,
      line: JAPAN_LINES.length,
      station: JAPAN_STATIONS.length,
      station_line: JAPAN_STATIONS.reduce((n, s) => n + s.lineIds.length, 0),
      dataset: 1,
    })) {
      const { n } = await one<{ n: number }>(`SELECT count(*)::int AS n FROM japan_rail.${table}`);
      expectEqual(`rows in ${table}`, n, expected);
    }
    const invalid = await one<{ n: number }>(
      'SELECT count(*)::int AS n FROM japan_rail.municipality WHERE NOT ST_IsValid(border) OR ST_IsEmpty(border)',
    );
    expectEqual('invalid or empty borders', invalid.n, 0);
    // An independent engine and simplified borders must confirm every assigned station.
    const outside = await one<{ n: number }>(`
      SELECT count(*)::int AS n
      FROM japan_rail.station s JOIN japan_rail.municipality m ON m.code = s.municipality_code
      WHERE NOT ST_Covers(m.border, s.geom)`);
    expectEqual('assigned stations outside their municipality', outside.n, 0);
    const second = await one<{ n: number }>(`
      SELECT count(*)::int AS n
      FROM japan_rail.station s JOIN japan_rail.municipality m ON ST_Covers(m.border, s.geom)
      WHERE m.code <> s.municipality_code`);
    expectEqual('assigned stations inside a second municipality', second.n, 0);
    const near = await db.query<{ name_ja: string }>(`
      SELECT DISTINCT name_ja FROM japan_rail.station
      WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(141.35, 43.0687), 4326)::geography, 500)
      ORDER BY name_ja`);
    expectEqual(
      'stations within 500 m of 札幌駅',
      near.rows.map((r) => r.name_ja),
      ['さっぽろ', '札幌'],
    );
    const okinawa = await one<{ n: number }>(`
      SELECT count(*)::int AS n FROM japan_rail.station WHERE prefecture_code = '47'`);
    expectEqual('stations in 沖縄県', okinawa.n, 19);
    const far = await one<{ n: number }>(`
      SELECT count(*)::int AS n
      FROM japan_rail.station s
      JOIN japan_rail.station_line sl ON sl.station_id = s.id
      JOIN japan_rail.line l ON l.id = sl.line_id
      WHERE NOT ST_DWithin(s.geom, l.geom, 0.01)`);
    expectEqual('stations about 1 km or more from a line they belong to', far.n, 0);
  } finally {
    await db.close();
  }
}

const [mode, target] = process.argv.slice(2);
const started = Date.now();
if (mode === 'sql') {
  await writeSql(path.resolve(target ?? path.join(CACHE_DIR, 'postgis', 'japan-rail.sql')));
} else if (mode === 'verify') {
  await verify();
} else {
  throw new Error('Usage: postgis.ts sql [file] | verify');
}
log(`[postgis] ${mode} done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
