import { createCityFrame, getBuiltinCityPack } from '@senkiro/city-3d-core';
import { buildSmoothTrack, ConsistKinematics, TrainDoorDriver } from '@senkiro/world-3d-motion';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CorridorEnvelope } from '../src/corridor-envelope.ts';
import { placeRiddenSegments } from '../src/footprint-layer.ts';
import { planPlatforms, planStops, TRAIN_HALF_WIDTH_M } from '../src/platform-plan.ts';
import {
  alignmentControlPoints,
  hubPlaces,
  parseRailAlignment,
  type RailAlignment,
} from '../src/rail-alignment.ts';
import { consistIndexOfCar, TrainRun, trainLengthM } from '../src/train-run.ts';
import { corridorHalfWidth } from '../src/world-scene.ts';
import { alignment, CITY, rawAlignment } from './helpers.ts';

const a = alignment();
const origin = createCityFrame(CITY).originJprcs;
const tracks = new Map(
  a.tracks.map((t) => [t.trackId, buildSmoothTrack(alignmentControlPoints(t, origin))]),
);
const runs = planPlatforms(a, tracks, origin);

describe('rail alignment', () => {
  it('keeps the mapped length and passes the four stations in order', () => {
    const inner = a.tracks.find((t) => t.trackId === 'yamanote-inner');
    expect(tracks.get('yamanote-inner')?.lengthM).toBeGreaterThan(4480);
    expect(tracks.get('yamanote-inner')?.lengthM).toBeLessThan(4520);
    expect(inner?.stops.map((s) => s.anchorId)).toEqual([
      'shinjuku',
      'yoyogi',
      'harajuku',
      'shibuya',
    ]);
    expect(inner?.stops.map((s) => s.stationCode)).toEqual(['JY17', 'JY18', 'JY19', 'JY20']);
  });

  it('puts every stop position within a station length of its anchor', () => {
    for (const t of a.tracks) {
      for (const s of t.stops) {
        expect(s.anchorDistanceM).toBeLessThan(320);
      }
    }
  });

  it.each([
    [
      'a track with one point',
      (d: RailAlignment) => ({ ...d, tracks: [{ ...d.tracks[0], points: [[0, 0, 0]] }] }),
    ],
    [
      'missing ground heights',
      (d: RailAlignment) => ({ ...d, tracks: [{ ...d.tracks[0], groundM: [] }] }),
    ],
    ['an unknown schema', (d: RailAlignment) => ({ ...d, schema: 'x' })],
  ])('refuses %s', (_name, change) => {
    expect(() => parseRailAlignment(change(rawAlignment() as RailAlignment), CITY)).toThrow(
      expect.objectContaining({ code: 'ALIGNMENT_INVALID' }),
    );
  });
});

