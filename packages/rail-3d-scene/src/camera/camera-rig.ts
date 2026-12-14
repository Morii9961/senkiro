import type { LocalMetricPosition, PhysicalTrack, StoppingAnchor } from '@senkiro/contracts';
import { type CarPose, type E235Pose, sampleTrack } from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import type { SceneCameraPreset, SideWindowSide } from '../types.ts';

const DEG_TO_RAD = Math.PI / 180;

export const CAMERA_TRANSITION_MAX_MS = 200;

/**
 * Forward camera sits cleanly ahead of E235 Car 11 lead nose (`cab_front_assembly` max X = +9.82 m,
 * full coupler bbox max X = +10.00 m) with > near (0.25 m) clearance so neither cab nose nor front
 * rim can ever self-occlude or clip the frustum.
 */
export const FORWARD_CAMERA_LOCAL_X = 10.22;
export const FORWARD_CAMERA_LOCAL_Y = 2.6;
export const FORWARD_CAMERA_PITCH_DEG = -2.5;

export interface CameraOpticalSpec {
  readonly fovDeg: number;
  readonly nearM: number;
  readonly farM: number;
}

export const CAMERA_OPTICAL_SPECS: Readonly<Record<SceneCameraPreset, CameraOpticalSpec>> =
  Object.freeze({
    forward: { fovDeg: 52, nearM: 0.25, farM: 6000 },
    side_window: { fovDeg: 54, nearM: 0.08, farM: 4000 },
    platform_side: { fovDeg: 45, nearM: 0.2, farM: 2500 },
    k0_overview: { fovDeg: 45, nearM: 1.0, farM: 6000 },
  });

export interface CameraSnapshot {
  readonly preset: SceneCameraPreset;
  readonly sideWindowSide: SideWindowSide;
  readonly position: LocalMetricPosition;
  readonly target: LocalMetricPosition;
  readonly fovDeg: number;
  readonly nearM: number;
  readonly farM: number;
  readonly transitioning: boolean;
}

export interface CameraRigOptions {
  readonly initialPreset?: SceneCameraPreset;
  readonly initialSideWindowSide?: SideWindowSide;
  readonly sideWindowCarNumber?: number;
  readonly aspect?: number;
  readonly reducedMotion?: boolean;
}

function localToWorld(
  car: CarPose,
  localX: number,
  localY: number,
  localZ: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  return out.set(
    car.center.x + car.forward.x * localX + car.up.x * localY + car.right.x * localZ,
    car.center.y + car.forward.y * localX + car.up.y * localY + car.right.y * localZ,
    car.center.z + car.forward.z * localX + car.up.z * localY + car.right.z * localZ,
  );
}

/**
 * Fixed-preset camera state machine (Forward / Side Window L-R / Platform Side / K0 Overview).
 * - Strictly NO free-flight, NO orbit roaming, NO driving/cab controls.
 * - Switching cameras NEVER resets RunClock, arcSM, solar time, or city random seed.
 */
