/**
 * Rigid-body consist kinematics on a `SmoothTrack`.
 *
 * Every frame is solved absolutely from the train-nose chainage, never integrated, so there is no
 * drift and no accumulated inter-car error:
 * - each car is a rigid body whose two bogie pivots sit on the rail-top centreline exactly
 *   `bogieCentreDistanceM` (13.8 m) apart in 3D (Newton solve on the Float64 track);
 * - consecutive cars are joined by a rigid drawbar between their coupler pivots, so on straight track
 *   car centres are exactly `couplerPitchM` (20.0 m) apart and on curves the chain follows the real
 *   chord geometry (body overhang, inner-corner clearance) instead of being spaced by arc length;
 * - dynamic effects ride on top of the rigid pose: speed-dependent banking (soft-capped at ±2.06°),
 *   acceleration pitch inertia and three speed-modulated suspension harmonics that are exactly zero
 *   when the train is stopped.
 *
 * Car-local axes match the V3 fleet models: +X forward (towards the train nose), +Y up, +Z right;
 * the origin is the rail-top centre midway between the bogie pivots.
 */

import { Matrix4, Quaternion, Vector3 } from 'three';
import {
  clamp,
  DEG_TO_RAD,
  positiveModulo,
  STANDARD_GRAVITY_MPS2,
  softClamp,
} from '../math/scalar.ts';
import {
  createSpring,
  type SpringState,
  settleSpring,
  stepCriticalSpring,
  stepDampedSpring,
} from '../math/spring.ts';
import { createTrackSample, type SmoothTrack, type TrackSample } from './smooth-track.ts';

export interface ConsistLayout {
  readonly carCount: number;
  /** Car length over coupler faces = straight-track distance between car centres. */
  readonly couplerPitchM: number;
  /** Distance between the two bogie pivots of one car body. */
  readonly bogieCentreDistanceM: number;
  /** Coupler pivot inset from the coupler face; the drawbar between two cars is twice this. */
  readonly couplerShankM: number;
  /** Nominal wheel radius used only for the wheel-spin angle. */
  readonly wheelRadiusM: number;
}

export const DEFAULT_CONSIST_LAYOUT: ConsistLayout = {
  carCount: 11,
  couplerPitchM: 20.0,
  bogieCentreDistanceM: 13.8,
  couplerShankM: 1.0,
  wheelRadiusM: 0.43,
};

export interface MicroShakeOptions {
  /** Speed at which the three harmonics reach full amplitude; amplitude ∝ v below it, 0 at v = 0. */
  readonly referenceSpeedMps: number;
  /** Harmonic 1 — car-body bounce (time-based). */
  readonly bounceHz: number;
  readonly bounceAmplitudeM: number;
  /** Harmonic 2 — rail-joint / weld thump, spatial period along the track. */
  readonly jointWavelengthM: number;
  readonly jointAmplitudeM: number;
  /** Harmonic 3 — bogie lateral sway, spatial period along the track. */
  readonly swayWavelengthM: number;
  readonly swayAmplitudeM: number;
  /** Roll coupled from harmonics 1 and 3. */
  readonly rollAmplitudeRad: number;
}

export interface ConsistDynamicsOptions {
  /** Soft cap of the centrifugal banking angle. */
  readonly maxBankRad: number;
  /** Critical-spring rate of the banking response (rad/s). */
  readonly bankOmega: number;
  /** Body pitch per m/s² of longitudinal acceleration (rad·s²/m); braking pitches the nose down. */
  readonly pitchPerAccel: number;
  readonly maxPitchRad: number;
  readonly pitchOmega: number;
  /** Under-damped so the body rocks back once when the brakes release at a stop. */
  readonly pitchZeta: number;
  readonly shake: MicroShakeOptions;
}

export const MAX_BANK_RAD = 2.06 * DEG_TO_RAD;

export const DEFAULT_CONSIST_DYNAMICS: ConsistDynamicsOptions = {
  maxBankRad: MAX_BANK_RAD,
  bankOmega: 2.2,
  pitchPerAccel: 0.0045,
  maxPitchRad: 1.0 * DEG_TO_RAD,
  pitchOmega: 2.6,
  pitchZeta: 0.42,
  shake: {
    referenceSpeedMps: 25,
    bounceHz: 1.15,
    bounceAmplitudeM: 0.0035,
    jointWavelengthM: 25,
    jointAmplitudeM: 0.0016,
    swayWavelengthM: 14,
    swayAmplitudeM: 0.0022,
    rollAmplitudeRad: 0.0009,
  },
};

