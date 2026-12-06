import type { LonLat } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  extractLineTopologyFromKsj,
  type KsjRailroadSectionFeature,
  type KsjStationFeature,
  platformJoin,
} from '../src/ksj-reader.ts';

const platform: LonLat[] = [
  [135.0, 34.0],
  [135.001, 34.0],
  [135.002, 34.0],
];

describe('platformJoin', () => {
  it('walks from the platform middle vertex to the section end, both directions', () => {
    expect(platformJoin([platform], [135.002, 34.0])).toEqual([
      [135.001, 34.0],
      [135.002, 34.0],
    ]);
    expect(platformJoin([platform], [135.0, 34.0])).toEqual([
      [135.001, 34.0],
      [135.0, 34.0],
    ]);
  });

  it('returns null when no platform holds the endpoint (fallback snap stays as it is)', () => {
    expect(platformJoin([platform], [135.5, 34.5])).toBeNull();
  });
});

function station(name: string, code: string, pts: LonLat[]): KsjStationFeature {
  return {
    operatorName: 'Op',
    lineName: 'Line',
    stationName: name,
    stationCode: code,
    groupCode: code,
    geometryPoints: pts,
    midpoint: pts[Math.floor(pts.length / 2)] as LonLat,
  };
}

describe('extractLineTopologyFromKsj continuity', () => {
  it('two segments meeting at a platform share its middle vertex (no gap the length of the platform)', () => {
    const stations = [
      station('A', '1', [
        [135.0, 34.0],
        [135.002, 34.0],
      ]),
      station('B', '2', [
        [135.01, 34.0],
        [135.011, 34.0],
        [135.012, 34.0],
      ]),
      station('C', '3', [
        [135.02, 34.0],
        [135.022, 34.0],
      ]),
    ];
    const sections = [
      {
        operatorName: 'Op',
        lineName: 'Line',
        geometryPoints: [
          [135.002, 34.0],
          [135.01, 34.0],
        ],
      },
      {
        operatorName: 'Op',
        lineName: 'Line',
        geometryPoints: [
          [135.012, 34.0],
          [135.02, 34.0],
        ],
      },
    ] as unknown as KsjRailroadSectionFeature[];
    const topo = extractLineTopologyFromKsj(stations, sections);
    expect(topo.segments).toHaveLength(2);
    const ends = topo.segments.flatMap((seg) => [seg.geometry[0], seg.geometry.at(-1)]);
    const atB = ends.filter((pt) => pt?.[0] === 135.011);
    expect(atB).toHaveLength(2);
  });
});
