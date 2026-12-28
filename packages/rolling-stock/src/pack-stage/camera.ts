import { MathUtils, Vector3 } from 'three';
import type { ExteriorAngle, InteriorSpot, PackStageCar } from './types.ts';

export type CarShape = Pick<
  PackStageCar,
  'lengthM' | 'widthM' | 'topM' | 'gaugeM' | 'bogieCentersM'
>;

export interface CameraPose {
  readonly position: Vector3;
  readonly target: Vector3;
}

export const EXTERIOR_FOV = 26;
/** The eye stays at least this far from the body, and this high above the floor. */
const BODY_MARGIN_M = 0.5;
const FLOOR_MARGIN_M = 0.18;
export const MAX_DISTANCE_M = 90;

const DIRECTIONS: Readonly<Record<ExteriorAngle, Vector3>> = {
  quarter: new Vector3(0.85, 0.16, 0.5).normalize(),
  side: new Vector3(0, 0.07, 1).normalize(),
  rear: new Vector3(-0.85, 0.16, 0.5).normalize(),
  roof: new Vector3(0.46, 0.72, 0.52).normalize(),
  bogie: new Vector3(0.36, 0.12, 0.92).normalize(),
};

/**
 * Exterior camera from the measurements in the manifest alone, so that the preview and the
 * original are seen from exactly the same place.
 */
export function exteriorPose(car: CarShape, angle: ExteriorAngle, aspect: number): CameraPose {
  const direction = DIRECTIONS[angle];
  const tanV = Math.tan(MathUtils.degToRad(EXTERIOR_FOV) / 2);
  const tanH = tanV * Math.max(0.4, aspect);
  const halfWidth = car.widthM / 2;
  if (angle === 'bogie') {
    const target = new Vector3(Math.max(0, ...car.bogieCentersM), 0.62, halfWidth * 0.8);
    const distance = Math.max(2.1 / tanH, 1.05 / tanV);
    return { target, position: target.clone().addScaledVector(direction, distance) };
  }
  const target = new Vector3(0, car.topM / 2, 0);
  const forward = direction.clone().negate();
  const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize();
  const up = new Vector3().crossVectors(right, forward);
  const corners = [-car.lengthM / 2, car.lengthM / 2].flatMap((x) =>
    [0, car.topM].flatMap((y) => [-halfWidth, halfWidth].map((z) => new Vector3(x, y, z))),
  );
  let distance = 0;
  // Perspective makes the near end larger; aim at the middle of the picture, not of the car.
  for (let pass = 0; pass < 6; pass += 1) {
    const seen = corners.map((corner) => {
      const c = corner.clone().sub(target);
      return { across: c.dot(right), high: c.dot(up), near: c.dot(direction) };
    });
    distance = Math.max(
      ...seen.map((c) => c.near + Math.abs(c.across) / (tanH * 0.88)),
      ...seen.map((c) => c.near + Math.abs(c.high) / (tanV * 0.74)),
    );
    const middle = (values: readonly number[]) => (Math.min(...values) + Math.max(...values)) / 2;
    const x = middle(seen.map((c) => c.across / (distance - c.near)));
    const y = middle(seen.map((c) => c.high / (distance - c.near)));
    target.addScaledVector(right, x * distance).addScaledVector(up, y * distance);
  }
  return { target, position: target.clone().addScaledVector(direction, distance) };
}

