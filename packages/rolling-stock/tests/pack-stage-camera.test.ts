import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  type CarShape,
  EXTERIOR_FOV,
  exteriorPose,
  interiorPose,
  interiorStart,
  keepOutside,
  swing,
  turnInterior,
  walkInterior,
} from '../src/pack-stage/camera.ts';
import type { ExteriorAngle, InteriorSpot } from '../src/pack-stage/types.ts';

const car: CarShape = {
  lengthM: 19.57,
  widthM: 2.95,
  topM: 4.2,
  gaugeM: 1.067,
  bogieCentersM: [6.8, -6.8],
};

const aisle: InteriorSpot = {
  id: 'saloon',
  label: { 'zh-CN': '客室', ja: '客室', en: 'Saloon' },
  eye: [6.6, 2.62, 0.05],
  look: [-4, 2.1, 0],
  lensMm: 20,
  walkX: [-9.7, 7.2],
  ceilingY: 3.3,
};

function insideBody({ x, y, z }: Vector3): boolean {
  return Math.abs(x) < car.lengthM / 2 && y < car.topM && Math.abs(z) < car.widthM / 2;
}

describe('exterior camera', () => {
  it.each(['quarter', 'side', 'rear', 'roof'] as ExteriorAngle[])(
    'keeps the whole car in the picture: %s',
    (angle) => {
      for (const aspect of [16 / 9, 4 / 3, 0.7]) {
        const camera = new PerspectiveCamera(EXTERIOR_FOV, aspect, 0.3, 400);
        const pose = exteriorPose(car, angle, aspect);
        camera.position.copy(pose.position);
        camera.lookAt(pose.target);
        camera.updateMatrixWorld();
        for (const x of [-1, 1]) {
          for (const y of [0, car.topM]) {
            for (const z of [-1, 1]) {
              const seen = new Vector3((x * car.lengthM) / 2, y, (z * car.widthM) / 2).project(
                camera,
              );
              expect(Math.abs(seen.x)).toBeLessThan(0.97);
              expect(Math.abs(seen.y)).toBeLessThan(0.97);
            }
          }
        }
      }
    },
  );

  it('never leaves the eye in the car or under the floor', () => {
    for (let i = 0; i < 400; i += 1) {
      const target = new Vector3(6.8, 0.62, 1.2);
      const direction = new Vector3(Math.sin(i), Math.cos(i * 1.7) * 0.8, Math.cos(i)).normalize();
      const eye = keepOutside(
        target.clone().addScaledVector(direction, 0.3 + (i % 40) / 5),
        target,
        car,
      );
      expect(insideBody(eye)).toBe(false);
      expect(eye.y).toBeGreaterThan(0.1);
    }
  });

  it('swings around the car between two angles', () => {
    const from = exteriorPose(car, 'quarter', 16 / 9);
    const to = exteriorPose(car, 'rear', 16 / 9);
    expect(swing(from, to, 0).position.distanceTo(from.position)).toBeLessThan(1e-6);
    expect(swing(from, to, 1).position.distanceTo(to.position)).toBeLessThan(1e-6);
    for (let t = 0; t <= 1; t += 0.05) {
      expect(insideBody(swing(from, to, t).position)).toBe(false);
    }
  });
});

describe('interior camera', () => {
  it('starts at the measured eye and looks where the picture was taken', () => {
    const pose = interiorPose(interiorStart(aisle, 16 / 9), aisle);
    expect(pose.position.toArray()).toEqual([6.6, 2.62, 0.05]);
    const wanted = new Vector3(...aisle.look).sub(pose.position).normalize();
    expect(pose.target.clone().sub(pose.position).normalize().distanceTo(wanted)).toBeLessThan(
      1e-6,
    );
  });

  it('walks the way it looks and stops at the ends of the measured aisle', () => {
    let look = interiorStart(aisle, 16 / 9);
    look = walkInterior(look, aisle, 1);
    expect(look.x).toBeCloseTo(5.6);
    look = walkInterior(look, aisle, 100);
    expect(look.x).toBe(-9.7);
    look = walkInterior(turnInterior(look, Math.PI, 0), aisle, 100);
    expect(look.x).toBe(7.2);
    const { position } = interiorPose(look, aisle);
    expect([position.y, position.z]).toEqual([2.62, 0.05]);
  });

  it('stays where it is in a cab, and never tips over', () => {
    const cab = { ...aisle, walkX: null, ceilingY: 3.3 };
    const look = interiorStart(cab, 16 / 9);
    expect(walkInterior(look, cab, 3)).toBe(look);
    expect(turnInterior(look, 0, 99).pitch).toBeLessThan(Math.PI / 2);
    expect(turnInterior(look, 0, -99).pitch).toBeGreaterThan(-Math.PI / 2);
  });
});
