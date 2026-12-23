import { createCityFrame } from '@senkiro/city-3d-core';
import { buildSmoothTrack, DEFAULT_CONSIST_LAYOUT } from '@senkiro/world-3d-motion';
import { describe, expect, it } from 'vitest';
import { abreast, planBoardingDoors } from '../src/boarding-marks.ts';
import {
  distanceToPack,
  planSkirtBlocks,
  type SkirtTile,
  skirtGround,
} from '../src/horizon-skirt.ts';
import { planPlatforms, planStops } from '../src/platform-plan.ts';
import { alignmentControlPoints } from '../src/rail-alignment.ts';
import { trainLengthM } from '../src/train-run.ts';
import { alignment, CITY } from './helpers.ts';

const L_SHAPE: SkirtTile[] = [
  { minX: 0, minZ: 0, sizeM: 256, groundM: 20 },
  { minX: 256, minZ: 0, sizeM: 256, groundM: 30 },
  { minX: 0, minZ: 256, sizeM: 256, groundM: 24 },
];

describe('horizon skirt', () => {
  const blocks = planSkirtBlocks(L_SHAPE);

  it('never puts a block on the surveyed city', () => {
    expect(blocks.length).toBeGreaterThan(2000);
    expect(blocks.length).toBeLessThan(20_000);
    for (const b of blocks) {
      const half = Math.hypot(b.width, b.depth) / 2;
      expect(distanceToPack(L_SHAPE, b.x, b.z)).toBeGreaterThan(half * 0.55);
    }
    expect(distanceToPack(L_SHAPE, 300, 300)).toBeCloseTo(44, 6);
  });

  it('is the same on every visit', () => {
    expect(planSkirtBlocks(L_SHAPE)).toEqual(blocks);
  });

  it('stays below the ground next to it and levels out far away', () => {
    const ground = skirtGround(L_SHAPE);
    expect(ground(-30, 100)).toBeLessThan(24);
    expect(ground(-30, 100)).toBeGreaterThan(17);
    expect(ground(6000, 6000)).toBeCloseTo(24.667 - 1.2, 1);
  });
});

describe('boarding marks', () => {
  const a = alignment();
  const origin = createCityFrame(CITY).originJprcs;
  const tracks = new Map(
    a.tracks.map((t) => [t.trackId, buildSmoothTrack(alignmentControlPoints(t, origin))]),
  );
  const runs = planPlatforms(a, tracks, origin);
  const doors = planBoardingDoors({
    runs,
    tracks,
    services: new Map(a.tracks.map((t) => [t.trackId, t.service])),
    stops: new Map(
      a.tracks.map((t) => [t.trackId, planStops(a, t.trackId, trainLengthM(t.service.carCount))]),
    ),
    carPitchM: DEFAULT_CONSIST_LAYOUT.couplerPitchM,
    doorCentersM: [-7.2, -2.4, 2.4, 7.2],
  });

  it('finds the point of a track abreast of a place beside it', () => {
    const track = [...tracks.values()][0];
    const p = track?.sample(1234.5);
    if (!track || !p) {
      throw new Error('no track');
    }
    expect(abreast(track, p.x + p.lx * 5, p.z + p.lz * 5)).toBeCloseTo(1234.5, 1);
  });

  it('marks each door once per edge, at every station', () => {
    const seen = new Set<string>();
    for (const d of doors) {
      const key = `${d.run.platformId}:${d.ownEdge}:${d.car}-${d.door}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(Math.abs(d.bay.chainageM - d.chainageM)).toBeLessThanOrEqual(6);
      expect(d.car).toBeGreaterThanOrEqual(1);
      expect(d.car).toBeLessThanOrEqual(11);
    }
    for (const hub of ['shinjuku', 'yoyogi', 'harajuku', 'shibuya']) {
      const own = doors.filter((d) => d.run.anchorId === hub && d.ownEdge);
      expect(new Set(own.map((d) => d.car)).size, hub).toBeGreaterThanOrEqual(8);
    }
  });
});