/** Moves an eye that ended up in the car or under the floor back out, away from `target`. */
export function keepOutside(position: Vector3, target: Vector3, car: CarShape): Vector3 {
  const limit = [
    car.lengthM / 2 + BODY_MARGIN_M,
    car.topM + BODY_MARGIN_M,
    car.widthM / 2 + BODY_MARGIN_M,
  ] as const;
  const inside =
    Math.abs(position.x) < limit[0] && position.y < limit[1] && Math.abs(position.z) < limit[2];
  if (inside) {
    const ray = position.clone().sub(target);
    if (ray.lengthSq() < 1e-6) {
      ray.set(0, 0, 1);
    }
    ray.normalize();
    // Distance along the ray to the first face it leaves the box through.
    const exits = [
      ray.x === 0 ? Infinity : (Math.sign(ray.x) * limit[0] - target.x) / ray.x,
      ray.y <= 0 ? Infinity : (limit[1] - target.y) / ray.y,
      ray.z === 0 ? Infinity : (Math.sign(ray.z) * limit[2] - target.z) / ray.z,
    ].filter((d) => d > 0);
    position.copy(target).addScaledVector(ray, Math.min(...exits, MAX_DISTANCE_M));
  }
  position.y = Math.max(FLOOR_MARGIN_M, position.y);
  return position;
}

/** A pose between two exterior ones that swings around the car instead of cutting through it. */
export function swing(from: CameraPose, to: CameraPose, t: number): CameraPose {
  const target = from.target.clone().lerp(to.target, t);
  const a = from.position.clone().sub(from.target);
  const b = to.position.clone().sub(to.target);
  const yawA = Math.atan2(a.x, a.z);
  let turn = Math.atan2(b.x, b.z) - yawA;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const pitchA = Math.asin(MathUtils.clamp(a.y / a.length(), -1, 1));
  const pitchB = Math.asin(MathUtils.clamp(b.y / b.length(), -1, 1));
  const yaw = yawA + turn * t;
  const pitch = MathUtils.lerp(pitchA, pitchB, t);
  const distance = MathUtils.lerp(a.length(), b.length(), t);
  const offset = new Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  );
  return { target, position: target.clone().addScaledVector(offset, distance) };
}

export interface InteriorLook {
  /** 0 looks towards the front (+X), positive turns left. */
  readonly yaw: number;
  readonly pitch: number;
  readonly x: number;
  /** Vertical field of view in degrees. */
  readonly fov: number;
}

const MAX_PITCH = MathUtils.degToRad(75);

export function interiorFov(lensMm: number, aspect: number): number {
  const halfWidth = 18 / lensMm;
  return MathUtils.clamp(
    MathUtils.radToDeg(2 * Math.atan(halfWidth / Math.max(0.5, aspect))),
    38,
    74,
  );
}

export function interiorStart(spot: InteriorSpot, aspect: number): InteriorLook {
  const [ex, ey, ez] = spot.eye;
  const [lx, ly, lz] = spot.look;
  const flat = Math.hypot(lx - ex, lz - ez);
  return {
    yaw: Math.atan2(-(lz - ez), lx - ex),
    pitch: Math.atan2(ly - ey, flat),
    x: ex,
    fov: interiorFov(spot.lensMm, aspect),
  };
}

export function turnInterior(look: InteriorLook, yaw: number, pitch: number): InteriorLook {
  return {
    ...look,
    yaw: look.yaw + yaw,
    pitch: MathUtils.clamp(look.pitch + pitch, -MAX_PITCH, MAX_PITCH),
  };
}

/** Steps along the aisle in the direction the eye is facing, never past its measured ends. */
export function walkInterior(look: InteriorLook, spot: InteriorSpot, metres: number): InteriorLook {
  if (!spot.walkX) {
    return look;
  }
  const heading = Math.cos(look.yaw) >= 0 ? 1 : -1;
  return { ...look, x: MathUtils.clamp(look.x + heading * metres, spot.walkX[0], spot.walkX[1]) };
}

export function interiorPose(look: InteriorLook, spot: InteriorSpot): CameraPose {
  const position = new Vector3(look.x, spot.eye[1], spot.eye[2]);
  const target = new Vector3(
    Math.cos(look.yaw) * Math.cos(look.pitch),
    Math.sin(look.pitch),
    -Math.sin(look.yaw) * Math.cos(look.pitch),
  ).add(position);
  return { position, target };
}
