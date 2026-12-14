import type { LocalMetricPosition, PhysicalTrack, PhysicalTrackPoint } from '@senkiro/contracts';
import { sampleTrack } from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import type { TrackSweepFrame } from './types.ts';

/**
 * Float64 arc-length frame sampling directly over `@senkiro/rail-3d-core` `sampleTrack`.
 *
 * Guarantees bit-identical end-ring frames across adjacent chunks: both chunks sample
 * the exact same `arcSM` through the same global central-difference window, eliminating
 * seam cracks and normal discontinuities at chunk boundaries.
 */

const WORLD_UP: LocalMetricPosition = { x: 0, y: 1, z: 0 };

function subVec(a: LocalMetricPosition, b: LocalMetricPosition): LocalMetricPosition {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function addVec(a: LocalMetricPosition, b: LocalMetricPosition): LocalMetricPosition {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scaleVec(v: LocalMetricPosition, s: number): LocalMetricPosition {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

function crossVec(a: LocalMetricPosition, b: LocalMetricPosition): LocalMetricPosition {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normVec(v: LocalMetricPosition): number {
  return Math.hypot(v.x, v.y, v.z);
}

function unitVec(v: LocalMetricPosition, fallback: LocalMetricPosition): LocalMetricPosition {
  const len = normVec(v);
  if (!(len > 1e-12) || !Number.isFinite(len)) {
    return fallback;
  }
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Samples a right-handed Float64 orthonormal frame at `arcSM` on `track`.
 *
 * Axis convention (identical to `@senkiro/rail-3d-core` `solveE235Pose`):
 * - `forward`: unit travel tangent (+Z south when heading southbound)
 * - `right`: `normalize(forward × worldUp)` banked by `cantRad` (-X west when southbound)
 * - `up`: `right × forward` (+Y up when level)
 */
export function sampleTrackFrame(track: PhysicalTrack, arcSM: number): TrackSweepFrame {
  const clampedS = Math.max(0, Math.min(track.lengthM, arcSM));
  const { position, cantRad } = sampleTrack(track, clampedS);

  const delta = Math.min(0.25, Math.max(1e-4, track.lengthM * 0.01));
  const sBack = Math.max(0, clampedS - delta);
  const sAhead = Math.min(track.lengthM, clampedS + delta);
  const pBack = sampleTrack(track, sBack).position;
  const pAhead = sampleTrack(track, sAhead).position;

  const forward = unitVec(subVec(pAhead, pBack), { x: 0, y: 0, z: 1 });
  const flatRight = unitVec(crossVec(forward, WORLD_UP), { x: -1, y: 0, z: 0 });
  const unbankedUp = unitVec(crossVec(flatRight, forward), WORLD_UP);

  const cant = Number.isFinite(cantRad) ? cantRad : 0;
  const right =
    cant === 0
      ? flatRight
      : unitVec(
          addVec(scaleVec(flatRight, Math.cos(cant)), scaleVec(unbankedUp, Math.sin(cant))),
          flatRight,
        );
  const up = unitVec(crossVec(right, forward), unbankedUp);

  return {
    arcSM: clampedS,
    position,
    forward,
    right,
    up,
    cantRad: cant,
  };
}

export interface SampleTrackRangeOptions {
  /** Nominal spacing between sweep rings in metres (default 2.0 m). */
  readonly stepM?: number;
  /** Insert exact compiled track vertices inside `(startSM, endSM)` to avoid chord cutting. */
  readonly includeTrackVertices?: boolean;
  /** Minimum spacing to deduplicate interior samples against exact vertices (default 0.05 m). */
  readonly dedupeEpsilonM?: number;
}

/**
 * Samples an ordered, strictly monotonic list of Float64 sweep frames over `[startSM, endSM]`.
 *
 * Always starts at exact `startSM` and ends at exact `endSM` so adjacent chunks share
 * bit-identical end rings.
 */
export function sampleTrackFramesRange(
  track: PhysicalTrack,
  startSM: number,
  endSM: number,
  options: SampleTrackRangeOptions = {},
): TrackSweepFrame[] {
  const s0 = Math.max(0, Math.min(track.lengthM, startSM));
  const s1 = Math.max(0, Math.min(track.lengthM, endSM));
  if (!(s1 > s0)) {
    return [];
  }

  const stepM = Math.max(0.25, options.stepM ?? 2.0);
  const includeTrackVertices = options.includeTrackVertices ?? true;
  const eps = Math.max(1e-4, options.dedupeEpsilonM ?? 0.05);

  const stations: number[] = [s0];
  const span = s1 - s0;
  const segments = Math.max(1, Math.ceil(span / stepM));
  for (let i = 1; i < segments; i += 1) {
    stations.push(s0 + (span * i) / segments);
  }
  stations.push(s1);

  if (includeTrackVertices) {
    for (const pt of track.points) {
      if (pt.arcSM > s0 + eps && pt.arcSM < s1 - eps) {
        stations.push(pt.arcSM);
      }
    }
  }

  stations.sort((a, b) => a - b);

  // Deduplicate while strictly preserving exact s0 and s1 endpoints
  const unique: number[] = [s0];
  for (let i = 1; i < stations.length - 1; i += 1) {
    const candidate = stations[i];
    const prev = unique[unique.length - 1];
    if (
      candidate !== undefined &&
      prev !== undefined &&
      candidate - prev >= eps &&
      s1 - candidate >= eps
    ) {
      unique.push(candidate);
    }
  }
  unique.push(s1);

  return unique.map((s) => sampleTrackFrame(track, s));
}

/**
 * Computes a pure right-handed rigid `THREE.Matrix4` (`det === +1`, zero negative scale)
 * placing an asset anchored at `frame` with optional lateral/vertical/longitudinal offsets.
 *
 * - `flipHeading = false`: local `+X = +forward`, `+Y = +up`, `+Z = +right`
 *   (matches `railTop` heroes and east-side platforms like Shinjuku Track 14 where `+Z` faces west track).
 * - `flipHeading = true`: rotates 180° around `up`, so local `+X = -forward`, `+Y = +up`, `+Z = -right`
 *   (matches west-side platforms like Shin-Okubo Track 2 where `+Z` faces east track without negative scale).
 */
export function buildFrameMatrix(
  frame: TrackSweepFrame,
  options: {
    readonly longitudinalOffsetM?: number;
    readonly lateralOffsetM?: number;
    readonly verticalOffsetM?: number;
    readonly flipHeading?: boolean | undefined;
    readonly origin?: LocalMetricPosition | undefined;
  } = {},
): THREE.Matrix4 {
  const longOff = options.longitudinalOffsetM ?? 0;
  const latOff = options.lateralOffsetM ?? 0;
  const vertOff = options.verticalOffsetM ?? 0;
  const ox = options.origin?.x ?? 0;
  const oy = options.origin?.y ?? 0;
  const oz = options.origin?.z ?? 0;

  const px =
    frame.position.x +
    frame.forward.x * longOff +
    frame.right.x * latOff +
    frame.up.x * vertOff -
    ox;
  const py =
    frame.position.y +
    frame.forward.y * longOff +
    frame.right.y * latOff +
    frame.up.y * vertOff -
    oy;
  const pz =
    frame.position.z +
    frame.forward.z * longOff +
    frame.right.z * latOff +
    frame.up.z * vertOff -
    oz;

  const sign = options.flipHeading ? -1 : 1;
  const eX = new THREE.Vector3(
    frame.forward.x * sign,
    frame.forward.y * sign,
    frame.forward.z * sign,
  );
  const eY = new THREE.Vector3(frame.up.x, frame.up.y, frame.up.z);
  const eZ = new THREE.Vector3(frame.right.x * sign, frame.right.y * sign, frame.right.z * sign);

  const matrix = new THREE.Matrix4().makeBasis(eX, eY, eZ);
  matrix.setPosition(px, py, pz);
  return matrix;
}

/**
 * Extends a compiled `PhysicalTrack` northward along its initial heading when a caller
 * passes an unbuffered track and needs seamless continuity with W1-S2's 240 m CP-02 buffer.
 */
export function extendTrackWithNorthBuffer(
  track: PhysicalTrack,
  extensionM: number,
): { readonly track: PhysicalTrack; readonly arcShiftM: number } {
  if (!(extensionM > 0) || track.points.length < 2) {
    return { track, arcShiftM: 0 };
  }

  const p0 = track.points[0] as PhysicalTrackPoint;
  const p1 = track.points[1] as PhysicalTrackPoint;
  const dir = unitVec(subVec(p1.position, p0.position), { x: 0, y: 0, z: 1 });
  const horiz = Math.hypot(dir.x, dir.z);
  const horizDir =
    horiz > 1e-9 ? { x: dir.x / horiz, y: 0, z: dir.z / horiz } : { x: 0, y: 0, z: 1 };

  const northStartPos: LocalMetricPosition = {
    x: p0.position.x - horizDir.x * extensionM,
    y: p0.position.y,
    z: p0.position.z - horizDir.z * extensionM,
  };

  const shiftedPoints: PhysicalTrackPoint[] = [
    {
      position: northStartPos,
      arcSM: 0,
      elevation: { ...p0.elevation },
      cantRad: p0.cantRad,
    },
    ...track.points.map((pt) => ({
      ...pt,
      arcSM: pt.arcSM + extensionM,
    })),
  ];

  return {
    arcShiftM: extensionM,
    track: {
      ...track,
      lengthM: track.lengthM + extensionM,
      points: shiftedPoints,
    },
  };
}