export interface ConsistMotionInput {
  /** Chainage of the train nose (front coupler face of the lead car), metres. */
  readonly headChainageM: number;
  /** Speed along increasing chainage, m/s (≥ 0). */
  readonly speedMps: number;
  /** Longitudinal acceleration, m/s² (negative = braking). */
  readonly accelMps2: number;
}

export interface MicroShake {
  heaveM: number;
  swayM: number;
  rollRad: number;
}

export interface CarPose {
  readonly index: number;
  frontBogieChainageM: number;
  rearBogieChainageM: number;
  /** Rail-top centreline points under the two bogie pivots (scene metres). */
  readonly frontBogie: Vector3;
  readonly rearBogie: Vector3;
  readonly frontCouplerPivot: Vector3;
  readonly rearCouplerPivot: Vector3;
  /** Rigid (track-only) pose, before banking, pitch and shake. */
  readonly rigidPosition: Vector3;
  readonly rigidQuaternion: Quaternion;
  /** Final pose including dynamics; `matrix` maps car-local → scene. */
  readonly position: Vector3;
  readonly quaternion: Quaternion;
  readonly matrix: Matrix4;
  /** Applied banking (positive = leaning into a left-hand curve). */
  bankRad: number;
  /** Applied pitch (positive = nose up). */
  pitchRad: number;
  readonly shake: MicroShake;
  /** Mean plan curvature under the two bogies (1/m). */
  curvature: number;
  /** Bogie yaw relative to the body about car +Y (positive = turned left). */
  frontBogieYawRad: number;
  rearBogieYawRad: number;
  wheelSpinRad: number;
}

function createCarPose(index: number): CarPose {
  return {
    index,
    frontBogieChainageM: 0,
    rearBogieChainageM: 0,
    frontBogie: new Vector3(),
    rearBogie: new Vector3(),
    frontCouplerPivot: new Vector3(),
    rearCouplerPivot: new Vector3(),
    rigidPosition: new Vector3(),
    rigidQuaternion: new Quaternion(),
    position: new Vector3(),
    quaternion: new Quaternion(),
    matrix: new Matrix4(),
    bankRad: 0,
    pitchRad: 0,
    shake: { heaveM: 0, swayM: 0, rollRad: 0 },
    curvature: 0,
    frontBogieYawRad: 0,
    rearBogieYawRad: 0,
    wheelSpinRad: 0,
  };
}

export class ConsistSolveError extends Error {
  override readonly name = 'ConsistSolveError';
}

const GOLDEN = 0.6180339887498949;

/** Banking target: centrifugal lean `atan(v²κ/g)` softly saturated at `maxBankRad`. */
export function bankTargetRad(speedMps: number, curvature: number, maxBankRad: number): number {
  const lean = Math.atan((speedMps * speedMps * curvature) / STANDARD_GRAVITY_MPS2);
  return softClamp(lean, maxBankRad);
}

export class ConsistKinematics {
  readonly track: SmoothTrack;
  readonly layout: ConsistLayout;
  readonly dynamics: ConsistDynamicsOptions;
  readonly cars: readonly CarPose[];
  private readonly bankSprings: SpringState[];
  private readonly pitchSprings: SpringState[];
  private readonly bouncePhase: Float64Array;
  private readonly sampleA: TrackSample = createTrackSample();
  private readonly sampleB: TrackSample = createTrackSample();
  private readonly tmpA = new Vector3();
  private readonly tmpB = new Vector3();
  private readonly tmpC = new Vector3();
  private readonly tmpQ = new Quaternion();
  private readonly basis = new Matrix4();
  private readonly axisX = new Vector3(1, 0, 0);
  private readonly axisZ = new Vector3(0, 0, 1);

