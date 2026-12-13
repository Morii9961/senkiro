import { describe, expect, it } from 'vitest';

import evidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import {
  compilePhysicalTrack,
  compileShinjukuCorridor,
  createShinjukuCorridorStops,
  sampleTrack,
  TOKYO_CORRIDOR_FRAME,
  type TrackVertex,
  wgs84ToLocal,
} from '../src/index.ts';

const elevation = {
  kind: 'schematic',
  railTopElevationM: null,
  schematicElevationM: 38,
  basedOn: 'ground_dem',
} as const;
const v = (x: number, z = 0): TrackVertex => ({ x, z, elevation });
const geo = ([lon, lat]: readonly [number, number]): TrackVertex => {
  const point = wgs84ToLocal(
    { lon, lat },
    { heightKind: 'orthometric_tp', heightM: 38, geoidModelApplied: null },
  );
  return v(point.x, point.z);
};
const config = {
  physicalTrackId: 'fixture',
  direction: 'forward',
  frameId: TOKYO_CORRIDOR_FRAME.frameId,
  operatingKm: null,
};

describe('physical direction track', () => {
  it.each([
    [
      '169.01° Yoyogi',
      [
        [139.70024, 35.68926],
        [139.70004, 35.69167],
        [139.7006, 35.68995],
      ],
    ],
    [
      '177.44° Nakano start',
      [
        [139.70061, 35.68976],
        [139.70055, 35.68931],
        [139.7006, 35.68995],
      ],
    ],
    [
      '173.25° Nakano finish',
      [
        [139.66101, 35.70569],
        [139.66015, 35.70558],
        [139.66209, 35.70564],
      ],
    ],
  ] as const)('rejects %s from the archived Atlas geometry', (_label, points) => {
    expect(() =>
      compilePhysicalTrack({ ...config, sections: [{ vertices: points.map(geo) }] }),
    ).toThrow(/TOPOLOGY_HAIRPIN_REVERSAL/);
  });

  it('rejects a 180° folding trajectory including short intervening points', () => {
    expect(() =>
      compilePhysicalTrack({
        ...config,
        sections: [{ vertices: [v(-30), v(0), v(-0.2), v(-10)] }],
      }),
    ).toThrow(/TOPOLOGY_HAIRPIN_REVERSAL/);
  });

  it('rejects cross-region gaps, overshoots and unapproved long spans', () => {
    expect(() =>
      compilePhysicalTrack({
        ...config,
        sections: [{ vertices: [v(0), v(10)] }, { vertices: [v(10.025), v(30)] }],
      }),
    ).toThrow(/CROSS_REGION_DISCONNECTED/);
    expect(() =>
      compilePhysicalTrack({
        ...config,
        switchbackAllowed: true,
        sections: [{ vertices: [v(0), v(16), v(10)] }],
        stationApproaches: [
          { end: 'finish', limit: { x: 10, y: 38, z: 0 }, outward: { x: 1, z: 0 }, halfWidthM: 3 },
        ],
      }),
    ).toThrow(/STATION_OVERSHOOT_BACKTRACK/);
    expect(() =>
      compilePhysicalTrack({ ...config, sections: [{ vertices: [v(0), v(501)] }] }),
    ).toThrow(/SEGMENT_LONG_JUMP/);
  });

  it('preserves hard controls and calculates geometric chainage separately from operating km', () => {
    const { track, warnings } = compilePhysicalTrack({
      ...config,
      operatingKm: 0.15,
      sections: [
        {
          reversed: true,
          vertices: [v(100), v(30.04), { ...v(30.02), controlPoint: 'bridgehead' }, v(30), v(0)],
        },
      ],
    });
    expect(track.points.map(({ arcSM }) => arcSM)).toEqual([0, 30.02, 100]);
    expect(track.points[1]?.controlPoint).toBe('bridgehead');
    expect(sampleTrack(track, 30.02).position).toEqual({ x: 30.02, y: 38, z: 0 });
    expect(track.operatingKm).toBe(0.15);
    expect(warnings).toEqual(['ARC_OPERATING_KM_DIVERGENCE']);
  });

  it('builds the schematic CP-01 to CP-09 corridor and rejects the raw 166.3° centroid leg', () => {
    const { track, warnings } = compileShinjukuCorridor(evidence);
    expect(track.points).toHaveLength(9);
    expect(
      track.points.every(
        ({ elevation }) => elevation.kind === 'schematic' && elevation.railTopElevationM === null,
      ),
    ).toBe(true);
    expect(track.points[8]?.position).toMatchObject({
      x: geo([139.70035, 35.6901]).x,
      z: geo([139.70035, 35.6901]).z,
    });
    expect(track.orderedSegmentRefs[0]?.reversed).toBe(true);
    expect(warnings).toEqual([]);
    expect(() =>
      compilePhysicalTrack({
        ...config,
        physicalTrackId: track.physicalTrackId,
        sections: [
          {
            segmentId: 'sk:segment:kanto:jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo',
            vertices: [
              [139.70004, 35.69167],
              [139.70061, 35.68976],
            ].map(([lon, lat]) => geo([lon as number, lat as number])),
          },
        ],
      }),
    ).toThrow(/STATION_CENTROID_AS_TRACK/);
    const stops = createShinjukuCorridorStops(240, 1100);
    expect(stops.departure).toMatchObject({
      trackNumber: '2',
      openingSide: 'right',
      platformDoors: 'installed',
      doorSyncAllowed: false,
    });
    expect(stops.arrival).toMatchObject({
      trackNumber: '14',
      openingSide: 'left',
      platformDoors: 'none',
      arrivalFidelity: 'schematic',
      doorSyncAllowed: false,
    });
  });
});