describe('mapped Osaka loop', () => {
  const config = getBuiltinCityPack('osaka-loop-line');
  const loop = parseRailAlignment(rawAlignment(config.cityId), config);
  const local = createCityFrame(config).originJprcs;
  const rails = new Map(
    loop.tracks.map((t) => [t.trackId, buildSmoothTrack(alignmentControlPoints(t, local))]),
  );
  const platforms = planPlatforms(loop, rails, local);

  it.each([
    [728097835, 'osaka', 79.54, 72.4],
    [842117653, 'tennoji', 1856.06, 6159.46],
    [842117652, 'tennoji', 1740.02, 6150.32],
    [728098166, 'temma', 1592.42, -265.01],
  ] as const)('keeps platform %i at %s across the relation cut', (way, id, x, z) => {
    const run = platforms.find((r) => r.platformId === way);
    if (!run) {
      throw new Error('Missing mapped platform');
    }
    expect(run.anchorId).toBe(id);
    const track = rails.get(run.trackId);
    if (!track) {
      throw new Error('Missing mapped track');
    }
    // These positions are from the original cut. A stop can be near one end of its face.
    const spec = loop.tracks.find((t) => t.trackId === run.trackId);
    const stop = spec?.stops.find((s) => s.anchorId === id);
    const face = loop.platforms
      .find((p) => p.wayId === way)
      ?.faces.find((f) => f.trackId === run.trackId);
    if (!stop || !face) {
      throw new Error('Missing mapped stop or face');
    }
    const p = track.sample(stop.chainageM);
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.5);
    expect(run.fromM).toBeGreaterThanOrEqual(face.fromM);
    expect(run.toM).toBeLessThanOrEqual(face.toM);
    expect(stop.chainageM).toBeGreaterThanOrEqual(run.fromM);
    expect(stop.chainageM).toBeLessThanOrEqual(run.toM);
    for (const bay of run.bays) {
      const q = track.sample(bay.chainageM);
      expect(Math.hypot(q.x - x, q.z - z)).toBeLessThan(face.toM - face.fromM);
    }
  });

  it('keeps every platform bay closest to its own station', () => {
    const hubs = hubPlaces(config);
    for (const run of platforms) {
      const track = rails.get(run.trackId);
      if (!track) {
        throw new Error('Missing mapped track');
      }
      for (const bay of run.bays) {
        const p = track.sample(bay.chainageM);
        const nearest = hubs
          .map((h) => ({
            id: h.hubId,
            d: Math.hypot(h.scene[0] - p.x, h.scene[2] - p.z),
          }))
          .sort((a, b) => a.d - b.d)[0];
        expect(nearest?.id, String(run.platformId)).toBe(run.anchorId);
      }
    }
  });

  it.each(loop.tracks)('$trackId keeps the entire loop after jumping to the last stop', (t) => {
    const track = rails.get(t.trackId);
    if (!track) {
      throw new Error('Missing loop');
    }
    const stops = planStops(loop, t.trackId, 160);
    const run = new TrainRun({
      trackId: t.trackId,
      track,
      stops,
      doors: new TrainDoorDriver({ cars: [] }),
      carCount: 8,
    });
    expect(run.jumpTo(stops.at(-1)?.anchorId ?? '')).toBe(true);
    expect(run.telemetry().nextStationId).toBe(stops[0]?.anchorId);
    expect(run.framesAhead([1200])).toHaveLength(1);
    const hop = {
      fromAnchorId: stops.at(-1)?.anchorId ?? '',
      toAnchorId: stops[0]?.anchorId ?? '',
      rides: 1,
    };
    const spans = placeRiddenSegments(loop, [hop], rails);
    expect(spans.map((s) => s.trackId)).toEqual([t.trackId]);
    expect(spans[0]?.toM).toBeGreaterThan(track.lengthM);
  });

  it.each(loop.tracks)('$trackId closes and gives each of the 19 stations its own stop', (t) => {
    const rail = rails.get(t.trackId);
    expect(rail?.closed).toBe(true);
    expect(rail?.sample(rail.lengthM)).toEqual(rail?.sample(0));
    const length = trainLengthM(t.service.carCount, t.service.carLengthM);
    const stops = planStops(loop, t.trackId, length);
    expect(stops).toHaveLength(19);
    expect(new Set(stops.map((s) => s.anchorId))).toEqual(
      new Set(config.stationHeroAnchors.map((h) => h.anchorId)),
    );
    for (const [i, stop] of stops.entries()) {
      const at = t.stops[i]?.chainageM ?? NaN;
      expect(stop.headChainageM).toBeGreaterThan(stops[i - 1]?.headChainageM ?? 0);
      expect(Math.abs(stop.headChainageM - length / 2 - at), stop.anchorId).toBeLessThan(100);
    }
  });
});

