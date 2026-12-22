/** Shared-border simplification and point assignment on small synthetic areas. */
import { describe, expect, it } from 'vitest';
import {
  type AreaCandidate,
  decideArea,
  indexAreas,
  type LonLatPair,
  polygonLabelPoint,
  readKsjMunicipalities,
  simplifySharedBorders,
} from '../src/index.ts';
import { writeStoredZip } from './ksj-national-fixtures.ts';

/** A wavy border from (1,0) to (1,1). */
const border: LonLatPair[] = Array.from({ length: 21 }, (_, i) => [
  1 + (i % 2 === 0 ? 0 : 0.004) + (i === 10 ? 0.1 : 0),
  i / 20,
]);
const left: LonLatPair[] = [[0, 0], ...border, [0, 1], [0, 0]];
const right: LonLatPair[] = [[2, 0], [2, 1], ...[...border].reverse(), [2, 0]];
const lake: LonLatPair[] = [
  [0.2, 0.2],
  [0.2, 0.4],
  [0.4, 0.4],
  [0.4, 0.2],
  [0.2, 0.2],
];
const keys = (ring: readonly LonLatPair[] | undefined) =>
  (ring ?? []).filter(([x]) => x >= 0.9 && x <= 1.2).map(String);

describe('simplifySharedBorders', () => {
  it('gives both neighbours the same simplified border', () => {
    const [[a] = [], [b] = []] = simplifySharedBorders([[[left]], [[right]]], 0.01, 0);
    expect(keys(a?.[0]).length).toBeLessThan(border.length);
    expect(keys(a?.[0]).length).toBeGreaterThan(2);
    expect(new Set(keys(a?.[0]))).toEqual(new Set(keys(b?.[0])));
    for (const ring of [a?.[0], b?.[0]]) {
      expect(ring?.[0]).toEqual(ring?.[(ring?.length ?? 0) - 1]);
    }
  });

  it('keeps an enclave and the hole around it equal', () => {
    const [[outer] = [], [inner] = []] = simplifySharedBorders(
      [[[left, lake]], [[[...lake].reverse()]]],
      0.001,
      0,
    );
    expect(new Set((outer?.[1] ?? []).map(String))).toEqual(
      new Set((inner?.[0] ?? []).map(String)),
    );
  });

  it('drops small parts but never the last part of an area', () => {
    const islet: LonLatPair[] = [
      [5, 5],
      [5.001, 5],
      [5.001, 5.001],
      [5, 5.001],
      [5, 5],
    ];
    const [withIslet, onlyIslet] = simplifySharedBorders(
      [[[left], [islet]], [[islet]]],
      0.01,
      1e-3,
    );
    expect(withIslet).toHaveLength(1);
    expect(onlyIslet).toEqual([[islet]]);
  });
});

describe('municipality of a point', () => {
  const index = indexAreas(
    [
      { code: '01001', polygons: [[left, lake]] },
      { code: '01002', polygons: [[right]] },
    ],
    50,
  );

  it('finds the area, respects holes and measures the border', () => {
    expect(decideArea(index.candidates([0.6, 0.5]))).toEqual({ code: '01001', reason: null });
    expect(decideArea(index.candidates([1.5, 0.5]))).toEqual({ code: '01002', reason: null });
    expect(decideArea(index.candidates([0.3, 0.3]))).toEqual({ code: null, reason: 'outside' });
    expect(index.candidates([0.3, 0.3])).toEqual([]);
  });

  it('does not choose between two areas within the buffer', () => {
    const near = index.candidates([0.9999, 0]);
    expect(near.map((c) => c.code)).toEqual(['01001', '01002']);
    expect(decideArea(near)).toEqual({ code: null, reason: 'border' });
  });

  it('treats unowned land as no municipality', () => {
    const at = (code: string, inside: boolean): AreaCandidate => ({ code, inside, meters: 5 });
    expect(decideArea([at('13000', true), at('13109', false)]).reason).toBe('unowned-land');
    expect(decideArea([at('13000', false), at('13109', true)]).code).toBe('13109');
  });

  it('puts the label inside the polygon and outside its holes', () => {
    const [x, y] = polygonLabelPoint([left, lake]);
    expect(index.candidates([x, y])[0]?.inside).toBe(true);
  });
});

describe('readKsjMunicipalities', () => {
  const square = (x: number) => [
    [
      [x, 0],
      [x + 1, 0],
      [x + 1, 1],
      [x, 0],
    ],
  ];
  const props = (code: string, name: string, ward: string | null) => ({
    N03_001: '大阪府',
    N03_002: null,
    N03_003: null,
    N03_004: name,
    N03_005: ward,
    N03_007: code,
  });
  const zip = (features: object[]) =>
    writeStoredZip({
      'N03-20260101_27.geojson': JSON.stringify({ features }),
      'N03-20260101_27_prefecture.geojson': '{"features":[]}',
    });
  const feature = (properties: object, x: number) => ({
    properties,
    geometry: { type: 'Polygon', coordinates: square(x) },
  });

  it('joins the features of one code and sorts by code', () => {
    const { municipalities } = readKsjMunicipalities(
      zip([
        feature(props('27141', '堺市', '堺区'), 4),
        feature(props('27127', '大阪市', '北区'), 0),
        feature(props('27127', '大阪市', '北区'), 2),
      ]),
    );
    expect(municipalities.map((m) => [m.code, m.wardNameJa, m.polygons.length])).toEqual([
      ['27127', '北区', 2],
      ['27141', '堺区', 1],
    ]);
  });

  it('stops on a missing code or two names for one code', () => {
    expect(() => readKsjMunicipalities(zip([feature(props('', '大阪市', null), 0)]))).toThrow(
      /five-digit/,
    );
    expect(() =>
      readKsjMunicipalities(
        zip([
          feature(props('27127', '大阪市', '北区'), 0),
          feature(props('27127', '堺市', null), 2),
        ]),
      ),
    ).toThrow(/two names/);
  });
});
