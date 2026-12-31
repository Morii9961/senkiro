import { readFileSync } from 'node:fs';
import { GpuResourceRegistry, isZeroGpuResourceCounts } from '@senkiro/world-3d-renderer';
import { describe, expect, it } from 'vitest';
import type { RailAlignment } from '../src/rail-alignment.ts';
import { buildWorld, GlbSkeletonSource, packsInstalled, rawAlignment } from './helpers.ts';

const loop = 'osaka-loop-line';
const files = [
  'lead',
  'mid-pantograph-spare',
  'mid',
  'mid-women',
  'mid-pantograph',
  'mid',
  'mid',
  'lead-rear',
];

it.each([loop, 'osaka-umeda-loop'])('%s keeps the source services and the LS21 formation', (id) => {
  const alignment = rawAlignment(id) as RailAlignment;
  const job = JSON.parse(
    readFileSync(new URL(`../scripts/jobs/${id}.json`, import.meta.url), 'utf8'),
  ) as RailAlignment;
  expect(job.stationHalls).toEqual(['osaka']);
  expect(alignment.stationHalls).toEqual(job.stationHalls);
  expect(alignment.tracks.map((t) => t.service)).toEqual(job.tracks.map((t) => t.service));
  expect(alignment.tracks.map((t) => t.service.headCarNumber)).toEqual([1, 8]);
  for (const { service } of alignment.tracks) {
    expect(service).toMatchObject({
      carCount: 8,
      carLengthM: 20,
      fleetPack: { series: 'jr-west-323' },
    });
  }
});

describe.skipIf(!packsInstalled(loop, 'p4-station-kit', 'p4-fleet', 'p4-fleet-lod'))('LS21', () => {
  it.each([false, true])(
    'runs from Osaka back to Osaka with outer=%s',
    { timeout: 60000 },
    async (outer) => {
      const registry = new GpuResourceRegistry();
      const { world, free } = await buildWorld(registry, new GlbSkeletonSource(), 150, loop, outer);
      try {
        const { train, run } = world;
        if (!train) {
          throw new Error('Missing 323');
        }
        const order = [1, 2, 3, 4, 5, 6, 7, 8];
        if (outer) {
          order.reverse();
        }
        expect(train.cars.map((c) => c.number)).toEqual(order);
        expect(train.cars.map((c) => c.plan.file)).toEqual(order.map((n) => files[n - 1]));
        expect(train.cars.map((c) => c.flipped)).toEqual(
          order.map((n) => (outer ? n !== 8 : n === 8)),
        );
        expect(train.boardingCentersX.map((x) => Number(x.toFixed(2)))).toEqual([7.06, 0, -7.06]);
        expect(train.cars.every((c) => c.rests.length === 12)).toBe(true);
        expect(run.jumpTo('osaka')).toBe(true);
        expect(run.telemetry().nextStationId).toBe(outer ? 'temma' : 'fukushima');
        const visits: string[] = [];
        const cars = run.kinematics.cars;
        const last = cars.map((c) => c.position.clone());
        let step = 0;
        let couplerError = 0;
        let gap = Infinity;
        let previous = '';
        let lastSample = run.telemetry();
        let cuts = 0;
        for (let tick = 0; tick < 30000; tick++) {
          run.update(0.1);
          const t = run.telemetry();
          if (t.chainageM < lastSample.chainageM) {
            // A reversal in motion must use the same upcoming station on either side of zero.
            const next = outer ? 'temma' : 'tennoji';
            for (const sample of [lastSample, t]) {
              expect(sample.currentStationId).toBeNull();
              expect(sample.nextStationId).toBe(next);
            }
            cuts++;
          }
          lastSample = t;
          for (const [i, c] of cars.entries()) {
            const prev = last[i];
            if (prev) {
              step = Math.max(step, prev.distanceTo(c.position));
              prev.copy(c.position);
            }
            const ahead = cars[i - 1];
            if (ahead) {
              // A separating axis along the car, using the longer cab body for all eight cars.
              const a = c.matrix.elements;
              const b = ahead.matrix.elements;
              const along =
                (ahead.position.x - c.position.x) * a[0] + (ahead.position.z - c.position.z) * a[2];
              const overhang = 1.475 * Math.abs(a[0] * b[8] + a[2] * b[10]);
              gap = Math.min(gap, along - 19.57 - overhang);
              couplerError = Math.max(
                couplerError,
                Math.abs(ahead.rearCouplerPivot.distanceTo(c.frontCouplerPivot) - 2),
              );
            }
          }
          if (t.phase !== 'dwell') {
            if (t.doorsLeft !== 'closed' || t.doorsRight !== 'closed') {
              throw new Error('Moving with open doors');
            }
            continue;
          }
          const stop = run.currentStop;
          if (!stop || previous === stop.anchorId || (t.dwellRemainingS ?? 28) > 20) {
            continue;
          }
          const id = stop.anchorId;
          previous = id;
          visits.push(id);
          expect(t.chainageM).toBeCloseTo(stop.headChainageM, 3);
          expect(t.speedKmh).toBe(0);
          const unknown = !outer && id === 'taisho';
          expect(stop.doorSide === null, id).toBe(unknown);
          const short = id === 'teradacho' || (!outer && id === 'fukushima');
          let leaves = 0;
          for (const car of train.cars) {
            const pose = cars[car.index];
            if (!pose) {
              throw new Error('Missing pose');
            }
            const mid = (pose.frontBogieChainageM + pose.rearBogieChainageM) / 2;
            for (const { name } of car.rests) {
              const dx = train.leafOffset(car.index, name, run.doorClockS, stop, mid);
              if (!dx) {
                continue;
              }
              const right = name.startsWith('door_R') !== car.flipped;
              expect(stop.doorSide, id).toBe(right ? 'R' : 'L');
              expect(Math.abs(dx)).toBeCloseTo(0.65);
              leaves++;
            }
          }
          expect(leaves, id).toBe(unknown ? 0 : short ? 44 : 48);
          if (visits.length === 20) {
            break;
          }
        }
        const ids = run.stops.map((s) => s.anchorId);
        const start = ids.indexOf('osaka');
        expect(visits).toEqual([...ids.slice(start), ...ids.slice(0, start + 1)]);
        expect(cuts).toBe(1);
        expect(step).toBeLessThan(2.5);
        expect(gap).toBeGreaterThan(0);
        expect(couplerError).toBeLessThan(0.001);
        if (!outer) {
          run.jumpTo('taisho');
          expect(run.telemetry()).toMatchObject({ doorsLeft: 'closed', doorsRight: 'closed' });
        }
      } finally {
        free();
      }
      expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
    },
  );
});