  constructor(
    track: SmoothTrack,
    layout: Partial<ConsistLayout> = {},
    dynamics: Partial<ConsistDynamicsOptions> = {},
  ) {
    this.track = track;
    this.layout = { ...DEFAULT_CONSIST_LAYOUT, ...layout };
    this.dynamics = {
      ...DEFAULT_CONSIST_DYNAMICS,
      ...dynamics,
      shake: { ...DEFAULT_CONSIST_DYNAMICS.shake, ...(dynamics.shake ?? {}) },
    };
    const { carCount, couplerPitchM, bogieCentreDistanceM, couplerShankM } = this.layout;
    if (!(Number.isInteger(carCount) && carCount >= 1)) {
      throw new RangeError(`carCount must be a positive integer (got ${carCount}).`);
    }
    if (!(bogieCentreDistanceM > 0 && couplerPitchM > bogieCentreDistanceM)) {
      throw new RangeError('couplerPitchM must exceed bogieCentreDistanceM.');
    }
    if (!(couplerShankM > 0 && couplerShankM < (couplerPitchM - bogieCentreDistanceM) / 2)) {
      throw new RangeError('couplerShankM must sit between the coupler face and the bogie.');
    }
    this.cars = Array.from({ length: carCount }, (_, i) => createCarPose(i));
    this.bankSprings = this.cars.map(() => createSpring());
    this.pitchSprings = this.cars.map(() => createSpring());
    this.bouncePhase = new Float64Array(carCount);
  }

  /** Straight-track offset from the train nose back to the lead car's front bogie pivot. */
  get noseToFrontBogieM(): number {
    return (this.layout.couplerPitchM - this.layout.bogieCentreDistanceM) / 2;
  }

  /** Straight-track train length over the outer coupler faces. */
  get trainLengthM(): number {
    return this.layout.carCount * this.layout.couplerPitchM;
  }

  /** Writes the track point (rail-top centre) at `s` and returns the sample. */
  private point(s: number, out: Vector3, sample: TrackSample): TrackSample {
    this.track.sample(s, sample);
    out.set(sample.x, sample.y, sample.z);
    return sample;
  }

  /** Rear-bogie chainage such that the 3D pivot distance to `front` is exactly the bogie spacing. */
  private solveRearBogie(frontS: number, front: Vector3, out: Vector3): number {
    const b = this.layout.bogieCentreDistanceM;
    let s = frontS - b;
    let lo = frontS - 2 * b;
    let hi = frontS - 0.25 * b;
    let bestS = s;
    let bestResidual = Number.POSITIVE_INFINITY;
    for (let iter = 0; iter < 40; iter += 1) {
      const sm = this.point(s, out, this.sampleB);
      const dx = out.x - front.x;
      const dy = out.y - front.y;
      const dz = out.z - front.z;
      const d = Math.hypot(dx, dy, dz);
      const g = d - b;
      if (Math.abs(g) < 1e-12) {
        return s;
      }
      if (Math.abs(g) < bestResidual) {
        bestResidual = Math.abs(g);
        bestS = s;
      }
      // g decreases as s increases towards the front bogie.
      if (g > 0) {
        lo = s;
      } else {
        hi = s;
      }
      const dg = (dx * sm.hx + dy * sm.grade + dz * sm.hz) / d;
      let next = dg < 0 ? s - g / dg : (lo + hi) / 2;
      if (!(next > lo && next < hi)) {
        next = (lo + hi) / 2;
      }
      if (Math.abs(next - s) < 1e-13) {
        this.point(next, out, this.sampleB);
        return next;
      }
      s = next;
    }
    // A Newton step can round back to an endpoint at long chainages. Only after
    // exhausting the original solve, recover the best sample within the pivot error budget.
    if (bestResidual < 1e-9) {
      this.point(bestS, out, this.sampleB);
      return bestS;
    }
    throw new ConsistSolveError(`Rear bogie did not converge near chainage ${frontS}.`);
  }

