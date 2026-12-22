/** The PostGIS schema and import run for real in PGlite, on a few invented rows. */
import { PGlite } from '@electric-sql/pglite';
import { postgis } from '@electric-sql/pglite-postgis';
import { makeLocalizedNames } from '@senkiro/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { importStatements, type PostgisInput, schemaSql, sqlText } from '../scripts/lib/postgis.ts';

const square = (x: number) => [
  [
    [
      [x, 35],
      [x + 1, 35],
      [x + 1, 36],
      [x, 36],
      [x, 35],
    ],
  ],
];
const station = (id: string, lon: number, municipalityCode: string | null) => ({
  id,
  nameJa: "架空'駅",
  operatorId: 'o',
  operatorNameJa: '架空鉄道',
  coordinates: [lon, 35.5] as const,
  stationCodes: ['000001'],
  groupCodes: ['000001'],
  lineIds: ['l'],
  municipalityCode,
  prefectureCode: '01',
});
const input: PostgisInput = {
  version: 'test',
  attribution: 'test',
  license: 'CC0 1.0',
  operators: [{ id: 'o', nameJa: '架空鉄道' }],
  lines: [
    {
      id: 'l',
      nameJa: '架空線',
      operatorId: 'o',
      operatorNameJa: '架空鉄道',
      operatorTypes: ['4', '5'],
      railwayTypes: ['12'],
      relatedLineIds: [],
    },
  ],
  lineGeometry: new Map([
    [
      'l',
      [
        [
          [135, 35.5],
          [137, 35.5],
        ],
      ],
    ],
  ]),
  stations: [station('s1', 135.5, '01001'), station('s2', 136, null)],
  municipalities: ['01001', '01002'].map((code) => ({
    municipalityCode: code,
    prefectureCode: '01',
    names: makeLocalizedNames({ ja: `架空${code}` }),
    provenance: { sourceIds: ['test'], dataNature: 'synthetic', lastVerifiedAt: null },
    validFrom: '2026-01-01',
    validTo: null,
    designatedCityJa: null,
    districtJa: null,
    subprefectureJa: null,
    labelPoint: [135, 35],
  })),
  borders: new Map([
    ['01001', square(135)],
    ['01002', square(136)],
  ]),
};

describe('PostGIS import', () => {
  let db: PGlite;
  const load = async (data: PostgisInput) => {
    for (const statement of importStatements(data)) {
      await db.exec(statement);
    }
  };

  // Starting PGlite unpacks the 20 MB PostGIS bundle, which is slow while other suites run.
  beforeAll(async () => {
    db = await PGlite.create({ extensions: { postgis } });
    await db.exec(schemaSql());
    await db.exec(schemaSql());
    await load(input);
  }, 90_000);
  afterAll(() => db?.close());

  it('stores names, arrays and NULLs as given', async () => {
    const { rows } = await db.query(`
      SELECT s.id, s.name_ja, s.municipality_code, l.operator_types
      FROM japan_rail.station s
      JOIN japan_rail.station_line sl ON sl.station_id = s.id
      JOIN japan_rail.line l ON l.id = sl.line_id
      ORDER BY s.id`);
    expect(rows).toEqual([
      { id: 's1', name_ja: "架空'駅", municipality_code: '01001', operator_types: [4, 5] },
      { id: 's2', name_ja: "架空'駅", municipality_code: null, operator_types: [4, 5] },
    ]);
  });

  it('answers a spatial query', async () => {
    const { rows } = await db.query(
      "SELECT s.id FROM japan_rail.station s, japan_rail.municipality m WHERE m.code = '01001' AND ST_Contains(m.border, s.geom)",
    );
    expect(rows).toEqual([{ id: 's1' }]);
  });

  it('replaces the data on a second load instead of adding to it', async () => {
    await load({ ...input, stations: [station('s1', 135.5, '01001')] });
    const { rows } = await db.query('SELECT count(*)::int AS n FROM japan_rail.station');
    expect(rows).toEqual([{ n: 1 }]);
  });

  it('refuses a station in a municipality that is not loaded', async () => {
    await expect(load({ ...input, stations: [station('s1', 135.5, '99999')] })).rejects.toThrow(
      /foreign key/,
    );
    await db.exec('ROLLBACK;');
  });
});

describe('sqlText', () => {
  it('quotes text and refuses NUL', () => {
    expect(sqlText("a'b")).toBe("'a''b'");
    expect(sqlText(null)).toBe('NULL');
    expect(() => sqlText('\0')).toThrow(/NUL/);
  });
});
