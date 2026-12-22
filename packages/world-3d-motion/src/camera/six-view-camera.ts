/**
 * Six-view free camera for the V3 world.
 *
 * ① `free_fly`      orbit / dive over the city: damped yaw-pitch, right-drag pan, WASD/QE flight,
 *                    exponential zoom and arcing fly-to any hub.
 * ② `chase_360`     orbit a running car at any angle; a capsule sweep pulls the camera in front of
 *                    buildings, platforms or viaducts (instant pull-in, smooth push-out).
 * ③ `cab_look`      driver's eye at car-local (8.437, 2.631, −0.483); free head turn, one-call reset,
 *                    inherits the car's banking, pitch and micro-shake.
 * ④ `interior_roam` cars 1–11: walk the aisle, sit on a bench at (−0.218, 2.297, ±1.024), look 360°.
 * ⑤ `door_window`   stand at a door window on either side.
 * ⑥ `platform_walk` first-person WASD on platforms or terrain with step/drop/wall collision; entering a
 *                    `socket_station_explorer` radius fires `onEnterStationExplorer(stationId)` once.
 *
 * Every switch (mode, car, door, side) blends from the exact presented pose with a critically damped
 * spring, so the view never jumps; FOV is stepless within [25°, 92°]. Nothing here knows about a city
 * or a line: trains arrive as car matrices, the world as a collider and a ground sampler.
 */

import { Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { clamp, DEG_TO_RAD, lerp, wrapAngle } from '../math/scalar.ts';
import {
  createSpring,
  type SpringState,
  settleSpring,
  stepCriticalSpring,
} from '../math/spring.ts';
import { type CameraCollider, sweepCast } from './collision.ts';
import type { GroundSampler } from './ground.ts';

export type SixViewMode =
  | 'free_fly'
  | 'chase_360'
  | 'cab_look'
  | 'interior_roam'
  | 'door_window'
  | 'platform_walk';

export const SIX_VIEW_MODES: readonly SixViewMode[] = [
  'free_fly',
  'chase_360',
  'cab_look',
  'interior_roam',
  'door_window',
  'platform_walk',
];

export const FOV_MIN_DEG = 25;
export const FOV_MAX_DEG = 92;
/** Driver's eye in lead-car local metres (+X forward, +Y up from rail top, +Z right). */
export const CAB_EYE_LOCAL: readonly [number, number, number] = [8.437, 2.631, -0.483];
/** Seated passenger eye on the longitudinal bench, ± for the right/left bench. */
export const SEAT_EYE_LOCAL = { x: -0.218, y: 2.297, zAbs: 1.024 } as const;
/**
 * Nominal door centres of a 4-door 20 m car. Override with `doorCentersFromLeaves` on the real model
 * (the V3 car 10 has a −0.69 m offset first door).
 */
export const NOMINAL_DOOR_CENTERS_X: readonly number[] = [-7.2, -2.4, 2.4, 7.2];

export const DEFAULT_MODE_FOV_DEG: Readonly<Record<SixViewMode, number>> = {
  free_fly: 50,
  chase_360: 55,
  cab_look: 68,
  interior_roam: 72,
  door_window: 64,
  platform_walk: 70,
};

export interface CameraKeys {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
}

/** Input accumulated since the previous `update`; deltas are consumed, keys persist. */
export interface CameraInputFrame {
  rotateDx: number;
  rotateDy: number;
  panDx: number;
  panDy: number;
  /** Wheel delta in pixels; positive zooms out / widens. */
  wheelDelta: number;
  /** In orbit modes the wheel dollies unless this is set (e.g. Ctrl/Alt held), then it changes FOV. */
  wheelAdjustsFov: boolean;
  readonly keys: CameraKeys;
}

export function createCameraInput(): CameraInputFrame {
  return {
    rotateDx: 0,
    rotateDy: 0,
    panDx: 0,
    panDy: 0,
    wheelDelta: 0,
    wheelAdjustsFov: false,
    keys: {
      forward: false,
      back: false,
      left: false,
      right: false,
      up: false,
      down: false,
      boost: false,
    },
  };
}

export interface CarFrame {
  /** Car-local → scene transform (e.g. `CarPose.matrix`). */
  readonly matrix: Matrix4;
}

export interface StationExplorerSocket {
  readonly stationId: string;
  /** Scene position of the `socket_station_explorer` node (stair/escalator mouth). */
  readonly position: Vector3;
  readonly radiusM: number;
}

export interface CameraWorld {
  readonly cars?: readonly CarFrame[];
  readonly collider?: CameraCollider | null;
  readonly ground?: GroundSampler | null;
  readonly stationExplorerSockets?: readonly StationExplorerSocket[];
}

export class CameraWorldError extends Error {
  override readonly name = 'CameraWorldError';
}

export interface SixViewCameraOptions {
  readonly camera?: PerspectiveCamera;
  readonly initialMode?: SixViewMode;
  /** Critical-spring rate of view transitions (rad/s); ≈ 4.7/ω seconds to settle within 5 %. */
  readonly transitionOmega?: number;
  readonly carCount?: number;
  readonly cabEyeLocal?: readonly [number, number, number];
  readonly seatEyeLocal?: { readonly x: number; readonly y: number; readonly zAbs: number };
  /** Extra bench positions along the car (car-local X) besides the reference seat. */
  readonly seatSlotsX?: readonly number[];
  /** Standing eye height in car-local Y (rail top = 0). */
  readonly standingEyeY?: number;
  readonly aisleHalfLengthM?: number;
  readonly aisleHalfWidthM?: number;
  readonly doorCentersX?: readonly number[];
  readonly doorWindowInsetZ?: number;
  readonly walkEyeHeightM?: number;
  readonly walkSpeedMps?: number;
  readonly runSpeedMps?: number;
  readonly maxStepUpM?: number;
  readonly maxStepDownM?: number;
  readonly onEnterStationExplorer?: (stationId: string) => void;
}

interface Pose {
  readonly position: Vector3;
  readonly quaternion: Quaternion;
  fov: number;
}

interface Flight {
  readonly start: Vector3;
  readonly end: Vector3;
  readonly d0: number;
  readonly d1: number;
  readonly arc: number;
  readonly y0: number;
  readonly y1: number;
  readonly p0: number;
  readonly p1: number;
  readonly u: SpringState;
}

class Vec3Spring {
  readonly value = new Vector3();
  readonly target = new Vector3();
  private readonly sx = createSpring();
  private readonly sy = createSpring();
  private readonly sz = createSpring();

  snap(v: Vector3): void {
    this.value.copy(v);
    this.target.copy(v);
    this.sx.x = v.x;
    this.sy.x = v.y;
    this.sz.x = v.z;
    this.sx.v = 0;
    this.sy.v = 0;
    this.sz.v = 0;
  }

  step(omega: number, dt: number): Vector3 {
    stepCriticalSpring(this.sx, this.target.x, omega, dt);
    stepCriticalSpring(this.sy, this.target.y, omega, dt);
    stepCriticalSpring(this.sz, this.target.z, omega, dt);
    return this.value.set(this.sx.x, this.sy.x, this.sz.x);
  }
}

const UP = new Vector3(0, 1, 0);
const LOCAL_FORWARD = new Vector3(1, 0, 0);
const MIN_FF_PITCH = 3 * DEG_TO_RAD;
const MAX_FF_PITCH = 89 * DEG_TO_RAD;

/** Door centre X per door position from closed leaf X positions (`door_L{n}_a/b`). */
export function doorCentersFromLeaves(closedX: Readonly<Record<string, number>>): number[] {
  return [1, 2, 3, 4].map((n) => {
    const a = closedX[`door_L${n}_a`];
    const b = closedX[`door_L${n}_b`];
    if (a === undefined || b === undefined) {
      throw new CameraWorldError(`door_L${n}_a/b missing; cannot derive door centres.`);
    }
    return (a + b) / 2;
  });
}

export class SixViewCamera {
  readonly camera: PerspectiveCamera;
  readonly input: CameraInputFrame = createCameraInput();
  private modeId: SixViewMode;
  private readonly opts: Required<Omit<SixViewCameraOptions, 'camera' | 'onEnterStationExplorer'>>;
  private readonly onEnterStationExplorer: ((stationId: string) => void) | null;
  private initialised = false;
  private readonly blend = createSpring(1);
  private readonly from: Pose = { position: new Vector3(), quaternion: new Quaternion(), fov: 50 };
  private readonly presented: Pose = {
    position: new Vector3(),
    quaternion: new Quaternion(),
    fov: 50,
  };
  private readonly desired: Pose = {
    position: new Vector3(),
    quaternion: new Quaternion(),
    fov: 50,
  };
  private readonly fovTargets: Record<SixViewMode, number> = { ...DEFAULT_MODE_FOV_DEG };
  private readonly fovSpring = createSpring(50);

  private readonly ff = {
    pivot: new Vec3Spring(),
    yaw: createSpring(0.6),
    yawT: 0.6,
    pitch: createSpring(0.6),
    pitchT: 0.6,
    logDist: createSpring(Math.log(400)),
    logDistT: Math.log(400),
    flight: null as Flight | null,
  };
  private readonly chase = {
    carIndex: 0,
    yaw: createSpring(Math.PI - 0.35),
    yawT: Math.PI - 0.35,
    pitch: createSpring(0.22),
    pitchT: 0.22,
    logDist: createSpring(Math.log(42)),
    logDistT: Math.log(42),
    pulled: createSpring(42),
    targetHeightM: 2.0,
  };
  private readonly cab = {
    yaw: createSpring(0),
    yawT: 0,
    pitch: createSpring(-0.03),
    pitchT: -0.03,
  };
  private readonly interior = {
    carIndex: 0,
    seated: false,
    seatSide: 'R' as 'L' | 'R',
    seatX: SEAT_EYE_LOCAL.x as number,
    walkX: 0,
    walkZ: 0,
    local: new Vec3Spring(),
    localInit: false,
    yaw: createSpring(0),
    yawT: 0,
    pitch: createSpring(0),
    pitchT: 0,
  };
  private readonly door = {
    side: 'L' as 'L' | 'R',
    index: 1,
    yaw: createSpring(0),
    yawT: 0,
    pitch: createSpring(0),
    pitchT: 0,
  };
  private readonly walk = {
    x: 0,
    z: 0,
    groundY: null as number | null,
    eye: createSpring(0),
    yaw: createSpring(0),
    yawT: 0,
    pitch: createSpring(0),
    pitchT: 0,
    needsInit: true,
    pendingPosition: null as Vector3 | null,
    pendingYaw: null as number | null,
    armed: new Map<string, boolean>(),
  };

  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly q2 = new Quaternion();
  private readonly v1 = new Vector3();
  private readonly v2 = new Vector3();
  private readonly v3 = new Vector3();
  private readonly scaleScratch = new Vector3();
  private readonly euler = new Euler(0, 0, 0, 'YXZ');

  constructor(options: SixViewCameraOptions = {}) {
    this.camera = options.camera ?? new PerspectiveCamera(50, 16 / 9, 0.1, 60_000);
    this.modeId = options.initialMode ?? 'free_fly';
    this.onEnterStationExplorer = options.onEnterStationExplorer ?? null;
    this.opts = {
      initialMode: this.modeId,
      transitionOmega: options.transitionOmega ?? 5.5,
      carCount: options.carCount ?? 11,
      cabEyeLocal: options.cabEyeLocal ?? CAB_EYE_LOCAL,
      seatEyeLocal: options.seatEyeLocal ?? SEAT_EYE_LOCAL,
      seatSlotsX: options.seatSlotsX ?? [],
      standingEyeY: options.standingEyeY ?? 2.75,
      aisleHalfLengthM: options.aisleHalfLengthM ?? 8.6,
      aisleHalfWidthM: options.aisleHalfWidthM ?? 0.45,
      doorCentersX: options.doorCentersX ?? NOMINAL_DOOR_CENTERS_X,
      doorWindowInsetZ: options.doorWindowInsetZ ?? 1.15,
      walkEyeHeightM: options.walkEyeHeightM ?? 1.6,
      walkSpeedMps: options.walkSpeedMps ?? 1.4,
      runSpeedMps: options.runSpeedMps ?? 3.6,
      maxStepUpM: options.maxStepUpM ?? 0.45,
      maxStepDownM: options.maxStepDownM ?? 0.6,
    };
    if (this.opts.doorCentersX.length !== 4) {
      throw new RangeError('doorCentersX must list the four door positions.');
    }
    this.interior.seatX = this.opts.seatEyeLocal.x;
    this.fovSpring.x = this.fovTargets[this.modeId];
    this.ff.pivot.snap(new Vector3(0, 0, 0));
  }

  get mode(): SixViewMode {
    return this.modeId;
  }

  /** True while a view transition is blending. */
  get transitioning(): boolean {
    return this.blend.x < 1;
  }

  /** The pose written to the camera on the last update. */
  get pose(): {
    readonly position: Vector3;
    readonly quaternion: Quaternion;
    readonly fov: number;
  } {
    return this.presented;
  }

  get fovTargetDeg(): number {
    return this.fovTargets[this.modeId];
  }

  setFov(deg: number, mode: SixViewMode = this.modeId): void {
    this.fovTargets[mode] = clamp(deg, FOV_MIN_DEG, FOV_MAX_DEG);
  }

  /** Starts a blend from the exact pose on screen now. */
  private beginTransition(): void {
    if (!this.initialised) {
      return;
    }
    this.from.position.copy(this.presented.position);
    this.from.quaternion.copy(this.presented.quaternion);
    this.from.fov = this.presented.fov;
    this.blend.x = 0;
    this.blend.v = 0;
  }

  /**
   * Switches view with a critically damped blend. For `platform_walk`, `position` (scene) and
   * `yawRad` (0 = looking −Z, +π/2 = looking −X) place the walker; otherwise the current view is used.
   */
  setMode(mode: SixViewMode, options: { position?: Vector3; yawRad?: number } = {}): void {
    if (mode === this.modeId && options.position === undefined && options.yawRad === undefined) {
      return;
    }
    this.beginTransition();
    this.modeId = mode;
    if (mode === 'free_fly' && this.initialised) {
      this.initFreeFlyFromPresented();
    }
    if (mode === 'platform_walk') {
      this.walk.needsInit = true;
      this.walk.pendingPosition = options.position?.clone() ?? null;
      this.walk.pendingYaw = options.yawRad ?? null;
    }
  }

  private initFreeFlyFromPresented(): void {
    const view = this.v1.set(0, 0, -1).applyQuaternion(this.presented.quaternion);
    const dist = 80;
    const pivot = this.v2.copy(this.presented.position).addScaledVector(view, dist);
    this.ff.pivot.snap(pivot);
    const off = this.v3.copy(view).negate();
    const yaw = Math.atan2(off.x, off.z);
    const pitch = clamp(Math.asin(clamp(off.y, -1, 1)), MIN_FF_PITCH, MAX_FF_PITCH);
    this.ff.yaw.x = yaw;
    this.ff.yaw.v = 0;
    this.ff.yawT = yaw;
    this.ff.pitch.x = pitch;
    this.ff.pitch.v = 0;
    this.ff.pitchT = pitch;
    this.ff.logDist.x = Math.log(dist);
    this.ff.logDist.v = 0;
    this.ff.logDistT = Math.log(dist);
    this.ff.flight = null;
  }

  /** ① Smooth arcing flight of the free camera to any point (hub, station, landmark). */
  flyTo(
    target: Vector3,
    options: { distanceM?: number; yawRad?: number; pitchRad?: number } = {},
  ): void {
    if (this.modeId !== 'free_fly') {
      this.setMode('free_fly');
    }
    const ff = this.ff;
    const start = ff.pivot.value.clone();
    const end = target.clone();
    const d0 = Math.exp(ff.logDist.x);
    const d1 = clamp(options.distanceM ?? d0, 3, 30_000);
    const travel = start.distanceTo(end);
    const y0 = ff.yaw.x;
    const p0 = ff.pitch.x;
    ff.flight = {
      start,
      end,
      d0,
      d1,
      arc: travel > 200 ? Math.min(travel * 0.45, 6000) : 0,
      y0,
      y1: options.yawRad === undefined ? y0 : y0 + wrapAngle(options.yawRad - y0),
      p0,
      p1: clamp(options.pitchRad ?? p0, MIN_FF_PITCH, MAX_FF_PITCH),
      u: createSpring(0),
    };
  }

  /** ② Which car the chase camera orbits (consist index). */
  setChaseCar(index: number): void {
    if (!(Number.isInteger(index) && index >= 0 && index < this.opts.carCount)) {
      throw new RangeError(`Chase car index ${index} is outside 0…${this.opts.carCount - 1}.`);
    }
    if (index !== this.chase.carIndex && this.modeId === 'chase_360') {
      this.beginTransition();
    }
    this.chase.carIndex = index;
  }

  /** ③ Recentres the driver's head on the forward view. */
  resetLook(): void {
    if (this.modeId === 'cab_look') {
      this.cab.yawT = 0;
      this.cab.pitchT = -0.03;
    } else if (this.modeId === 'door_window') {
      this.door.yawT = 0;
      this.door.pitchT = 0;
    } else if (this.modeId === 'interior_roam') {
      this.interior.yawT = this.interior.seated ? this.seatFacing() : 0;
      this.interior.pitchT = 0;
    }
  }

  /** ④ Switch to car number `carNumber` (1…carCount, car 1 = consist index 0). */
  selectCar(carNumber: number): void {
    if (!(Number.isInteger(carNumber) && carNumber >= 1 && carNumber <= this.opts.carCount)) {
      throw new RangeError(`Car number ${carNumber} is outside 1…${this.opts.carCount}.`);
    }
    const index = carNumber - 1;
    if (index !== this.interior.carIndex) {
      if (this.modeId === 'interior_roam' || this.modeId === 'door_window') {
        this.beginTransition();
      }
      this.interior.carIndex = index;
    }
  }

  get selectedCarNumber(): number {
    return this.interior.carIndex + 1;
  }

  get isSeated(): boolean {
    return this.interior.seated;
  }

  private seatFacing(): number {
    // Right bench (+Z) faces the left windows (−Z) and vice versa.
    return this.interior.seatSide === 'R' ? Math.PI / 2 : -Math.PI / 2;
  }

  /** ④ Sit on the nearest bench slot (or the given side). */
  sit(side?: 'L' | 'R'): void {
    const it = this.interior;
    it.seatSide = side ?? (it.walkZ < 0 ? 'L' : 'R');
    const slots = [this.opts.seatEyeLocal.x, ...this.opts.seatSlotsX];
    let best = slots[0] as number;
    for (const x of slots) {
      if (Math.abs(x - it.walkX) < Math.abs(best - it.walkX)) {
        best = x;
      }
    }
    it.seatX = best;
    it.seated = true;
    it.yawT = this.seatFacing();
    it.pitchT = 0;
  }

  stand(): void {
    const it = this.interior;
    if (!it.seated) {
      return;
    }
    it.seated = false;
    it.walkX = it.seatX;
    it.walkZ = 0;
  }

  /** ⑤ Which side's door window to stand at. */
  setDoorSide(side: 'L' | 'R'): void {
    if (side !== this.door.side && this.modeId === 'door_window') {
      this.beginTransition();
    }
    this.door.side = side;
    this.door.yawT = 0;
  }

  setDoorIndex(position: number): void {
    if (!(Number.isInteger(position) && position >= 1 && position <= 4)) {
      throw new RangeError(`Door position ${position} is outside 1…4.`);
    }
    if (position !== this.door.index && this.modeId === 'door_window') {
      this.beginTransition();
    }
    this.door.index = position;
  }

  get doorSide(): 'L' | 'R' {
    return this.door.side;
  }

  /** ⑥ Current walker position (scene x, z) and ground height, if any. */
  get walker(): { x: number; z: number; groundY: number | null } {
    return { x: this.walk.x, z: this.walk.z, groundY: this.walk.groundY };
  }

  // --- per-frame -----------------------------------------------------------------------------------

  update(dt: number, world: CameraWorld = {}): void {
    const step = Math.max(0, dt);
    this.computeDesired(step, world);
    this.resetInputDeltas();
    stepCriticalSpring(this.fovSpring, this.fovTargets[this.modeId], 10, step);
    settleSpring(this.fovSpring, this.fovTargets[this.modeId], 1e-6);
    if (!this.initialised) {
      this.initialised = true;
      this.fovSpring.x = this.fovTargets[this.modeId];
      this.fovSpring.v = 0;
      this.blend.x = 1;
      this.blend.v = 0;
    } else if (this.blend.x < 1) {
      stepCriticalSpring(this.blend, 1, this.opts.transitionOmega, step);
      if (1 - this.blend.x < 1e-5) {
        this.blend.x = 1;
        this.blend.v = 0;
      }
    }
    const b = clamp(this.blend.x, 0, 1);
    if (b >= 1) {
      this.presented.position.copy(this.desired.position);
      this.presented.quaternion.copy(this.desired.quaternion);
      this.presented.fov = clamp(this.fovSpring.x, FOV_MIN_DEG, FOV_MAX_DEG);
    } else {
      this.presented.position.lerpVectors(this.from.position, this.desired.position, b);
      this.presented.quaternion.slerpQuaternions(this.from.quaternion, this.desired.quaternion, b);
      this.presented.fov = clamp(
        lerp(this.from.fov, this.fovSpring.x, b),
        FOV_MIN_DEG,
        FOV_MAX_DEG,
      );
    }
    const cam = this.camera;
    cam.position.copy(this.presented.position);
    cam.quaternion.copy(this.presented.quaternion);
    if (Math.abs(cam.fov - this.presented.fov) > 1e-9) {
      cam.fov = this.presented.fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }

  private resetInputDeltas(): void {
    const i = this.input;
    i.rotateDx = 0;
    i.rotateDy = 0;
    i.panDx = 0;
    i.panDy = 0;
    i.wheelDelta = 0;
  }

  private applyWheelFov(): void {
    const w = this.input.wheelDelta;
    if (w !== 0) {
      this.fovTargets[this.modeId] = clamp(
        this.fovTargets[this.modeId] * Math.exp(w * 0.0012),
        FOV_MIN_DEG,
        FOV_MAX_DEG,
      );
    }
  }

  private computeDesired(dt: number, world: CameraWorld): void {
    switch (this.modeId) {
      case 'free_fly':
        this.updateFreeFly(dt, world);
        return;
      case 'chase_360':
        this.updateChase(dt, world);
        return;
      case 'cab_look':
        this.updateCab(dt, world);
        return;
      case 'interior_roam':
        this.updateInterior(dt, world);
        return;
      case 'door_window':
        this.updateDoorWindow(dt, world);
        return;
      case 'platform_walk':
        this.updatePlatformWalk(dt, world);
        return;
    }
  }

  private carMatrix(world: CameraWorld, index: number): Matrix4 {
    const car = world.cars?.[index];
    if (!car) {
      throw new CameraWorldError(
        `${this.modeId} needs world.cars[${index}] (got ${world.cars?.length ?? 0} cars).`,
      );
    }
    return car.matrix;
  }

  /** Writes desired pose = car · local position, car rotation · Ry(−π/2 + ψ) · Rx(θ). */
  private desiredFromCar(matrix: Matrix4, local: Vector3, psi: number, theta: number): void {
    matrix.decompose(this.v2, this.q, this.scaleScratch);
    this.desired.position.copy(local).applyMatrix4(matrix);
    this.q2.setFromEuler(this.euler.set(theta, -Math.PI / 2 + psi, 0, 'YXZ'));
    this.desired.quaternion.copy(this.q).multiply(this.q2);
  }

  private updateFreeFly(dt: number, world: CameraWorld): void {
    const ff = this.ff;
    const inp = this.input;
    const k = inp.keys;
    const anyInput =
      inp.rotateDx !== 0 ||
      inp.rotateDy !== 0 ||
      inp.panDx !== 0 ||
      inp.panDy !== 0 ||
      inp.wheelDelta !== 0 ||
      k.forward ||
      k.back ||
      k.left ||
      k.right ||
      k.up ||
      k.down;
    if (ff.flight && anyInput) {
      // Any user input takes over mid-flight from the exact current state.
      ff.flight = null;
      ff.yawT = ff.yaw.x;
      ff.pitchT = ff.pitch.x;
      ff.logDistT = ff.logDist.x;
      ff.pivot.target.copy(ff.pivot.value);
    }
    const flight = ff.flight;
    if (flight) {
      stepCriticalSpring(flight.u, 1, 1.9, dt);
      if (1 - flight.u.x < 1e-4) {
        flight.u.x = 1;
      }
      const u = flight.u.x;
      const pivot = this.v1.lerpVectors(flight.start, flight.end, u);
      ff.pivot.snap(pivot);
      const dist =
        Math.exp(lerp(Math.log(flight.d0), Math.log(flight.d1), u)) + flight.arc * 4 * u * (1 - u);
      ff.logDist.x = Math.log(dist);
      ff.logDist.v = 0;
      ff.yaw.x = lerp(flight.y0, flight.y1, u);
      ff.yaw.v = 0;
      ff.pitch.x = lerp(flight.p0, flight.p1, u);
      ff.pitch.v = 0;
      ff.yawT = ff.yaw.x;
      ff.pitchT = ff.pitch.x;
      ff.logDistT = ff.logDist.x;
      if (u >= 1) {
        ff.flight = null;
      }
    } else {
      ff.yawT -= inp.rotateDx * 0.0055;
      ff.pitchT = clamp(ff.pitchT + inp.rotateDy * 0.0045, MIN_FF_PITCH, MAX_FF_PITCH);
      if (inp.wheelAdjustsFov) {
        this.applyWheelFov();
      } else if (inp.wheelDelta !== 0) {
        ff.logDistT = clamp(ff.logDistT + inp.wheelDelta * 0.0011, Math.log(3), Math.log(30_000));
      }
      const dist = Math.exp(ff.logDist.x);
      const yaw = ff.yaw.x;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const pan = 0.0012 * dist;
      const t = ff.pivot.target;
      t.x += (-inp.panDx * rightX + inp.panDy * fwdX) * pan;
      t.z += (-inp.panDx * rightZ + inp.panDy * fwdZ) * pan;
      const speed = clamp(dist * 0.6, 5, 2500) * (k.boost ? 4 : 1);
      const f = (k.forward ? 1 : 0) - (k.back ? 1 : 0);
      const r = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      const u = (k.up ? 1 : 0) - (k.down ? 1 : 0);
      t.x += (fwdX * f + rightX * r) * speed * dt;
      t.z += (fwdZ * f + rightZ * r) * speed * dt;
      t.y += u * speed * 0.5 * dt;
      stepCriticalSpring(ff.yaw, ff.yawT, 10, dt);
      stepCriticalSpring(ff.pitch, ff.pitchT, 10, dt);
      stepCriticalSpring(ff.logDist, ff.logDistT, 8, dt);
      ff.pivot.step(7, dt);
    }
    const dist = Math.exp(ff.logDist.x);
    const cp = Math.cos(ff.pitch.x);
    const dir = this.v1.set(cp * Math.sin(ff.yaw.x), Math.sin(ff.pitch.x), cp * Math.cos(ff.yaw.x));
    const pos = this.desired.position.copy(ff.pivot.value).addScaledVector(dir, dist);
    const g = world.ground?.heightAt(pos.x, pos.z) ?? null;
    if (g !== null && pos.y < g + 2) {
      pos.y = g + 2;
    }
    this.m.lookAt(pos, ff.pivot.value, UP);
    this.desired.quaternion.setFromRotationMatrix(this.m);
  }

  private updateChase(dt: number, world: CameraWorld): void {
    const c = this.chase;
    const inp = this.input;
    c.yawT -= inp.rotateDx * 0.006;
    c.pitchT = clamp(c.pitchT + inp.rotateDy * 0.0045, -8 * DEG_TO_RAD, 80 * DEG_TO_RAD);
    if (inp.wheelAdjustsFov) {
      this.applyWheelFov();
    } else if (inp.wheelDelta !== 0) {
      c.logDistT = clamp(c.logDistT + inp.wheelDelta * 0.0011, Math.log(6), Math.log(800));
    }
    stepCriticalSpring(c.yaw, c.yawT, 10, dt);
    stepCriticalSpring(c.pitch, c.pitchT, 10, dt);
    stepCriticalSpring(c.logDist, c.logDistT, 8, dt);
    const matrix = this.carMatrix(world, c.carIndex);
    const target = this.v2.set(0, c.targetHeightM, 0).applyMatrix4(matrix);
    const fwd = this.v1.copy(LOCAL_FORWARD).transformDirection(matrix);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-12) {
      fwd.set(1, 0, 0);
    }
    fwd.normalize();
    const cp = Math.cos(c.pitch.x);
    const fx = cp * Math.cos(c.yaw.x);
    const rx = cp * Math.sin(c.yaw.x);
    // Level orbit frame: forward, up, right = forward × up = (−f.z, 0, f.x).
    const dir = this.v3.set(fwd.x * fx - fwd.z * rx, Math.sin(c.pitch.x), fwd.z * fx + fwd.x * rx);
    dir.normalize();
    const wanted = Math.exp(c.logDist.x);
    const radius = 0.45;
    const hit = world.collider
      ? sweepCast(world.collider, target, dir, wanted + radius, radius)
      : null;
    const allowed = hit === null ? wanted : clamp(hit - radius, 1.2, wanted);
    if (allowed < c.pulled.x) {
      // Never let geometry come between the camera and the train: pull in immediately.
      c.pulled.x = allowed;
      c.pulled.v = 0;
    } else {
      stepCriticalSpring(c.pulled, allowed, 3.2, dt);
    }
    const pos = this.desired.position.copy(target).addScaledVector(dir, c.pulled.x);
    const g = world.ground?.heightAt(pos.x, pos.z) ?? null;
    if (g !== null && pos.y < g + 0.8) {
      pos.y = g + 0.8;
    }
    this.m.lookAt(pos, target, UP);
    this.desired.quaternion.setFromRotationMatrix(this.m);
  }

  /** Current distance of the chase camera from its target after anti-clipping. */
  get chaseDistanceM(): number {
    return this.chase.pulled.x;
  }

  private updateCab(dt: number, world: CameraWorld): void {
    const c = this.cab;
    const inp = this.input;
    c.yawT = clamp(c.yawT - inp.rotateDx * 0.0035, -150 * DEG_TO_RAD, 150 * DEG_TO_RAD);
    c.pitchT = clamp(c.pitchT - inp.rotateDy * 0.003, -55 * DEG_TO_RAD, 45 * DEG_TO_RAD);
    this.applyWheelFov();
    stepCriticalSpring(c.yaw, c.yawT, 14, dt);
    stepCriticalSpring(c.pitch, c.pitchT, 14, dt);
    const [x, y, z] = this.opts.cabEyeLocal;
    this.desiredFromCar(this.carMatrix(world, 0), this.v1.set(x, y, z), c.yaw.x, c.pitch.x);
  }

  private updateInterior(dt: number, world: CameraWorld): void {
    const it = this.interior;
    const inp = this.input;
    const k = inp.keys;
    it.yawT -= inp.rotateDx * 0.0035;
    it.pitchT = clamp(it.pitchT - inp.rotateDy * 0.003, -70 * DEG_TO_RAD, 70 * DEG_TO_RAD);
    this.applyWheelFov();
    const f = (k.forward ? 1 : 0) - (k.back ? 1 : 0);
    const r = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (it.seated && (f !== 0 || r !== 0)) {
      this.stand();
    }
    if (!it.seated && (f !== 0 || r !== 0)) {
      const speed = (k.boost ? 2.4 : 1.2) * dt;
      // Car-local look heading: (cos ψ, −sin ψ) on (X, Z); right of it is (sin ψ, cos ψ).
      const psi = it.yaw.x;
      const mx = Math.cos(psi) * f + Math.sin(psi) * r;
      const mz = -Math.sin(psi) * f + Math.cos(psi) * r;
      const n = Math.hypot(mx, mz) || 1;
      it.walkX = clamp(
        it.walkX + (mx / n) * speed,
        -this.opts.aisleHalfLengthM,
        this.opts.aisleHalfLengthM,
      );
      it.walkZ = clamp(
        it.walkZ + (mz / n) * speed,
        -this.opts.aisleHalfWidthM,
        this.opts.aisleHalfWidthM,
      );
    }
    const seat = this.opts.seatEyeLocal;
    const local = it.seated
      ? this.v3.set(it.seatX, seat.y, it.seatSide === 'R' ? seat.zAbs : -seat.zAbs)
      : this.v3.set(it.walkX, this.opts.standingEyeY, it.walkZ);
    if (!it.localInit) {
      it.local.snap(local);
      it.localInit = true;
    }
    it.local.target.copy(local);
    const value = it.local.step(6, dt);
    stepCriticalSpring(it.yaw, it.yawT, 12, dt);
    stepCriticalSpring(it.pitch, it.pitchT, 12, dt);
    this.desiredFromCar(this.carMatrix(world, it.carIndex), value, it.yaw.x, it.pitch.x);
  }

  private updateDoorWindow(dt: number, world: CameraWorld): void {
    const d = this.door;
    const inp = this.input;
    d.yawT = clamp(d.yawT - inp.rotateDx * 0.0035, -100 * DEG_TO_RAD, 100 * DEG_TO_RAD);
    d.pitchT = clamp(d.pitchT - inp.rotateDy * 0.003, -40 * DEG_TO_RAD, 40 * DEG_TO_RAD);
    this.applyWheelFov();
    stepCriticalSpring(d.yaw, d.yawT, 12, dt);
    stepCriticalSpring(d.pitch, d.pitchT, 12, dt);
    const x = this.opts.doorCentersX[d.index - 1] as number;
    const z = d.side === 'L' ? -this.opts.doorWindowInsetZ : this.opts.doorWindowInsetZ;
    const outward = d.side === 'L' ? Math.PI / 2 : -Math.PI / 2;
    this.desiredFromCar(
      this.carMatrix(world, this.interior.carIndex),
      this.v1.set(x, this.opts.standingEyeY - 0.05, z),
      outward + d.yaw.x,
      d.pitch.x,
    );
  }

  private updatePlatformWalk(dt: number, world: CameraWorld): void {
    const w = this.walk;
    const inp = this.input;
    const k = inp.keys;
    const ground = world.ground ?? null;
    if (w.needsInit) {
      w.needsInit = false;
      const start = w.pendingPosition ?? this.presented.position;
      w.x = start.x;
      w.z = start.z;
      w.pendingPosition = null;
      const view = this.v1.set(0, 0, -1).applyQuaternion(this.presented.quaternion);
      const yaw = w.pendingYaw ?? Math.atan2(-view.x, -view.z);
      w.pendingYaw = null;
      w.yaw.x = yaw;
      w.yaw.v = 0;
      w.yawT = yaw;
      w.pitch.x = 0;
      w.pitch.v = 0;
      w.pitchT = 0;
      w.groundY = ground?.heightAt(w.x, w.z) ?? null;
      w.eye.x =
        w.groundY === null ? this.presented.position.y : w.groundY + this.opts.walkEyeHeightM;
      w.eye.v = 0;
    }
    w.yawT -= inp.rotateDx * 0.0035;
    w.pitchT = clamp(w.pitchT - inp.rotateDy * 0.003, -80 * DEG_TO_RAD, 80 * DEG_TO_RAD);
    this.applyWheelFov();
    stepCriticalSpring(w.yaw, w.yawT, 14, dt);
    stepCriticalSpring(w.pitch, w.pitchT, 14, dt);
    const f = (k.forward ? 1 : 0) - (k.back ? 1 : 0);
    const r = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if ((f !== 0 || r !== 0) && dt > 0) {
      const psi = w.yaw.x;
      const fx = -Math.sin(psi);
      const fz = -Math.cos(psi);
      const rx = Math.cos(psi);
      const rz = -Math.sin(psi);
      let mx = fx * f + rx * r;
      let mz = fz * f + rz * r;
      const n = Math.hypot(mx, mz);
      const speed = (k.boost ? this.opts.runSpeedMps : this.opts.walkSpeedMps) * dt;
      mx = (mx / n) * speed;
      mz = (mz / n) * speed;
      if (!this.tryWalk(mx, mz, world) && !this.tryWalk(mx, 0, world)) {
        this.tryWalk(0, mz, world);
      }
    }
    const eyeTarget = w.groundY === null ? w.eye.x : w.groundY + this.opts.walkEyeHeightM;
    stepCriticalSpring(w.eye, eyeTarget, 12, dt);
    this.desired.position.set(w.x, w.eye.x, w.z);
    this.desired.quaternion.setFromEuler(this.euler.set(w.pitch.x, w.yaw.x, 0, 'YXZ'));
    this.checkStationSockets(world);
  }

  private tryWalk(dx: number, dz: number, world: CameraWorld): boolean {
    if (dx === 0 && dz === 0) {
      return false;
    }
    const w = this.walk;
    const nx = w.x + dx;
    const nz = w.z + dz;
    const h = world.ground?.heightAt(nx, nz) ?? null;
    if (h === null) {
      return false;
    }
    if (w.groundY !== null) {
      if (h - w.groundY > this.opts.maxStepUpM || w.groundY - h > this.opts.maxStepDownM) {
        return false;
      }
    }
    if (world.collider) {
      const len = Math.hypot(dx, dz);
      const base = w.groundY ?? h;
      const origin = this.v2.set(w.x, base + 0.9, w.z);
      const dir = this.v3.set(dx / len, 0, dz / len);
      const hit = world.collider.raycast(origin, dir, len + 0.3);
      if (hit !== null) {
        return false;
      }
    }
    w.x = nx;
    w.z = nz;
    w.groundY = h;
    return true;
  }

  private checkStationSockets(world: CameraWorld): void {
    const sockets = world.stationExplorerSockets;
    if (!sockets || sockets.length === 0) {
      return;
    }
    const w = this.walk;
    const feetY = w.groundY ?? w.eye.x - this.opts.walkEyeHeightM;
    for (const s of sockets) {
      const d = Math.hypot(s.position.x - w.x, s.position.z - w.z);
      const inside = d <= s.radiusM && Math.abs(s.position.y - feetY) <= 4;
      const armed = w.armed.get(s.stationId) ?? true;
      if (inside && armed) {
        w.armed.set(s.stationId, false);
        this.onEnterStationExplorer?.(s.stationId);
      } else if (!inside && d > s.radiusM * 1.5) {
        w.armed.set(s.stationId, true);
      }
    }
  }
}