describe('platforms and stops', () => {
  it('finds platforms at all four stations and never overlaps two bays', () => {
    expect(new Set(runs.map((r) => r.anchorId))).toEqual(
      new Set(['shinjuku', 'yoyogi', 'harajuku', 'shibuya']),
    );
    const at = runs.flatMap((r) =>
      r.bays.map((b) => {
        const p = tracks.get(r.trackId)?.sample(b.chainageM);
        const k = (r.side === 'left' ? 1 : -1) * (b.edgeM + b.widthM / 2);
        return { x: (p?.x ?? 0) + (p?.lx ?? 0) * k, z: (p?.z ?? 0) + (p?.lz ?? 0) * k };
      }),
    );
    for (let i = 0; i < at.length; i += 1) {
      for (let j = i + 1; j < at.length; j += 1) {
        const [p, q] = [at[i], at[j]];
        expect(Math.hypot((p?.x ?? 0) - (q?.x ?? 0), (p?.z ?? 0) - (q?.z ?? 0))).toBeGreaterThan(
          7.9,
        );
      }
    }
  });

  it('stops the whole train beside the platform, doors on the mapped side', () => {
    const length = trainLengthM(11);
    const stops = planStops(a, 'yamanote-inner', length);
    expect(length).toBeCloseTo(220, 0);
    expect(stops.map((s) => s.doorSide)).toEqual(['L', 'L', 'R', 'R']);
    expect(stops.map((s) => s.trackRef)).toEqual(['14', '2', '1', '2']);
    for (const s of stops) {
      expect(s.headChainageM - length).toBeGreaterThan(s.platformFromM - 12);
      expect(s.headChainageM).toBeLessThan(s.platformToM + 12);
    }
  });

  it('keeps every train clear of both edges of every platform', () => {
    const inverse = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const gaps = new Map<string, number>();
    for (const [trackId, track] of tracks) {
      const train = new ConsistKinematics(track, { carCount: 11 });
      const edges = runs.flatMap((run) =>
        run.bays.flatMap((bay) => {
          const p = tracks.get(run.trackId)?.sample(bay.chainageM);
          return p
            ? [bay.edgeM, bay.edgeM + bay.widthM].flatMap((offset) =>
                [-6, -3, 0, 3, 6].map((u) => {
                  const k = (run.side === 'left' ? 1 : -1) * offset;
                  const at = new THREE.Vector3(
                    p.x + p.lx * k + p.hx * u,
                    p.y,
                    p.z + p.lz * k + p.hz * u,
                  );
                  return { at, key: `${run.anchorId} ${trackId}` };
                }),
              )
            : [];
        }),
      );
      for (let head = 221; head < track.lengthM - 1; head += 4) {
        train.update({ headChainageM: head, speedMps: 0, accelMps2: 0 }, 0);
        // The lead car sweeps the whole line; the tail car leads the other way round.
        for (const i of [0, 10]) {
          const car = train.cars[i] as (typeof train.cars)[number];
          inverse.copy(car.matrix).invert();
          for (const { at, key } of edges) {
            if (at.distanceToSquared(car.position) < 180) {
              v.copy(at).applyMatrix4(inverse);
              if (Math.abs(v.x) <= 9.8) {
                const gap = Math.abs(v.z) - TRAIN_HALF_WIDTH_M;
                gaps.set(key, Math.min(gap, gaps.get(key) ?? 9));
              }
            }
          }
        }
      }
    }
    expect(gaps.size).toBeGreaterThanOrEqual(8);
    for (const [key, gap] of gaps) {
      expect(gap, key).toBeGreaterThan(0.055);
    }
    for (const bay of runs.flatMap((r) => r.bays)) {
      expect(bay.edgeM).toBeLessThan(1.85);
    }
  }, 30_000);

  it('maps painted car numbers to places in the train, both ways round', () => {
    expect(consistIndexOfCar(11, 11, 11)).toBe(0);
    expect(consistIndexOfCar(1, 11, 11)).toBe(10);
    expect(consistIndexOfCar(1, 1, 11)).toBe(0);
  });
});

describe('corridor envelope', () => {
  const envelope = new CorridorEnvelope(
    a.tracks.map((t) => ({ track: tracks.get(t.trackId) as never, spans: [] })),
  );

  it('covers the track and stops beside it', () => {
    const p = tracks.get('yamanote-inner')?.sample(1500);
    expect(p).toBeDefined();
    if (p) {
      expect(envelope.contains(p.x, p.z)).toBe(true);
      expect(envelope.contains(p.x + p.lx * 60, p.z + p.lz * 60)).toBe(false);
      expect(envelope.at(p.x, p.z)?.railY).toBeCloseTo(p.y, 1);
    }
  });

  it('widens to the far platform edge only along a platform', () => {
    const run = runs.find((r) => r.trackId === 'yamanote-inner');
    if (run) {
      const s = (run.fromM + run.toM) / 2;
      expect(corridorHalfWidth(runs, run.trackId, run.side, s)).toBeGreaterThan(5);
      expect(corridorHalfWidth(runs, run.trackId, run.side, run.toM + 80)).toBeLessThan(3);
    }
  });
});

describe('footprints', () => {
  it('draws only what was ridden, in the direction it was ridden', () => {
    expect(placeRiddenSegments(a, [])).toEqual([]);
    expect(
      placeRiddenSegments(a, [{ fromAnchorId: 'shinjuku', toAnchorId: 'nowhere', rides: 3 }]),
    ).toEqual([]);
    expect(
      placeRiddenSegments(a, [{ fromAnchorId: 'shinjuku', toAnchorId: 'shibuya', rides: 0 }]),
    ).toEqual([]);
    const south = placeRiddenSegments(a, [
      { fromAnchorId: 'shinjuku', toAnchorId: 'shibuya', rides: 2 },
    ]);
    const north = placeRiddenSegments(a, [
      { fromAnchorId: 'shibuya', toAnchorId: 'shinjuku', rides: 1 },
    ]);
    expect(south.map((s) => s.trackId)).toEqual(['yamanote-inner']);
    expect(north.map((s) => s.trackId)).toEqual(['yamanote-outer']);
  });
});
