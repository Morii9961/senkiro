import type { StationLevel } from '@senkiro/contracts';
import { Matrix4, Quaternion, Vector3 } from 'three';

export type Point3 = readonly [x: number, y: number, z: number];
const UP = new Vector3(0, 1, 0);
const EXPLODE_GAP = 5;

export function storeyHeight(level: StationLevel | undefined, exploded: boolean) {
  return (level?.elevation ?? 0) + (exploded ? (level?.ordinal ?? 0) * EXPLODE_GAP : 0);
}

export function boxMatrix(at: Point3, size: Point3, yaw = 0) {
  return new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromAxisAngle(UP, yaw),
    new Vector3(...size),
  );
}

export function barMatrix(a: Point3, b: Point3, width: number, depth: number) {
  const start = new Vector3(...a);
  const forward = new Vector3(...b).sub(start);
  const length = forward.length();
  if (length < 0.01) {
    return null;
  }
  forward.divideScalar(length);
  const across = new Vector3(forward.z, 0, -forward.x);
  if (across.lengthSq() < 1e-8) {
    across.set(1, 0, 0);
  } else {
    across.normalize();
  }
  const normal = new Vector3().crossVectors(forward, across);
  return new Matrix4()
    .makeBasis(across, normal, forward)
    .scale(new Vector3(width, depth, length))
    .setPosition(start.addScaledVector(forward, length / 2));
}

export function stairTurn(a: Point3, b: Point3, kind: 'stairs' | 'escalator'): Point3 {
  const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const offset = run < 2 ? (kind === 'stairs' ? 2.25 : -2.25) : 0;
  return [(a[0] + b[0]) / 2 + offset, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + (offset ? 0.66 : 0)];
}
