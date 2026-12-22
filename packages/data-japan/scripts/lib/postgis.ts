/** SQL that loads the national catalogue into the tables of `postgis/schema.sql`. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { JapanLine, JapanOperator } from '../../src/lines.ts';
import type { JapanMunicipality } from '../../src/municipalities.ts';
import type { JapanStation } from '../../src/stations.ts';
import { PKG_ROOT } from './archives.ts';

export const schemaSql = (): string =>
  readFileSync(path.join(PKG_ROOT, 'postgis', 'schema.sql'), 'utf8');

export interface PostgisInput {
  readonly version: string;
  readonly attribution: string;
  readonly license: string;
  readonly operators: readonly JapanOperator[];
  readonly lines: readonly JapanLine[];
  /** GeoJSON MultiLineString coordinates by line ID. */
  readonly lineGeometry: ReadonlyMap<string, unknown>;
  readonly stations: readonly JapanStation[];
  readonly municipalities: readonly JapanMunicipality[];
  /** GeoJSON MultiPolygon coordinates by municipality code. */
  readonly borders: ReadonlyMap<string, unknown>;
}

/** A quoted SQL text literal, or NULL. */
export function sqlText(value: string | null): string {
  if (value === null) {
    return 'NULL';
  }
  if (value.includes('\0')) {
    throw new Error('PostgreSQL text cannot hold a NUL character');
  }
  return `'${value.replaceAll("'", "''")}'`;
}

const sqlArray = (values: readonly string[], type: string): string =>
  `ARRAY[${values.map(sqlText).join(',')}]::${type}[]`;

const geoJson = (type: string, coordinates: unknown): string => {
  if (coordinates === undefined) {
    throw new Error(`Missing ${type} geometry`);
  }
  return `ST_SetSRID(ST_GeomFromGeoJSON(${sqlText(JSON.stringify({ type, coordinates }))}), 4326)`;
};

/** Longest INSERT: keeps each statement easy on a small server. */
const BATCH_CHARACTERS = 1_000_000;

function* inserts(table: string, rows: Iterable<string>): Generator<string> {
  let batch: string[] = [];
  let size = 0;
  for (const row of rows) {
    if (batch.length > 0 && size + row.length > BATCH_CHARACTERS) {
      yield `INSERT INTO japan_rail.${table} VALUES\n${batch.join(',\n')};`;
      batch = [];
      size = 0;
    }
    batch.push(row);
    size += row.length;
  }
  if (batch.length > 0) {
    yield `INSERT INTO japan_rail.${table} VALUES\n${batch.join(',\n')};`;
  }
}

/**
 * One transaction that replaces the whole catalogue. TRUNCATE has no CASCADE on purpose: when
 * another table refers to a station, the load stops instead of emptying that table.
 */
export function* importStatements(input: PostgisInput): Generator<string> {
  yield 'BEGIN;';
  yield `TRUNCATE ${['station_line', 'station', 'line', 'operator', 'municipality', 'dataset']
    .map((table) => `japan_rail.${table}`)
    .join(', ')};`;
  yield* inserts('dataset', [
    `(${[input.version, input.attribution, input.license].map(sqlText).join(', ')})`,
  ]);
  yield* inserts(
    'municipality',
    (function* () {
      for (const m of input.municipalities) {
        const border = geoJson('MultiPolygon', input.borders.get(m.municipalityCode));
        const text = [
          m.municipalityCode,
          m.prefectureCode,
          m.names.ja,
          m.designatedCityJa,
          m.districtJa,
          m.subprefectureJa,
        ].map(sqlText);
        yield `(${text.join(', ')}, ${border})`;
      }
    })(),
  );
  // Simplifying can make a ring touch itself; few do, and ST_MakeValid is slow.
  yield `UPDATE japan_rail.municipality
SET border = ST_Multi(ST_CollectionExtract(ST_MakeValid(border), 3))
WHERE NOT ST_IsValid(border);`;
  yield* inserts(
    'operator',
    input.operators.map((o) => `(${sqlText(o.id)}, ${sqlText(o.nameJa)})`),
  );
  yield* inserts(
    'line',
    input.lines.map(
      (l) =>
        `(${sqlText(l.id)}, ${sqlText(l.nameJa)}, ${sqlText(l.operatorId)}, ${sqlArray(l.operatorTypes, 'smallint')}, ${sqlArray(l.railwayTypes, 'smallint')}, ${geoJson('MultiLineString', input.lineGeometry.get(l.id))})`,
    ),
  );
  yield* inserts(
    'station',
    input.stations.map(
      (s) =>
        `(${sqlText(s.id)}, ${sqlText(s.nameJa)}, ${sqlText(s.operatorId)}, ${sqlArray(s.stationCodes, 'char(6)')}, ${sqlArray(s.groupCodes, 'char(6)')}, ${sqlText(s.municipalityCode)}, ${sqlText(s.prefectureCode)}, ST_SetSRID(ST_MakePoint(${s.coordinates[0]}, ${s.coordinates[1]}), 4326))`,
    ),
  );
  yield* inserts(
    'station_line',
    input.stations.flatMap((s) => s.lineIds.map((id) => `(${sqlText(s.id)}, ${sqlText(id)})`)),
  );
  yield 'COMMIT;';
  yield 'ANALYZE;';
}
