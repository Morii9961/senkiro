import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  bankTargetRad,
  buildSmoothTrack,
  type CarPose,
  ConsistKinematics,
  DEFAULT_CONSIST_LAYOUT,
  MAX_BANK_RAD,
} from '../src/index.ts';
import { allCityCorridors, rectsOverlap, sCurve, straightArcStraight } from './helpers.ts';

const BODY_HALF_LENGTH = 19.57 / 2;
const BODY_HALF_WIDTH = 2.95 / 2;

function footprint(car: CarPose) {
  const f = new Vector3(1, 0, 0).applyQuaternion(car.rigidQuaternion);
  const n = Math.hypot(f.x, f.z);
  return {
    cx: car.rigidPosition.x,
    cz: car.rigidPosition.z,
    ax: f.x / n,
    az: f.z / n,
    halfLength: BODY_HALF_LENGTH,
    halfWidth: BODY_HALF_WIDTH,
  };
}

describe('rigid 11-car bogie solve', () => {
  const track = buildSmoothTrack(sCurve(160, 0.9));
  const consist = new ConsistKinematics(track);

  it('uses the V3 layout: 11 cars, 20.0 m coupler pitch, 13.8 m bogie centres', () => {
    expect(DEFAULT_CONSIST_LAYOUT.carCount).toBe(11);
    expect(DEFAULT_CONSIST_LAYOUT.couplerPitchM).toBe(20.0);
    expect(DEFAULT_CONSIST_LAYOUT.bogieCentreDistanceM).toBe(13.8);
    expect(consist.cars).toHaveLength(11);
  });

  it('recovers a rounded Newton endpoint on a long straight without moving the pivot', () => {
    const line = buildSmoothTrack([
      { east: 0, north: 0, up: 0 },
      { east: 20000, north: 1, up: 0 },
    ]);
    const cars = new ConsistKinematics(line).solveRigid(16424);
    for (const car of cars) {
      const p = line.sample(car.rearBogieChainageM);
      expect(car.rearBogie.distanceTo(new Vector3(p.x, p.y, p.z))).toBe(0);
      expect(Math.abs(car.frontBogie.distanceTo(car.rearBogie) - 13.8)).toBeLessThan(1e-9);
    }
  });

  it('holds exact bogie spacing, drawbar length and on-track bogies through tight S-curves', () => {
    for (let head = 240; head < track.lengthM - 10; head += 3.7) {
      const cars = consist.solveRigid(head);
      for (const car of cars) {
        expect(Math.abs(car.frontBogie.distanceTo(car.rearBogie) - 13.8)).toBeLessThan(1e-9);
        const onTrack = track.sample(car.rearBogieChainageM);
        expect(car.rearBogie.distanceTo(new Vector3(onTrack.x, onTrack.y, onTrack.z))).toBe(0);
      }
      for (let i = 1; i < cars.length; i += 1) {
        const prev = cars[i - 1] as CarPose;
        const car = cars[i] as CarPose;
        expect(
          Math.abs(car.frontCouplerPivot.distanceTo(prev.rearCouplerPivot) - 2.0),
        ).toBeLessThan(1e-9);
        // Zero inter-car penetration: body footprints never overlap.
        expect(rectsOverlap(footprint(prev), footprint(car))).toBe(false);
      }
    }
  });

  it('spaces car centres exactly 20.0 m apart on straight track', () => {
    const straight = buildSmoothTrack([
      { east: 0, north: 0, up: 0 },
      { east: 800, north: 600, up: 0 },
    ]);
    const k = new ConsistKinematics(straight);
    const cars = k.solveRigid(500);
    expect((cars[0] as CarPose).frontBogieChainageM).toBeCloseTo(500 - 3.1, 9);
    for (let i = 1; i < cars.length; i += 1) {
      const d = (cars[i - 1] as CarPose).rigidPosition.distanceTo(
        (cars[i] as CarPose).rigidPosition,
      );
      expect(d).toBeCloseTo(20.0, 9);
    }
  });

  it('has zero drift: a long run equals a fresh absolute solve bit-for-bit', () => {
    const k = new ConsistKinematics(track);
    let s = 240;
    let v = 0;
    for (let i = 0; i < 3000; i += 1) {
      v = Math.min(22, v + 0.8 / 60);
      s += v / 60;
      if (s > track.lengthM - 20) {
        s = 240;
      }
      k.update({ headChainageM: s, speedMps: v, accelMps2: 0.8 }, 1 / 60);
    }
    const fresh = new ConsistKinematics(track).solveRigid(s);
    for (let i = 0; i < 11; i += 1) {
      const a = k.cars[i] as CarPose;
      const b = fresh[i] as CarPose;
      expect(a.rigidPosition.equals(b.rigidPosition)).toBe(true);
      expect(a.rigidQuaternion.equals(b.rigidQuaternion)).toBe(true);
    }
  });

  it('exposes bogie yaw relative to the body and a wheel spin angle', () => {
    const arc = buildSmoothTrack(straightArcStraight(200, Math.PI / 2, 300, 300));
    const k = new ConsistKinematics(arc);
    const lead = k.update(
      { headChainageM: 300 + 157, speedMps: 10, accelMps2: 0 },
      1 / 60,
    )[0] as CarPose;
    // In a left-hand curve the front bogie is turned left of the body, the rear one right.
    expect(lead.frontBogieYawRad).toBeGreaterThan(0);
    expect(lead.rearBogieYawRad).toBeLessThan(0);
    expect(lead.frontBogieYawRad).toBeCloseTo(6.9 / 200, 2);
    expect(lead.wheelSpinRad).toBeGreaterThanOrEqual(0);
    expect(lead.wheelSpinRad).toBeLessThan(2 * Math.PI);
  });
});

