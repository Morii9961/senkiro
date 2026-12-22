/** National station catalogue: ID rules, grouping and the checks on prior IDs (synthetic data). */
import { describe, expect, it } from 'vitest';
import {
  buildNationalStations,
  type KsjNationalStationFeature,
  type PriorStation,
  polylineMidpoint,
  readKsjNationalStations,
  representativePoint,
} from '../src/index.ts';
import { writeStoredZip } from './ksj-national-fixtures.ts';

const feature = (
  stationCode: string,
  groupCode: string,
  stationName: string,
  operatorName: string,
  lineName: string,
  lon = 135,
): KsjNationalStationFeature => ({
  railwayType: '12',
  operatorType: '4',
  lineName,
  operatorName,
  stationName,
  stationCode,
  groupCode,
  coordinates: [
    [lon, 35],
    [lon + 0.001, 35],
  ],
});

const FEATURES = [
  feature('000003', '000002', '中央', '甲電鉄', '本線'),
  feature('000002', '000002', '中央', '甲電鉄', '支線'),
  feature('000004', '000002', '中央', '乙電鉄', '乙線'),
  feature('000009', '000009', '中央', '甲電鉄', '本線', 136),
];

const prior = (over: Partial<PriorStation> = {}): PriorStation => ({
  id: 'sk:station:kansai:ko-chuo',
  catalog: 'kansai',
  nameJa: '中央駅',
  operatorName: '甲電鉄',
  stationCodes: ['000003'],
  coordinates: [135, 35],
  ...over,
});

describe('buildNationalStations', () => {
  it('makes one station per operator and group, named by the lowest code', () => {
    const { stations, groupCount } = buildNationalStations(FEATURES);
    expect(stations.map((s) => [s.id, s.stationCodes, s.operatorName])).toEqual([
      ['sk:station:jp:ksj-000002', ['000002', '000003'], '甲電鉄'],
      ['sk:station:jp:ksj-000004', ['000004'], '乙電鉄'],
      ['sk:station:jp:ksj-000009', ['000009'], '甲電鉄'],
    ]);
    expect(groupCount).toBe(2);
  });

  it('does not depend on the order of the source records', () => {
    expect(buildNationalStations([...FEATURES].reverse(), [prior()])).toEqual(
      buildNationalStations(FEATURES, [prior()]),
    );
  });

  it('keeps a prior ID for the whole operator and group, not for a namesake elsewhere', () => {
    const { stations, priorMatches } = buildNationalStations(FEATURES, [prior()]);
    expect(stations.find((s) => s.id === 'sk:station:kansai:ko-chuo')?.stationCodes).toEqual([
      '000002',
      '000003',
    ]);
    expect(stations.some((s) => s.id === 'sk:station:jp:ksj-000009')).toBe(true);
    expect(priorMatches[0]?.status).toBe('matched');
  });

  it.each([
    ['name', prior({ nameJa: '別駅' }), ['name']],
    ['operator', prior({ operatorName: '乙電鉄' }), ['operator']],
    ['distance', prior({ coordinates: [135.1, 35] }), ['distance']],
    ['missing code', prior({ stationCodes: ['999999'] }), ['code-missing', 'distance']],
    ['no code', prior({ stationCodes: [] }), ['code-missing', 'distance']],
  ])('reports a failed %s check as unmatched and never reuses the ID', (_, station, failing) => {
    const { stations, priorMatches } = buildNationalStations(FEATURES, [station]);
    expect(priorMatches[0]?.status).toBe('unmatched');
    expect(priorMatches[0]?.failingChecks).toEqual(failing);
    expect(stations.some((s) => s.id === station.id)).toBe(false);
    expect(stations).toHaveLength(3);
  });

  it('refuses both prior stations when they claim the same code', () => {
    const { priorMatches } = buildNationalStations(FEATURES, [
      prior(),
      prior({ id: 'sk:station:kansai:ko-chuo-2' }),
    ]);
    expect(priorMatches.map((m) => [m.status, m.failingChecks])).toEqual([
      ['unmatched', ['code-shared']],
      ['unmatched', ['code-shared']],
    ]);
  });

  it('accepts a reviewed match only while exactly the reviewed checks fail', () => {
    const station = prior({ nameJa: 'ちゅうおう' });
    const review = { id: station.id, failingChecks: ['name'] as const, reason: 'spelling' };
    expect(buildNationalStations(FEATURES, [station], [review]).priorMatches[0]?.status).toBe(
      'matched-reviewed',
    );
    expect(() => buildNationalStations(FEATURES, [prior()], [review])).toThrow(/reviewed for/);
    expect(() => buildNationalStations(FEATURES, [], [review])).toThrow(/without a prior/);
  });

  it('divides one group between two prior stations by code', () => {
    const { stations } = buildNationalStations(FEATURES, [
      prior({ stationCodes: ['000002'], id: 'sk:station:kansai:a' }),
      prior({ stationCodes: ['000003'], id: 'sk:station:kansai:b' }),
    ]);
    expect(stations.slice(0, 2).map((s) => [s.id, s.stationCodes])).toEqual([
      ['sk:station:kansai:a', ['000002']],
      ['sk:station:kansai:b', ['000003']],
    ]);
  });
});

describe('platform points', () => {
  it('takes the point halfway along the line, not the middle vertex', () => {
    const [lon, lat] = polylineMidpoint([
      [135, 35],
      [135.001, 35],
      [135.01, 35],
    ]);
    expect(lon).toBeCloseTo(135.005, 6);
    expect(lat).toBe(35);
  });

  it('stays on a platform when the platforms lie apart', () => {
    const at = (lon: number) => ({
      stationCode: String(lon),
      coordinates: [
        [lon, 35],
        [lon, 35],
      ] as [number, number][],
    });
    expect(representativePoint([at(135), at(135.001), at(135.01)])).toEqual([135.001, 35]);
  });
});

describe('readKsjNationalStations', () => {
  const zip = (properties: Record<string, string | null>) =>
    writeStoredZip({
      'N02-25_GML/UTF-8/N02-25_Station.geojson': JSON.stringify({
        features: [
          {
            properties,
            geometry: {
              type: 'LineString',
              coordinates: [
                [141, 45],
                [141.001, 45],
              ],
            },
          },
        ],
      }),
    });
  const complete = {
    N02_001: '11',
    N02_002: '2',
    N02_003: '宗谷線',
    N02_004: '北海道旅客鉄道',
    N02_005: '稚内',
    N02_005c: '000001',
    N02_005g: '000001',
  };

  it('keeps every attribute of the record', () => {
    expect(readKsjNationalStations(zip(complete)).features[0]).toEqual({
      railwayType: '11',
      operatorType: '2',
      lineName: '宗谷線',
      operatorName: '北海道旅客鉄道',
      stationName: '稚内',
      stationCode: '000001',
      groupCode: '000001',
      coordinates: [
        [141, 45],
        [141.001, 45],
      ],
    });
  });

  it('stops on a blank key field instead of guessing', () => {
    expect(() => readKsjNationalStations(zip({ ...complete, N02_005c: null }))).toThrow(
      /N02_005c is blank/,
    );
  });
});
