/**
 * V2-W1-S3 · Free 3D camera for the Tokyo sandbox and the hero dioramas (V2 visual rule #3).
 *
 * - `sandbox_orbit`: damped orbit (left drag), ground-plane pan (right drag / two fingers),
 *   damped dolly (wheel / pinch), 12°–85° tilt, low-altitude swoop, terrain anti-penetration,
 *   eight-hub fly-to and click-to-follow trains (free 360° orbit while following; panning away
 *   releases the lock).
 * - `diorama_free`: one-tap shot presets (forward / side window / platform / street corner /
 *   aerial) plus fully unlocked orbit, 360° eye-height head turning and wheel push/pull.
 *
 * Pure Three.js maths: no DOM access inside the rig. `bindFreeCameraControls` wires standard
 * pointer / wheel / keyboard events and removes every listener on `dispose()`.
 */
import type { LocalMetricPosition, SpatialFrameSpec } from '@senkiro/contracts';
import { TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import { TOKYO_HUB_FLY_TO_ANCHORS, TOKYO_HUB_IDS, type TokyoHubId } from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';

import type { DomEventTargetLike, GpuResourceRegistry } from '../gpu/lifecycle.ts';

const DEG = Math.PI / 180;

export type FreeCameraMode = 'sandbox_orbit' | 'diorama_free';
export type FreeCameraControl = 'orbit' | 'look';
export const DIORAMA_SHOT_IDS = [
  'forward',
  'side_window',
  'platform',
  'street_corner',
  'aerial',
] as const;
export type DioramaShotId = (typeof DIORAMA_SHOT_IDS)[number];

export interface Vec3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface DioramaShot {
  readonly position: Vec3Like;
  readonly target: Vec3Like;
  /** `look` turns the head around a fixed eye point (platform eye height). */
  readonly control: FreeCameraControl;
  readonly fovDeg?: number;
}

export interface FollowAnchor extends Vec3Like {
  readonly headingDeg?: number;
}

export type FollowAnchorProvider = () => FollowAnchor | null;

/** `(eastM, northM)` in EPSG:6677 → TP ground height. */
export type GroundElevationSampler = (eastM: number, northM: number) => number;

export interface FreeCameraRigOptions {
  readonly mode?: FreeCameraMode;
  readonly reducedMotion?: boolean;
  readonly frame?: SpatialFrameSpec;
  readonly sampleGroundElevationTpM?: GroundElevationSampler;
  readonly minGroundClearanceM?: number;
  /** Exponential convergence rate of damped input (1/s). */
  readonly dampingPerSecond?: number;
  readonly minDistanceM?: number;
  readonly maxDistanceM?: number;
  readonly minTiltDeg?: number;
  readonly maxTiltDeg?: number;
  readonly flyDurationMs?: number;
  readonly fovDeg?: number;
  readonly aspect?: number;
  readonly initialTarget?: Vec3Like;
  readonly initialDistanceM?: number;
  readonly initialAzimuthDeg?: number;
  readonly initialTiltDeg?: number;
  readonly dioramaShots?: Partial<Record<DioramaShotId, DioramaShot>>;
}

export const FREE_CAMERA_DEFAULTS = Object.freeze({
  minGroundClearanceM: 1.5,
  dampingPerSecond: 8,
  minDistanceM: 8,
  maxDistanceM: 40_000,
  minTiltDeg: 12,
  maxTiltDeg: 85,
  flyDurationMs: 1600,
  fovDeg: 50,
  hubDistanceM: 900,
  hubTiltDeg: 38,
  followDistanceM: 260,
  followTiltDeg: 22,
  swoopDistanceM: 140,
  lookPitchLimitDeg: 80,
  rotateRadPerPx: 0.005,
  keyRotateDeg: 5,
  keyPanFraction: 0.04,
  wheelDollyPerPx: 0.0015,
});

export type FreeCameraTuning = { readonly [K in keyof typeof FREE_CAMERA_DEFAULTS]: number };

export interface FreeCameraSnapshot {
  readonly mode: FreeCameraMode;
  readonly control: FreeCameraControl;
  readonly position: LocalMetricPosition;
  readonly target: LocalMetricPosition;
  readonly distanceM: number;
  readonly azimuthDeg: number;
  /** Elevation of the camera above the target's horizon (positive looks down). */
  readonly tiltDeg: number;
  readonly fovDeg: number;
  readonly flying: boolean;
  readonly followingId: string | null;
  readonly shot: DioramaShotId | null;
  readonly groundClamped: boolean;
  readonly reducedMotion: boolean;
}

interface FlightKey {
  readonly target: THREE.Vector3;
  readonly distance: number;
  readonly azimuth: number;
  readonly tilt: number;
}

interface Flight {
  readonly from: FlightKey;
  readonly to: FlightKey;
  readonly durationMs: number;
  elapsedMs: number;
  readonly onArrive?: () => void;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Schematic default shots around a hero anchor; scenes replace them with authored ones. */
export function createDioramaShots(
  anchor: Vec3Like,
  trackHeadingDeg: number,
  platformEyeHeightM = 1.6,
): Record<DioramaShotId, DioramaShot> {
  const h = trackHeadingDeg * DEG;
  // Local frame: +x east, −z north. Forward along the track heading; right is 90° clockwise.
  const fx = Math.sin(h);
  const fz = -Math.cos(h);
  const rx = Math.cos(h);
  const rz = Math.sin(h);
  const at = (f: number, r: number, up: number) => ({
    x: anchor.x + fx * f + rx * r,
    y: anchor.y + up,
    z: anchor.z + fz * f + rz * r,
  });
  return {
    forward: { position: at(-30, 0, 4.2), target: at(150, 0, 2.5), control: 'orbit', fovDeg: 52 },
    side_window: { position: at(0, 0.9, 2.4), target: at(10, 60, 2), control: 'look', fovDeg: 54 },
    platform: {
      position: at(0, -4.5, platformEyeHeightM),
      target: at(60, 0, 2),
      control: 'look',
      fovDeg: 60,
    },
    street_corner: {
      position: at(-70, 90, 1.6),
      target: at(0, 0, 10),
      control: 'orbit',
      fovDeg: 55,
    },
    aerial: { position: at(-180, -120, 190), target: at(0, 0, 0), control: 'orbit', fovDeg: 45 },
  };
}

export class FreeCameraRig {
  private modeValue: FreeCameraMode;
  private controlValue: FreeCameraControl = 'orbit';
  private reducedMotionValue: boolean;
  private readonly frame: SpatialFrameSpec;
  private readonly groundSampler: GroundElevationSampler | undefined;
  private readonly opts: FreeCameraTuning;
  private readonly shots: Partial<Record<DioramaShotId, DioramaShot>>;

  private readonly target = new THREE.Vector3();
  private distance: number;
  private azimuth: number;
  private tilt: number;
  private fov: number;
  aspect: number;

  // Pending damped input.
  private pendingAzimuth = 0;
  private pendingTilt = 0;
  private pendingLogDistance = 0;
  private readonly pendingPan = new THREE.Vector3();

  private flight: Flight | null = null;
  private follow: {
    readonly id: string;
    readonly provider: FollowAnchorProvider;
    blend: number;
  } | null = null;
  private shotValue: DioramaShotId | null = null;
  private groundClampedValue = false;
  private readonly position = new THREE.Vector3();
  private readonly home: FlightKey;
  private groundSampleCount = 0;

  constructor(options: FreeCameraRigOptions = {}) {
    const d = FREE_CAMERA_DEFAULTS;
    this.opts = {
      ...d,
      minGroundClearanceM: options.minGroundClearanceM ?? d.minGroundClearanceM,
      dampingPerSecond: options.dampingPerSecond ?? d.dampingPerSecond,
      minDistanceM: options.minDistanceM ?? d.minDistanceM,
      maxDistanceM: options.maxDistanceM ?? d.maxDistanceM,
      minTiltDeg: options.minTiltDeg ?? d.minTiltDeg,
      maxTiltDeg: options.maxTiltDeg ?? d.maxTiltDeg,
      flyDurationMs: options.flyDurationMs ?? d.flyDurationMs,
    };
    if (!(this.opts.minTiltDeg >= 0 && this.opts.minTiltDeg < this.opts.maxTiltDeg)) {
      throw new RangeError('Invalid tilt range');
    }
    if (!(this.opts.minDistanceM > 0 && this.opts.minDistanceM < this.opts.maxDistanceM)) {
      throw new RangeError('Invalid distance range');
    }
    this.modeValue = options.mode ?? 'sandbox_orbit';
    this.reducedMotionValue = options.reducedMotion ?? false;
    this.frame = options.frame ?? TOKYO_CORRIDOR_FRAME;
    this.groundSampler = options.sampleGroundElevationTpM;
    this.shots = { ...options.dioramaShots };
    this.fov = options.fovDeg ?? this.opts.fovDeg;
    this.aspect = options.aspect ?? 16 / 9;
    const t = options.initialTarget ?? { x: 0, y: 0, z: 0 };
    this.target.set(t.x, t.y, t.z);
    this.distance = clamp(
      options.initialDistanceM ?? 2500,
      this.opts.minDistanceM,
      this.opts.maxDistanceM,
    );
    this.azimuth = wrapAngle((options.initialAzimuthDeg ?? 0) * DEG);
    this.tilt = clamp(
      (options.initialTiltDeg ?? 45) * DEG,
      this.opts.minTiltDeg * DEG,
      this.opts.maxTiltDeg * DEG,
    );
    this.home = this.key();
    this.recomputePosition();
  }

  get mode(): FreeCameraMode {
    return this.modeValue;
  }

  get control(): FreeCameraControl {
    return this.controlValue;
  }

  get reducedMotion(): boolean {
    return this.reducedMotionValue;
  }

  /** Number of terrain samples taken (tests use it to prove the anti-penetration callback). */
  get groundSamples(): number {
    return this.groundSampleCount;
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotionValue = enabled;
    if (enabled && this.flight) {
      this.finishFlight();
    }
  }

  setMode(mode: FreeCameraMode): void {
    if (mode === this.modeValue) {
      return;
    }
    this.modeValue = mode;
    this.cancelInput();
    this.flight = null;
    this.follow = null;
    this.controlValue = 'orbit';
    this.shotValue = null;
    if (mode === 'sandbox_orbit') {
      this.tilt = clamp(this.tilt, this.opts.minTiltDeg * DEG, this.opts.maxTiltDeg * DEG);
      this.recomputePosition();
    }
  }

  setDioramaShots(shots: Partial<Record<DioramaShotId, DioramaShot>>): void {
    Object.assign(this.shots, shots);
  }

  // ---------------------------------------------------------------- input (damped)

  /** Left drag / arrow-style rotation, in pixels. */
  rotate(dxPx: number, dyPx: number): void {
    this.interruptFlight();
    this.pendingAzimuth -= dxPx * this.opts.rotateRadPerPx;
    this.pendingTilt += dyPx * this.opts.rotateRadPerPx;
  }

  rotateBy(dAzimuthDeg: number, dTiltDeg: number): void {
    this.interruptFlight();
    this.pendingAzimuth += dAzimuthDeg * DEG;
    this.pendingTilt += dTiltDeg * DEG;
  }

  /**
   * Right drag / two-finger pan in pixels. In `sandbox_orbit` the pan runs in the ground plane
   * (map-style); while following a train, panning releases the lock.
   */
  pan(dxPx: number, dyPx: number, viewportHeightPx: number): void {
    if (!(viewportHeightPx > 0)) {
      throw new RangeError('Viewport height must be positive');
    }
    this.interruptFlight();
    if (this.follow && Math.hypot(dxPx, dyPx) > 0) {
      this.releaseFollow();
    }
    const worldPerPx = (2 * this.distance * Math.tan((this.fov * DEG) / 2)) / viewportHeightPx;
    this.panWorld(-dxPx * worldPerPx, dyPx * worldPerPx);
  }

  /**
   * Pan by world metres along camera-right / ground-forward. In `look` control this strafes the
   * eye point (the target follows); otherwise it moves the orbit pivot.
   */
  panWorld(rightM: number, forwardM: number): void {
    const right = new THREE.Vector3(Math.cos(this.azimuth), 0, -Math.sin(this.azimuth));
    const forward = new THREE.Vector3(-Math.sin(this.azimuth), 0, -Math.cos(this.azimuth));
    this.pendingPan.addScaledVector(right, rightM).addScaledVector(forward, forwardM);
  }

  /** Wheel / pinch: positive `delta` pulls back, negative pushes in (log-distance, damped). */
  dolly(delta: number): void {
    this.interruptFlight();
    this.pendingLogDistance += delta * this.opts.wheelDollyPerPx;
  }

  /** Smoothly bring the tilt to `deg` (clamped to 12°–85° in the sandbox). */
  setTilt(deg: number): void {
    this.interruptFlight();
    this.pendingTilt = this.clampTilt(deg * DEG) - this.tilt;
  }

  /** Low-altitude oblique swoop towards the current target. */
  swoop(): void {
    this.flyTo({
      target: this.target.clone(),
      distance: Math.max(this.opts.minDistanceM, this.opts.swoopDistanceM),
      azimuth: this.azimuth,
      tilt: this.clampTilt(this.opts.minTiltDeg * DEG),
    });
  }

  // ---------------------------------------------------------------- fly-to / follow / shots

  hubTarget(hub: TokyoHubId): THREE.Vector3 {
    const anchor = TOKYO_HUB_FLY_TO_ANCHORS[hub];
    if (!anchor) {
      throw new RangeError(`Unknown hub ${hub}`);
    }
    const x = anchor.epsg6677.eastM - this.frame.origin.eastM;
    const z = this.frame.origin.northM - anchor.epsg6677.northM;
    return new THREE.Vector3(x, this.groundAtLocal(x, z) ?? this.target.y, z);
  }

  /** One-tap smooth flight to one of the eight Tokyo hubs (instant under reduced motion). */
  flyToHub(hub: TokyoHubId, options: { distanceM?: number; tiltDeg?: number } = {}): void {
    if (this.modeValue !== 'sandbox_orbit') {
      this.setMode('sandbox_orbit');
    }
    this.releaseFollow();
    this.flyTo({
      target: this.hubTarget(hub),
      distance: clamp(
        options.distanceM ?? this.opts.hubDistanceM,
        this.opts.minDistanceM,
        this.opts.maxDistanceM,
      ),
      azimuth: this.azimuth,
      tilt: this.clampTilt((options.tiltDeg ?? this.opts.hubTiltDeg) * DEG),
    });
  }

  /** Lock onto a moving anchor (e.g. a clicked train). Orbit and dolly stay free. */
  followTrain(
    id: string,
    provider: FollowAnchorProvider,
    options: { distanceM?: number; tiltDeg?: number } = {},
  ): boolean {
    const anchor = provider();
    if (!anchor) {
      return false;
    }
    this.cancelInput();
    this.flight = null;
    this.follow = { id, provider, blend: this.reducedMotionValue ? 1 : 0 };
    this.distance = clamp(
      options.distanceM ?? this.opts.followDistanceM,
      this.opts.minDistanceM,
      this.opts.maxDistanceM,
    );
    this.tilt = this.clampTilt((options.tiltDeg ?? this.opts.followTiltDeg) * DEG);
    if (this.reducedMotionValue) {
      this.target.set(anchor.x, anchor.y, anchor.z);
    }
    this.recomputePosition();
    return true;
  }

  releaseFollow(): void {
    this.follow = null;
  }

  get followingId(): string | null {
    return this.follow?.id ?? null;
  }

  /** Diorama quick shot reset (flies, or jumps under reduced motion). */
  setDioramaShot(id: DioramaShotId): void {
    const shot = this.shots[id];
    if (!shot) {
      throw new RangeError(`No diorama shot "${id}" configured`);
    }
    if (this.modeValue !== 'diorama_free') {
      this.setMode('diorama_free');
    }
    this.releaseFollow();
    const target = new THREE.Vector3(shot.target.x, shot.target.y, shot.target.z);
    const offset = new THREE.Vector3(shot.position.x, shot.position.y, shot.position.z).sub(target);
    const distance = Math.max(offset.length(), 0.5);
    const azimuth = Math.atan2(offset.x, offset.z);
    const tilt = Math.asin(clamp(offset.y / distance, -1, 1));
    if (shot.fovDeg !== undefined) {
      this.fov = shot.fovDeg;
    }
    this.flyTo({ target, distance, azimuth, tilt }, () => {
      this.controlValue = shot.control;
    });
    this.shotValue = id;
    if (this.reducedMotionValue) {
      this.controlValue = shot.control;
    }
  }

  /** Esc: drop follow lock, stop any flight and pending motion. */
  cancel(): void {
    this.releaseFollow();
    this.flight = null;
    this.cancelInput();
  }

  /** Home / R: back to the initial sandbox view, or the active diorama shot. */
  reset(): void {
    if (this.modeValue === 'diorama_free' && this.shotValue) {
      this.setDioramaShot(this.shotValue);
      return;
    }
    this.releaseFollow();
    this.flyTo({ ...this.home, target: this.home.target.clone() });
  }

  get flying(): boolean {
    return this.flight !== null;
  }

  // ---------------------------------------------------------------- frame update

  update(dtS: number): FreeCameraSnapshot {
    if (!(Number.isFinite(dtS) && dtS >= 0)) {
      throw new RangeError('Invalid frame delta');
    }
    if (this.flight) {
      this.flight.elapsedMs += dtS * 1000;
      const u =
        this.flight.durationMs <= 0
          ? 1
          : clamp(this.flight.elapsedMs / this.flight.durationMs, 0, 1);
      const e = easeInOutCubic(u);
      const { from, to } = this.flight;
      this.target.copy(from.target).lerp(to.target, e);
      this.distance = Math.exp(
        Math.log(from.distance) + (Math.log(to.distance) - Math.log(from.distance)) * e,
      );
      this.azimuth = wrapAngle(from.azimuth + wrapAngle(to.azimuth - from.azimuth) * e);
      this.tilt = from.tilt + (to.tilt - from.tilt) * e;
      if (u >= 1) {
        this.finishFlight();
      }
    } else {
      const k = this.reducedMotionValue ? 1 : 1 - Math.exp(-this.opts.dampingPerSecond * dtS);
      const dAz = this.pendingAzimuth * k;
      const dTilt = this.pendingTilt * k;
      const dLog = this.pendingLogDistance * k;
      this.pendingAzimuth -= dAz;
      this.pendingTilt -= dTilt;
      this.pendingLogDistance -= dLog;
      const panStep = this.pendingPan.clone().multiplyScalar(k);
      this.pendingPan.sub(panStep);

      if (this.controlValue === 'look') {
        // Head turn around the fixed eye point; pan/dolly move the eye.
        const eye = this.position.clone().add(panStep);
        this.azimuth = wrapAngle(this.azimuth + dAz);
        this.tilt = clamp(
          this.tilt + dTilt,
          -this.opts.lookPitchLimitDeg * DEG,
          this.opts.lookPitchLimitDeg * DEG,
        );
        const back = this.offsetDirection();
        eye.addScaledVector(back, (Math.exp(dLog) - 1) * this.distance);
        this.target.copy(eye).addScaledVector(back, -this.distance);
      } else {
        this.azimuth = wrapAngle(this.azimuth + dAz);
        this.tilt = this.clampTilt(this.tilt + dTilt);
        this.distance = clamp(
          this.distance * Math.exp(dLog),
          this.opts.minDistanceM,
          this.opts.maxDistanceM,
        );
        this.target.add(panStep);
        if (this.modeValue === 'sandbox_orbit' && panStep.lengthSq() > 0) {
          const ground = this.groundAtLocal(this.target.x, this.target.z);
          if (ground !== null) {
            this.target.y = ground;
          }
        }
      }
    }
    if (this.follow) {
      const anchor = this.follow.provider();
      if (!anchor) {
        this.follow = null;
      } else {
        const k = this.reducedMotionValue ? 1 : 1 - Math.exp(-6 * dtS);
        this.follow.blend = Math.min(1, this.follow.blend + (1 - this.follow.blend) * k);
        const anchorV = new THREE.Vector3(anchor.x, anchor.y, anchor.z);
        if (this.follow.blend > 0.999) {
          this.follow.blend = 1;
        }
        this.target.lerp(anchorV, this.follow.blend);
      }
    }
    if (this.controlValue === 'look') {
      this.position.copy(this.target).addScaledVector(this.offsetDirection(), this.distance);
      this.clampToGround();
    } else {
      this.recomputePosition();
    }
    return this.snapshot();
  }

  applyTo(camera: THREE.PerspectiveCamera): void {
    camera.position.copy(this.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.target);
    camera.fov = this.fov;
    camera.aspect = this.aspect;
    camera.near = this.modeValue === 'diorama_free' ? 0.1 : 1;
    camera.far = this.modeValue === 'diorama_free' ? 6000 : 80_000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  snapshot(): FreeCameraSnapshot {
    return {
      mode: this.modeValue,
      control: this.controlValue,
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      target: { x: this.target.x, y: this.target.y, z: this.target.z },
      distanceM: this.distance,
      azimuthDeg: this.azimuth / DEG,
      tiltDeg: this.tilt / DEG,
      fovDeg: this.fov,
      flying: this.flight !== null,
      followingId: this.follow?.id ?? null,
      shot: this.shotValue,
      groundClamped: this.groundClampedValue,
      reducedMotion: this.reducedMotionValue,
    };
  }

  // ---------------------------------------------------------------- internals

  private key(): FlightKey {
    return {
      target: this.target.clone(),
      distance: this.distance,
      azimuth: this.azimuth,
      tilt: this.tilt,
    };
  }

  private flyTo(to: FlightKey, onArrive?: () => void): void {
    this.cancelInput();
    this.controlValue = 'orbit';
    const duration = this.reducedMotionValue ? 0 : this.opts.flyDurationMs;
    this.flight = {
      from: this.key(),
      to,
      durationMs: duration,
      elapsedMs: 0,
      ...(onArrive && { onArrive }),
    };
    if (duration === 0) {
      this.update(0);
    }
  }

  private finishFlight(): void {
    const flight = this.flight;
    if (!flight) {
      return;
    }
    this.target.copy(flight.to.target);
    this.distance = flight.to.distance;
    this.azimuth = wrapAngle(flight.to.azimuth);
    this.tilt = flight.to.tilt;
    this.flight = null;
    flight.onArrive?.();
  }

  /** User input wins over an in-progress flight: freeze where the flight currently is. */
  private interruptFlight(): void {
    this.flight = null;
  }

  private cancelInput(): void {
    this.pendingAzimuth = 0;
    this.pendingTilt = 0;
    this.pendingLogDistance = 0;
    this.pendingPan.set(0, 0, 0);
  }

  private clampTilt(rad: number): number {
    if (this.modeValue === 'diorama_free') {
      return clamp(rad, -this.opts.lookPitchLimitDeg * DEG, 89 * DEG);
    }
    return clamp(rad, this.opts.minTiltDeg * DEG, this.opts.maxTiltDeg * DEG);
  }

  /** Unit vector from target to camera. */
  private offsetDirection(): THREE.Vector3 {
    const c = Math.cos(this.tilt);
    return new THREE.Vector3(
      c * Math.sin(this.azimuth),
      Math.sin(this.tilt),
      c * Math.cos(this.azimuth),
    );
  }

  private recomputePosition(): void {
    this.position.copy(this.target).addScaledVector(this.offsetDirection(), this.distance);
    this.clampToGround();
  }

  private groundAtLocal(x: number, z: number): number | null {
    if (!this.groundSampler) {
      return null;
    }
    this.groundSampleCount += 1;
    const h = this.groundSampler(this.frame.origin.eastM + x, this.frame.origin.northM - z);
    return Number.isFinite(h) ? h : null;
  }

  private clampToGround(): void {
    const ground = this.groundAtLocal(this.position.x, this.position.z);
    const floor = (ground ?? Number.NEGATIVE_INFINITY) + this.opts.minGroundClearanceM;
    this.groundClampedValue = this.position.y < floor;
    if (this.groundClampedValue) {
      this.position.y = floor;
    }
  }
}

// -------------------------------------------------------------------- DOM binding

export interface PointerLikeEvent {
  readonly pointerId: number;
  readonly button: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly shiftKey?: boolean;
  preventDefault?(): void;
}

export interface WheelLikeEvent {
  readonly deltaY: number;
  /** 0 = pixels, 1 = lines, 2 = pages. */
  readonly deltaMode?: number;
  preventDefault?(): void;
}

export interface KeyLikeEvent {
  readonly code: string;
  preventDefault?(): void;
}

export interface ViewportRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface FreeCameraBindingOptions {
  /** Keyboard events source (defaults to the pointer element; give it `tabindex`). */
  readonly keyboardTarget?: DomEventTargetLike;
  /** Optional engine registry so listener counts show up in GPU/DOM audits. */
  readonly registry?: GpuResourceRegistry;
  readonly getViewportRect?: () => ViewportRect;
  /** Called on a click (press + release within the slop) with normalised device coords. */
  readonly onPick?: (ndcX: number, ndcY: number) => void;
  readonly clickSlopPx?: number;
}

export interface FreeCameraBinding {
  readonly listenerCount: number;
  dispose(): void;
}

const HUB_KEYS: readonly string[] = [
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
];

/** Wire pointer / wheel / keyboard events to a rig. `dispose()` removes every listener. */
export function bindFreeCameraControls(
  rig: FreeCameraRig,
  element: DomEventTargetLike,
  options: FreeCameraBindingOptions = {},
): FreeCameraBinding {
  const pointers = new Map<number, { x: number; y: number; button: number; shift: boolean }>();
  let press: { x: number; y: number; moved: number } | null = null;
  let pinchDistance: number | null = null;
  const slop = options.clickSlopPx ?? 5;
  const rect = (): ViewportRect => {
    if (options.getViewportRect) {
      return options.getViewportRect();
    }
    const el = element as unknown as { getBoundingClientRect?: () => ViewportRect };
    return el.getBoundingClientRect?.() ?? { left: 0, top: 0, width: 1, height: 1 };
  };
  const removers: (() => void)[] = [];
  const listen = (target: DomEventTargetLike, type: string, handler: (event: never) => void) => {
    const listener = handler as unknown as EventListener;
    if (options.registry) {
      removers.push(options.registry.trackDomListener(target, type, listener));
    } else {
      target.addEventListener(type, listener);
      removers.push(() => target.removeEventListener(type, listener));
    }
  };

  const midpoint = () => {
    let x = 0;
    let y = 0;
    for (const p of pointers.values()) {
      x += p.x;
      y += p.y;
    }
    return { x: x / pointers.size, y: y / pointers.size };
  };
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;
  };

  listen(element, 'pointerdown', (event: PointerLikeEvent) => {
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      button: event.button,
      shift: event.shiftKey ?? false,
    });
    press = pointers.size === 1 ? { x: event.clientX, y: event.clientY, moved: 0 } : null;
    pinchDistance = spread();
  });

  listen(element, 'pointermove', (event: PointerLikeEvent) => {
    const p = pointers.get(event.pointerId);
    if (!p) {
      return;
    }
    const before = midpoint();
    const dx = event.clientX - p.x;
    const dy = event.clientY - p.y;
    p.x = event.clientX;
    p.y = event.clientY;
    if (press) {
      press.moved = Math.max(
        press.moved,
        Math.hypot(event.clientX - press.x, event.clientY - press.y),
      );
    }
    const height = Math.max(1, rect().height);
    if (pointers.size >= 2) {
      const after = midpoint();
      rig.pan(after.x - before.x, after.y - before.y, height);
      const now = spread();
      if (pinchDistance !== null && now !== null && now > 0) {
        rig.dolly(-Math.log(now / pinchDistance) / FREE_CAMERA_DEFAULTS.wheelDollyPerPx);
      }
      pinchDistance = now;
      return;
    }
    if (p.button === 2 || (p.button === 0 && p.shift)) {
      rig.pan(dx, dy, height);
    } else if (p.button === 0) {
      rig.rotate(dx, dy);
    }
  });

  const release = (event: PointerLikeEvent) => {
    const p = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    pinchDistance = spread();
    if (
      p &&
      press &&
      p.button === 0 &&
      press.moved <= slop &&
      pointers.size === 0 &&
      options.onPick
    ) {
      const r = rect();
      options.onPick(
        ((event.clientX - r.left) / r.width) * 2 - 1,
        -((event.clientY - r.top) / r.height) * 2 + 1,
      );
    }
    if (pointers.size === 0) {
      press = null;
    }
  };
  listen(element, 'pointerup', release);
  listen(element, 'pointercancel', (event: PointerLikeEvent) => {
    pointers.delete(event.pointerId);
    press = null;
    pinchDistance = spread();
  });

  listen(element, 'wheel', (event: WheelLikeEvent) => {
    event.preventDefault?.();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    rig.dolly(event.deltaY * scale);
  });

  listen(element, 'contextmenu', (event: { preventDefault?(): void }) => {
    event.preventDefault?.();
  });

  listen(options.keyboardTarget ?? element, 'keydown', (event: KeyLikeEvent) => {
    const step = rig.snapshot().distanceM * FREE_CAMERA_DEFAULTS.keyPanFraction;
    const turn = FREE_CAMERA_DEFAULTS.keyRotateDeg;
    let handled = true;
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        rig.panWorld(0, step);
        break;
      case 'ArrowDown':
      case 'KeyS':
        rig.panWorld(0, -step);
        break;
      case 'ArrowLeft':
      case 'KeyA':
        rig.panWorld(-step, 0);
        break;
      case 'ArrowRight':
      case 'KeyD':
        rig.panWorld(step, 0);
        break;
      case 'KeyQ':
        rig.rotateBy(turn, 0);
        break;
      case 'KeyE':
        rig.rotateBy(-turn, 0);
        break;
      case 'KeyR':
        rig.rotateBy(0, turn);
        break;
      case 'KeyF':
        rig.rotateBy(0, -turn);
        break;
      case 'Equal':
      case 'NumpadAdd':
      case 'PageUp':
        rig.dolly(-120);
        break;
      case 'Minus':
      case 'NumpadSubtract':
      case 'PageDown':
        rig.dolly(120);
        break;
      case 'Escape':
        rig.cancel();
        break;
      case 'Home':
      case 'KeyH':
        rig.reset();
        break;
      default: {
        const hubIndex = HUB_KEYS.indexOf(event.code);
        if (hubIndex >= 0 && rig.mode === 'sandbox_orbit') {
          rig.flyToHub(TOKYO_HUB_IDS[hubIndex] as TokyoHubId);
        } else {
          handled = false;
        }
      }
    }
    if (handled) {
      event.preventDefault?.();
    }
  });

  const count = removers.length;
  let disposed = false;
  return {
    listenerCount: count,
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const remove of removers.splice(0)) {
        remove();
      }
      pointers.clear();
      press = null;
    },
  };
}

/** Read `prefers-reduced-motion` when a `matchMedia` is available (browser), else `false`. */
export function prefersReducedMotion(
  matchMedia: ((query: string) => { matches: boolean }) | undefined = (
    globalThis as { matchMedia?: (query: string) => { matches: boolean } }
  ).matchMedia,
): boolean {
  return matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
