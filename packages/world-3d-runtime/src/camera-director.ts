import type { CameraInputFrame } from '@senkiro/world-3d-motion';
import * as THREE from 'three';

/** What stands around the train, asked in scene metres. */
export interface SceneryProbe {
  roofAt(x: number, z: number): number | null;
  /** A building, its opening for the railway taken into account. */
  solidAt(x: number, y: number, z: number): boolean;
  groundAt(x: number, z: number): number | null;
  /** Floor height of the platform at this place, if there is one. */
  platformAt(x: number, z: number): number | null;
}

/** Under a canopy sheet: from below its trusses to above its ridge, over the platform floor. */
const CANOPY_FROM_M = 2.6;
const CANOPY_TO_M = 5.2;
const HORIZON_M = 260;
/** Radians per pixel of the orbit camera, and its first pose. */
const YAW_PER_PX = 0.006;
const PITCH_PER_PX = 0.0045;
const LOG_PER_WHEEL = 0.0011;
const START = { yaw: Math.PI - 0.35, pitch: 0.22, distanceM: 42 } as const;
const DISTANCE_M = 25;
const NEAREST_M = 8;
const YAWS = [0.08, 0.2, 0.42, 0.55, 0.7, 0.9, 2.25, 2.45, 2.6, 2.72].flatMap((y) => [y, -y]);
const PITCHES = [0.1, 0.17, 0.26];
const LOOK_AGAIN_S = 1.5;
const SWING_RAD_PER_S = 0.5;

export class Scenery {
  readonly #p: SceneryProbe;

  constructor(probe: SceneryProbe) {
    this.#p = probe;
  }

  blockedAt(x: number, y: number, z: number): boolean {
    const floor = this.#p.platformAt(x, z);
    return (
      this.#p.solidAt(x, y, z) ||
      y < (this.#p.groundAt(x, z) ?? Number.NEGATIVE_INFINITY) + 0.6 ||
      (floor !== null && y > floor + CANOPY_FROM_M && y < floor + CANOPY_TO_M)
    );
  }

  /** Metres to the first thing that covers the sky above `slope` in this direction. */
  openMetres(x: number, y: number, z: number, dx: number, dz: number, slope: number): number {
    for (let d = 4; d < HORIZON_M; d += d < 40 ? 3 : 12) {
      const px = x + dx * d;
      const pz = z + dz * d;
      const line = y + slope * d;
      const roof = this.#p.roofAt(px, pz);
      if (roof !== null && roof > line && this.#p.solidAt(px, line, pz)) {
        return d;
      }
      if ((this.#p.groundAt(px, pz) ?? Number.NEGATIVE_INFINITY) > line) {
        return d;
      }
    }
    return HORIZON_M;
  }

  overPlatform(x: number, z: number): boolean {
    return this.#p.platformAt(x, z) !== null;
  }

  /** How far one sees from the windows of one side, 0 to 1. */
  sideOpenness(car: THREE.Matrix4, side: 'L' | 'R'): number {
    const eye = new THREE.Vector3(0, 2.7, side === 'L' ? -1.6 : 1.6).applyMatrix4(car);
    const out = new THREE.Vector3(0, 0, side === 'L' ? -1 : 1).transformDirection(car);
    let sum = 0;
    for (const turn of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const dx = out.x * c - out.z * s;
      const dz = out.x * s + out.z * c;
      const platform = this.#p.platformAt(eye.x + dx * 4, eye.z + dz * 4) !== null;
      sum += this.openMetres(eye.x, eye.y, eye.z, dx, dz, 0.35) * (platform ? 0.35 : 1);
    }
    return sum / 5 / HORIZON_M;
  }
}

export interface ChasePose {
  readonly yaw: number;
  readonly pitch: number;
  /** As far as the place allows: under a roof the camera has to stand close. */
  readonly distanceM: number;
}

const up = new THREE.Vector3();

/**
 * Best view of a car from outside: clear of buildings and canopies, a flank and an end in the
 * picture, and as much city as possible behind them.
 */
export function composeChase(
  car: THREE.Matrix4,
  scenery: Scenery,
  held: ChasePose | null = null,
): ChasePose {
  const target = up.set(0, 2, 0).applyMatrix4(car).clone();
  const f = new THREE.Vector3(1, 0, 0).transformDirection(car).setY(0).normalize();
  let best: ChasePose = held ?? { yaw: 0.7, pitch: 0.17, distanceM: DISTANCE_M };
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const yaw of YAWS) {
    for (const pitch of PITCHES) {
      const cp = Math.cos(pitch);
      const dx = cp * (f.x * Math.cos(yaw) - f.z * Math.sin(yaw));
      const dz = cp * (f.z * Math.cos(yaw) + f.x * Math.sin(yaw));
      const dy = Math.sin(pitch);
      let free = 3;
      while (
        free < DISTANCE_M &&
        !scenery.blockedAt(target.x + dx * free, target.y + dy * free, target.z + dz * free)
      ) {
        free += 1.5;
      }
      const reach = Math.min(1, free / DISTANCE_M);
      const eye = [target.x + dx * free, target.y + dy * free, target.z + dz * free] as const;
      let open = 0;
      for (const turn of [-0.35, 0, 0.35]) {
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        open +=
          scenery.openMetres(eye[0], eye[1], eye[2], -dx * c + dz * s, -dz * c - dx * s, 0.25) /
          HORIZON_M /
          3;
      }
      // A platform between the eye and the train puts columns across the picture.
      let posts = 0;
      for (const at of [0.2, 0.45, 0.7, 1]) {
        posts += scenery.overPlatform(target.x + dx * free * at, target.z + dz * free * at)
          ? 0.25
          : 0;
      }
      const angle = Math.min(Math.abs(yaw), Math.PI - Math.abs(yaw));
      const score =
        2 * reach +
        1.2 * open -
        0.9 * posts +
        (Math.abs(yaw) < Math.PI / 2 ? 0.25 : 0) -
        0.5 * Math.abs(angle - 0.62) -
        2.4 * Math.abs(pitch - 0.14) +
        (held && held.yaw === yaw && held.pitch === pitch ? 0.45 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { yaw, pitch, distanceM: Math.max(NEAREST_M, Math.min(DISTANCE_M, free - 1)) };
      }
    }
  }
  return best;
}

/**
 * Frames the chase camera until the person takes hold of it. It works through the camera's own
 * input, so its springs and its collision sweep stay in charge of the movement.
 */
export class ChaseDirector {
  #yaw: number = START.yaw;
  #pitch: number = START.pitch;
  #goal: ChasePose | null = null;
  #jump = true;
  #byHand = false;
  #distanceM: number = START.distanceM;
  #zoomedByHand = false;
  #sinceLook = Number.POSITIVE_INFINITY;

