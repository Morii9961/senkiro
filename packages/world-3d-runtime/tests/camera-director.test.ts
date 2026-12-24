import { createCameraInput } from '@senkiro/world-3d-motion';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ChaseDirector, composeChase, Scenery, type SceneryProbe } from '../src/camera-director.ts';

/** A car heading east at the origin, on open ground at height zero. */
const CAR = new THREE.Matrix4();
const OPEN: SceneryProbe = {
  roofAt: () => null,
  solidAt: () => false,
  groundAt: () => -1,
  platformAt: () => null,
};
/** A long building from `fromZ` outwards on the right-hand side of the train. */
const wallOnTheRight = (fromZ: number): SceneryProbe => ({
  ...OPEN,
  roofAt: (_x, z) => (z > fromZ ? 40 : null),
  solidAt: (_x, y, z) => z > fromZ && y < 40,
});

const eyeOf = ({ yaw, pitch, distanceM }: ReturnType<typeof composeChase>) => ({
  x: Math.cos(pitch) * Math.cos(yaw) * distanceM,
  y: 2 + Math.sin(pitch) * distanceM,
  z: Math.cos(pitch) * Math.sin(yaw) * distanceM,
});

describe('chase view', () => {
  it('shows a flank and an end from low down on open track', () => {
    const pose = composeChase(CAR, new Scenery(OPEN));
    const offAxis = Math.min(Math.abs(pose.yaw), Math.PI - Math.abs(pose.yaw));
    expect(offAxis).toBeGreaterThan(0.35);
    expect(offAxis).toBeLessThan(1);
    expect(pose.pitch).toBeLessThan(0.3);
    expect(pose.distanceM).toBeGreaterThan(20);
  });

  it('stands on the open side, never inside the building', () => {
    const probe = wallOnTheRight(5);
    const eye = eyeOf(composeChase(CAR, new Scenery(probe)));
    expect(eye.z).toBeLessThan(5);
    expect(probe.solidAt(eye.x, eye.y, eye.z)).toBe(false);
  });

  it('comes closer rather than look through a canopy', () => {
    const probe: SceneryProbe = {
      ...OPEN,
      platformAt: (_x, z) => (Math.abs(z) > 1.6 ? 1.1 : null),
    };
    const scenery = new Scenery(probe);
    const eye = eyeOf(composeChase(CAR, scenery));
    expect(scenery.blockedAt(eye.x, eye.y, eye.z)).toBe(false);
  });

  it('leaves the camera alone once a person has turned it', () => {
    const director = new ChaseDirector();
    const input = createCameraInput();
    const scenery = new Scenery(OPEN);
    director.steer(input, CAR, scenery, 0.016);
    expect(input.rotateDx).not.toBe(0);
    input.rotateDx = 12;
    input.rotateDy = 0;
    input.wheelDelta = 0;
    director.steer(input, CAR, scenery, 0.016);
    expect(input.rotateDx).toBe(12);
    input.rotateDx = 0;
    director.steer(input, CAR, scenery, 5);
    expect(input.rotateDx).toBe(0);
  });
});

describe('window side', () => {
  it('rates the side without the wall as the more open one', () => {
    const scenery = new Scenery(wallOnTheRight(8));
    expect(scenery.sideOpenness(CAR, 'L')).toBe(1);
    expect(scenery.sideOpenness(CAR, 'R')).toBeLessThan(0.1);
  });
});