  /** Solves one car rigidly from its front-bogie chainage. Writes pivots and rigid pose. */
  private solveCar(car: CarPose, frontS: number): void {
    const { couplerPitchM, couplerShankM } = this.layout;
    const fa = this.point(frontS, car.frontBogie, this.sampleA);
    const frontCurv = fa.curvature;
    const fhx = fa.hx;
    const fhz = fa.hz;
    const fGrade = fa.grade;
    const rearS = this.solveRearBogie(frontS, car.frontBogie, car.rearBogie);
    const rb = this.sampleB;
    car.frontBogieChainageM = frontS;
    car.rearBogieChainageM = rearS;
    car.curvature = (frontCurv + rb.curvature) / 2;
    const forward = this.tmpA.subVectors(car.frontBogie, car.rearBogie).normalize();
    // Track "up" under each bogie (perpendicular to the grade, in the vertical plane).
    const up = this.tmpB.set(-fGrade * fhx - rb.grade * rb.hx, 2, -fGrade * fhz - rb.grade * rb.hz);
    up.addScaledVector(forward, -up.dot(forward)).normalize();
    const right = this.tmpC.crossVectors(forward, up).normalize();
    this.basis.makeBasis(forward, up, right);
    car.rigidQuaternion.setFromRotationMatrix(this.basis);
    car.rigidPosition.addVectors(car.frontBogie, car.rearBogie).multiplyScalar(0.5);
    const a = couplerPitchM / 2 - couplerShankM;
    car.frontCouplerPivot.copy(car.rigidPosition).addScaledVector(forward, a);
    car.rearCouplerPivot.copy(car.rigidPosition).addScaledVector(forward, -a);
    // Bogie yaw relative to body (horizontal).
    const fxh = forward.x;
    const fzh = forward.z;
    const norm = Math.hypot(fxh, fzh) || 1;
    const yaw = (hx: number, hz: number): number => {
      const bx = fxh / norm;
      const bz = fzh / norm;
      // (body × heading).y with scene axes: bz*hx − bx*hz.
      return Math.atan2(bz * hx - bx * hz, bx * hx + bz * hz);
    };
    car.frontBogieYawRad = yaw(fhx, fhz);
    car.rearBogieYawRad = yaw(rb.hx, rb.hz);
  }

  /** Distance residual of the drawbar between `prev` rear pivot and the next car's front pivot. */
  private couplerResidual(prev: CarPose, car: CarPose, frontS: number): number {
    this.solveCar(car, frontS);
    return car.frontCouplerPivot.distanceTo(prev.rearCouplerPivot) - 2 * this.layout.couplerShankM;
  }

  /** Illinois (modified regula falsi) on the monotone drawbar residual. */
  private solveCoupledCar(prev: CarPose, car: CarPose): void {
    const { couplerPitchM, bogieCentreDistanceM } = this.layout;
    const guess = prev.rearBogieChainageM - (couplerPitchM - bogieCentreDistanceM);
    // Residual grows as the car drops back (smaller chainage); bracket around the straight guess.
    let a = guess - 0.25;
    let fa = this.couplerResidual(prev, car, a);
    let b = guess + 0.25;
    let fb = this.couplerResidual(prev, car, b);
    let widen = 0;
    while (fa * fb > 0) {
      widen += 1;
      if (widen > 40) {
        throw new ConsistSolveError(`Coupler of car ${car.index} could not be bracketed.`);
      }
      const span = 0.5 * 2 ** widen;
      if (fa < 0) {
        a = guess - span;
        fa = this.couplerResidual(prev, car, a);
      } else {
        b = guess + span;
        fb = this.couplerResidual(prev, car, b);
      }
    }
    let side = 0;
    let c = a;
    for (let iter = 0; iter < 80; iter += 1) {
      c = (a * fb - b * fa) / (fb - fa);
      const fc = this.couplerResidual(prev, car, c);
      if (Math.abs(fc) < 1e-11 || Math.abs(b - a) < 1e-12) {
        return;
      }
      if (fc * fb > 0) {
        b = c;
        fb = fc;
        if (side === -1) {
          fa /= 2;
        }
        side = -1;
      } else {
        a = c;
        fa = fc;
        if (side === 1) {
          fb /= 2;
        }
        side = 1;
      }
    }
    this.solveCar(car, c);
  }

  /** Pure rigid solve: bogies, pivots and rigid poses for the nose at `headChainageM`. */
  solveRigid(headChainageM: number): readonly CarPose[] {
    const lead = this.cars[0] as CarPose;
    this.solveCar(lead, headChainageM - this.noseToFrontBogieM);
    for (let i = 1; i < this.cars.length; i += 1) {
      this.solveCoupledCar(this.cars[i - 1] as CarPose, this.cars[i] as CarPose);
    }
    return this.cars;
  }