  /** Looks for a new view at once, even if the person had turned the camera. */
  restart(): void {
    this.#goal = null;
    this.#jump = true;
    this.#byHand = false;
    this.#sinceLook = Number.POSITIVE_INFINITY;
  }

  get goal(): ChasePose | null {
    return this.#goal;
  }

  steer(input: CameraInputFrame, car: THREE.Matrix4, scenery: Scenery, dt: number): void {
    if (input.rotateDx !== 0 || input.rotateDy !== 0) {
      this.#byHand = true;
    }
    if (input.wheelDelta !== 0) {
      this.#zoomedByHand = true;
    }
    if (!this.#byHand) {
      this.#sinceLook += dt;
      if (this.#sinceLook > LOOK_AGAIN_S) {
        this.#sinceLook = 0;
        this.#goal = composeChase(car, scenery, this.#goal);
      }
      const goal = this.#goal as ChasePose;
      const most = this.#jump ? Number.POSITIVE_INFINITY : SWING_RAD_PER_S * dt;
      const turn =
        goal.yaw - this.#yaw - 2 * Math.PI * Math.round((goal.yaw - this.#yaw) / (2 * Math.PI));
      const tilt = goal.pitch - this.#pitch;
      input.rotateDx -= Math.max(-most, Math.min(most, turn)) / YAW_PER_PX;
      input.rotateDy += Math.max(-most, Math.min(most, tilt)) / PITCH_PER_PX;
      if (!this.#zoomedByHand) {
        input.wheelDelta += Math.log(goal.distanceM / this.#distanceM) / LOG_PER_WHEEL;
        this.#distanceM = goal.distanceM;
      }
      this.#jump = false;
    }
    this.#yaw -= input.rotateDx * YAW_PER_PX;
    const deg = Math.PI / 180;
    this.#pitch = Math.min(
      80 * deg,
      Math.max(-8 * deg, this.#pitch + input.rotateDy * PITCH_PER_PX),
    );
  }
}