describe('every built-in city corridor carries a full consist', () => {
  it('solves 11 cars without overlap on Tokyo, Osaka and Sapporo corridors', () => {
    for (const { track } of allCityCorridors()) {
      const k = new ConsistKinematics(track);
      for (let head = 230; head < track.lengthM; head += 25) {
        const cars = k.solveRigid(head);
        for (let i = 1; i < cars.length; i += 1) {
          expect(
            rectsOverlap(footprint(cars[i - 1] as CarPose), footprint(cars[i] as CarPose)),
          ).toBe(false);
        }
      }
    }
  });
});

describe('dynamics: banking, pitch inertia and micro-shake', () => {
  const arcLeft = buildSmoothTrack(straightArcStraight(250, Math.PI / 2, 400, 400));
  const arcRight = buildSmoothTrack(straightArcStraight(250, -Math.PI / 2, 400, 400));
  const mid = 400 + 196;

  function settle(k: ConsistKinematics, head: number, v: number, a: number, seconds: number) {
    for (let i = 0; i < seconds * 60; i += 1) {
      k.update({ headChainageM: head, speedMps: v, accelMps2: a }, 1 / 60);
    }
    return k.cars[0] as CarPose;
  }

  it('soft-caps the centrifugal bank at ±2.06°', () => {
    expect(MAX_BANK_RAD).toBeCloseTo((2.06 * Math.PI) / 180, 15);
    for (const v of [5, 15, 30, 60]) {
      const b = bankTargetRad(v, 1 / 120, MAX_BANK_RAD);
      expect(b).toBeGreaterThan(0);
      expect(b).toBeLessThanOrEqual(MAX_BANK_RAD);
    }
    expect(bankTargetRad(0, 1 / 120, MAX_BANK_RAD)).toBe(0);
    expect(bankTargetRad(10, 0, MAX_BANK_RAD)).toBe(0);
  });

  it('leans into left and right curves and stays level on straights', () => {
    const left = settle(new ConsistKinematics(arcLeft), mid, 20, 0, 4);
    const right = settle(new ConsistKinematics(arcRight), mid, 20, 0, 4);
    expect(left.bankRad).toBeGreaterThan(0.9 * MAX_BANK_RAD);
    expect(right.bankRad).toBeLessThan(-0.9 * MAX_BANK_RAD);
    const lt = arcLeft.sample(mid - 10);
    const upL = new Vector3(0, 1, 0).applyQuaternion(left.quaternion);
    expect(upL.x * lt.lx + upL.z * lt.lz).toBeGreaterThan(0);
    const straight = settle(new ConsistKinematics(arcLeft), 300, 20, 0, 4);
    expect(Math.abs(straight.bankRad)).toBeLessThan(1e-6);
  });

  it('pitches nose-down under braking and nose-up under traction', () => {
    const braking = settle(new ConsistKinematics(arcLeft), 300, 15, -1, 3);
    const traction = settle(new ConsistKinematics(arcLeft), 300, 15, 0.8, 3);
    expect(braking.pitchRad).toBeLessThan(0);
    expect(traction.pitchRad).toBeGreaterThan(0);
    const nose = new Vector3(1, 0, 0).applyQuaternion(braking.quaternion);
    const rigidNose = new Vector3(1, 0, 0).applyQuaternion(braking.rigidQuaternion);
    expect(nose.y).toBeLessThan(rigidNose.y);
  });

  it('modulates three harmonics with speed and is absolutely still when stopped', () => {
    const k = new ConsistKinematics(arcLeft);
    let maxHeave = 0;
    for (let i = 0; i < 600; i += 1) {
      k.update({ headChainageM: 300 + i * 0.4, speedMps: 24, accelMps2: 0 }, 1 / 60);
      for (const car of k.cars) {
        maxHeave = Math.max(maxHeave, Math.abs(car.shake.heaveM));
      }
    }
    expect(maxHeave).toBeGreaterThan(0.001);
    expect(maxHeave).toBeLessThan(0.0035 + 0.0016 + 1e-9);
    // Stop on the curve and wait: everything must collapse onto the rigid pose, bit-exact.
    for (let i = 0; i < 60 * 12; i += 1) {
      k.update({ headChainageM: mid, speedMps: 0, accelMps2: 0 }, 1 / 60);
    }
    for (const car of k.cars) {
      expect(car.shake.heaveM).toBe(0);
      expect(car.shake.swayM).toBe(0);
      expect(car.shake.rollRad).toBe(0);
      expect(car.bankRad).toBe(0);
      expect(car.pitchRad).toBe(0);
      expect(car.position.equals(car.rigidPosition)).toBe(true);
    }
    const before = (k.cars[3] as CarPose).matrix.clone();
    k.update({ headChainageM: mid, speedMps: 0, accelMps2: 0 }, 1 / 60);
    expect((k.cars[3] as CarPose).matrix.equals(before)).toBe(true);
  });
});