  /** Resets every dynamic spring and harmonic phase (e.g. after a teleport). */
  resetDynamics(): void {
    for (const s of this.bankSprings) {
      s.x = 0;
      s.v = 0;
    }
    for (const s of this.pitchSprings) {
      s.x = 0;
      s.v = 0;
    }
    this.bouncePhase.fill(0);
  }

  /**
   * Rigid solve plus dynamics for one frame. Springs integrate in closed form, so `dt` can be any
   * frame time; the rigid part never depends on history.
   */
  update(motion: ConsistMotionInput, dt: number): readonly CarPose[] {
    this.solveRigid(motion.headChainageM);
    const speed = Math.max(0, motion.speedMps);
    const stopped = speed === 0;
    const d = this.dynamics;
    const sh = d.shake;
    const r = stopped ? 0 : clamp(speed / sh.referenceSpeedMps, 0, 1);
    const twoPi = Math.PI * 2;
    for (const car of this.cars) {
      const i = car.index;
      const bank = this.bankSprings[i] as SpringState;
      const pitch = this.pitchSprings[i] as SpringState;
      const bankTarget = bankTargetRad(speed, car.curvature, d.maxBankRad);
      stepCriticalSpring(bank, bankTarget, d.bankOmega, dt);
      const accel = stopped && motion.accelMps2 <= 0 ? 0 : motion.accelMps2;
      const pitchTarget = clamp(d.pitchPerAccel * accel, -d.maxPitchRad, d.maxPitchRad);
      stepDampedSpring(pitch, pitchTarget, d.pitchOmega, d.pitchZeta, dt);
      if (stopped) {
        settleSpring(bank, 0, 1e-7);
        settleSpring(pitch, 0, 1e-7);
      }
      car.bankRad = clamp(bank.x, -d.maxBankRad, d.maxBankRad);
      car.pitchRad = clamp(pitch.x, -d.maxPitchRad, d.maxPitchRad);

      // Three speed-modulated harmonics; r = 0 makes them exactly zero at a standstill.
      const carS = (car.frontBogieChainageM + car.rearBogieChainageM) / 2;
      if (!stopped && dt > 0) {
        this.bouncePhase[i] = positiveModulo(
          (this.bouncePhase[i] as number) + twoPi * sh.bounceHz * (0.85 + 0.3 * r) * dt,
          twoPi,
        );
      }
      const offset = twoPi * ((i * GOLDEN) % 1);
      const h1 = Math.sin((this.bouncePhase[i] as number) + offset);
      const h2 = Math.sin((twoPi * carS) / sh.jointWavelengthM + offset * 0.5);
      const h3 = Math.sin((twoPi * carS) / sh.swayWavelengthM + offset * 1.7);
      car.shake.heaveM = r * (sh.bounceAmplitudeM * h1 + sh.jointAmplitudeM * r * h2);
      car.shake.swayM = r * sh.swayAmplitudeM * h3;
      car.shake.rollRad = r * sh.rollAmplitudeRad * (0.6 * h3 + 0.4 * h1);
      if (stopped) {
        car.shake.heaveM = 0;
        car.shake.swayM = 0;
        car.shake.rollRad = 0;
      }
      car.wheelSpinRad = positiveModulo(carS / this.layout.wheelRadiusM, twoPi);

      // Compose: rigid · Rx(−bank + roll) · Rz(pitch) · T(0, heave, sway).
      car.quaternion.copy(car.rigidQuaternion);
      this.tmpQ.setFromAxisAngle(this.axisX, -car.bankRad + car.shake.rollRad);
      car.quaternion.multiply(this.tmpQ);
      this.tmpQ.setFromAxisAngle(this.axisZ, car.pitchRad);
      car.quaternion.multiply(this.tmpQ);
      const offsetLocal = this.tmpA.set(0, car.shake.heaveM, car.shake.swayM);
      offsetLocal.applyQuaternion(car.quaternion);
      car.position.copy(car.rigidPosition).add(offsetLocal);
      car.matrix.compose(car.position, car.quaternion, this.tmpB.set(1, 1, 1));
    }
    return this.cars;
  }
}