export class RailCameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private preset: SceneCameraPreset;
  private sideWindowSide: SideWindowSide;
  private readonly sideWindowCarNumber: number;
  private reducedMotion: boolean;

  private readonly currentPos = new THREE.Vector3();
  private readonly currentTarget = new THREE.Vector3();
  private readonly fromPos = new THREE.Vector3();
  private readonly fromTarget = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private transitionElapsedMs = CAMERA_TRANSITION_MAX_MS;
  private initialized = false;

  constructor(options: CameraRigOptions = {}) {
    this.preset = options.initialPreset ?? 'forward';
    this.sideWindowSide = options.initialSideWindowSide ?? 'left';
    this.sideWindowCarNumber = options.sideWindowCarNumber ?? 7;
    this.reducedMotion = options.reducedMotion ?? false;

    const spec = CAMERA_OPTICAL_SPECS[this.preset];
    this.camera = new THREE.PerspectiveCamera(
      spec.fovDeg,
      options.aspect ?? 16 / 9,
      spec.nearM,
      spec.farM,
    );
    this.camera.name = 'senkiro_rail_camera';
  }

  get activePreset(): SceneCameraPreset {
    return this.preset;
  }

  get activeSideWindowSide(): SideWindowSide {
    return this.sideWindowSide;
  }

  get isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    if (enabled) {
      this.transitionElapsedMs = CAMERA_TRANSITION_MAX_MS;
    }
  }

  setAspect(width: number, height: number): void {
    if (width > 0 && height > 0) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }
  }

  setPreset(next: SceneCameraPreset, instant = false): boolean {
    if (next === this.preset && !instant) {
      return false;
    }
    this.preset = next;
    const spec = CAMERA_OPTICAL_SPECS[next];
    this.camera.fov = spec.fovDeg;
    this.camera.near = spec.nearM;
    this.camera.far = spec.farM;
    this.camera.updateProjectionMatrix();

    if (instant || this.reducedMotion || !this.initialized) {
      this.transitionElapsedMs = CAMERA_TRANSITION_MAX_MS;
    } else {
      this.fromPos.copy(this.currentPos);
      this.fromTarget.copy(this.currentTarget);
      this.transitionElapsedMs = 0;
    }
    return true;
  }

  setSideWindowSide(side: SideWindowSide, instant = false): boolean {
    if (side === this.sideWindowSide && !instant) {
      return false;
    }
    this.sideWindowSide = side;
    if (instant || this.reducedMotion || !this.initialized) {
      this.transitionElapsedMs = CAMERA_TRANSITION_MAX_MS;
    } else {
      this.fromPos.copy(this.currentPos);
      this.fromTarget.copy(this.currentTarget);
      this.transitionElapsedMs = 0;
    }
    return true;
  }

  update(params: {
    readonly pose: E235Pose;
    readonly track: PhysicalTrack;
    readonly arrivalStop: StoppingAnchor;
    readonly dtMs: number;
    readonly instant?: boolean;
  }): CameraSnapshot {
    this.computeTargetVectors(params.pose, params.track, params.arrivalStop);

    if (!this.initialized || params.instant || this.reducedMotion) {
      this.currentPos.copy(this.desiredPos);
      this.currentTarget.copy(this.desiredTarget);
      this.transitionElapsedMs = CAMERA_TRANSITION_MAX_MS;
      this.initialized = true;
    } else if (this.transitionElapsedMs < CAMERA_TRANSITION_MAX_MS) {
      this.transitionElapsedMs = Math.min(
        CAMERA_TRANSITION_MAX_MS,
        this.transitionElapsedMs + Math.max(0, params.dtMs),
      );
      const u = this.transitionElapsedMs / CAMERA_TRANSITION_MAX_MS;
      const smooth = u * u * (3 - 2 * u);
      this.currentPos.lerpVectors(this.fromPos, this.desiredPos, smooth);
      this.currentTarget.lerpVectors(this.fromTarget, this.desiredTarget, smooth);
    } else {
      this.currentPos.copy(this.desiredPos);
      this.currentTarget.copy(this.desiredTarget);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
    this.camera.updateMatrixWorld();

    return {
      preset: this.preset,
      sideWindowSide: this.sideWindowSide,
      position: { x: this.currentPos.x, y: this.currentPos.y, z: this.currentPos.z },
      target: { x: this.currentTarget.x, y: this.currentTarget.y, z: this.currentTarget.z },
      fovDeg: this.camera.fov,
      nearM: this.camera.near,
      farM: this.camera.far,
      transitioning: this.transitionElapsedMs < CAMERA_TRANSITION_MAX_MS,
    };
  }

  private computeTargetVectors(
    pose: E235Pose,
    track: PhysicalTrack,
    arrivalStop: StoppingAnchor,
  ): void {
    const leadCar = pose.cars[0];
    if (!leadCar) {
      throw new RangeError('Empty E235Pose passed to RailCameraRig');
    }

    if (this.preset === 'forward') {
      // Positioned cleanly ahead of Car 11 max X (+10.00 m) & cab nose (+9.82 m), pitch -2.5°
      localToWorld(leadCar, FORWARD_CAMERA_LOCAL_X, FORWARD_CAMERA_LOCAL_Y, 0.0, this.desiredPos);
      const pitchRad = FORWARD_CAMERA_PITCH_DEG * DEG_TO_RAD;
      const lookDist = 40;
      localToWorld(
        leadCar,
        FORWARD_CAMERA_LOCAL_X + Math.cos(pitchRad) * lookDist,
        FORWARD_CAMERA_LOCAL_Y + Math.sin(pitchRad) * lookDist,
        0.0,
        this.desiredTarget,
      );
      return;
    }

    if (this.preset === 'side_window') {
      // Standard mid-car (Car 7 default, never Car 10):
      // Left (platform/east): pos (0, 2.48, +0.42) -> target (0, 2.38, -5.00) + 8° forward bias
      // Right (West Shinjuku): mirrored Z
      const host =
        pose.cars.find((c) => c.carNumber === this.sideWindowCarNumber) ?? pose.cars[4] ?? leadCar;
      const zSign = this.sideWindowSide === 'left' ? 1 : -1;
      const lateralDist = 5.42;
      const forwardBiasX = Math.tan(8 * DEG_TO_RAD) * lateralDist;
      localToWorld(host, 0.0, 2.48, 0.42 * zSign, this.desiredPos);
      localToWorld(host, forwardBiasX, 2.38, -5.0 * zSign, this.desiredTarget);
      return;
    }

    if (this.preset === 'platform_side') {
      // Shinjuku Track 14 anchor: 12.0 m aft of lead coupler, 1.40 m inward on left platform
      // (+1.55 m above 1.10 m platform = +2.65 m above railhead), angled 28° toward E235
      const stopS = Math.max(15, Math.min(track.lengthM - 1, arrivalStop.arcSM));
      const anchorS = Math.max(2, stopS - 12.0);
      const p0 = sampleTrack(track, anchorS).position;
      const pAhead = sampleTrack(track, Math.min(track.lengthM, anchorS + 2.0)).position;
      const fwd = new THREE.Vector3(pAhead.x - p0.x, pAhead.y - p0.y, pAhead.z - p0.z).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(fwd, up).normalize();

      // Left platform edge is ~1.525 m left of centerline; +1.40 m safety setback => 2.925 m left (-right)
      const lateralOffset = -(1.525 + 1.4);
      this.desiredPos.set(
        p0.x + right.x * lateralOffset,
        p0.y + 2.65,
        p0.z + right.z * lateralOffset,
      );
      // Angled ~28° forward along train body toward Car 11 / 10 doors & Track 14 sign
      const lookForward = 12.0 * Math.tan(28 * DEG_TO_RAD);
      this.desiredTarget.set(
        p0.x + fwd.x * lookForward - right.x * 0.4,
        p0.y + 2.25,
        p0.z + fwd.z * lookForward - right.z * 0.4,
      );
      return;
    }

    // k0_overview: High-altitude QA overview above Shin-Okubo (H = +160 m, pitch -32° looking SSW)
    const startPt = sampleTrack(track, 0).position;
    const midPt = sampleTrack(track, Math.min(track.lengthM, track.lengthM * 0.5)).position;
    this.desiredPos.set(startPt.x + 85, startPt.y + 160, startPt.z - 120);
    const horizDist = Math.hypot(midPt.x - this.desiredPos.x, midPt.z - this.desiredPos.z);
    const targetY = this.desiredPos.y - horizDist * Math.tan(32 * DEG_TO_RAD);
    this.desiredTarget.set(midPt.x - 40, Math.min(midPt.y, targetY), midPt.z);
  }
}
