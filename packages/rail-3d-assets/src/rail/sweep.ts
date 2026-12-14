import type { LocalMetricPosition } from '@senkiro/contracts';
import * as THREE from 'three';

import type { TrackSweepFrame } from './types.ts';

/**
 * General-purpose metric-UV cross-section sweep engine (independent implementation
 * inspired by Technical Research §2.1 & §7).
 *
 * Features:
 * - Evaluates all ring vertices in Float64 before subtracting optional chunk origin into Float32.
 * - Metric U along cross-section perimeter (m) and continuous absolute metric `V = arcSM / vTileLengthM`.
 * - Shared end-ring invariant: ring 0 and final ring vertices are deterministic from boundary frames.
 * - Optional per-segment hard edges for crisp rail/ballast/viaduct/platform normals.
 * - Optional closed-loop caps and baked vertex colors for M3 opaque-paint batching.
 */

export interface SweepProfilePoint {
  /** Signed lateral coordinate along `frame.right` (m). */
  readonly u: number;
  /** Signed vertical coordinate along `frame.up` (m). */
  readonly v: number;
  /** Optional explicit metric texture U override; defaults to cumulative perimeter (m). */
  readonly texU?: number;
}

export interface SweepProfileSpec {
  readonly name: string;
  readonly points: readonly SweepProfilePoint[];
  /** Connect last point back to first point to form a closed perimeter. */
  readonly closed: boolean;
  /** Longitudinal UV repeat span in metres (`V = arcSM / vTileLengthM`). */
  readonly vTileLengthM: number;
  /** Transverse UV repeat span in metres (`U = perimeterM / uTileLengthM`, default 1.0). */
  readonly uTileLengthM?: number;
  /** Split vertices across profile corners for crisp flat-panel normals (default true). */
  readonly splitHardEdges?: boolean;
  /** Add triangulated end caps on closed profiles (default false so chunk seams stay open). */
  readonly capStart?: boolean;
  readonly capEnd?: boolean;
  /** Additional constant offset applied in frame local `(right, up)` space. */
  readonly lateralOffsetM?: number;
  readonly verticalOffsetM?: number;
  /** Optional dynamic offset callback evaluated in Float64 at each ring (e.g. messenger wire sag). */
  readonly frameOffset?: (frame: TrackSweepFrame) => {
    readonly lateralM?: number;
    readonly verticalM?: number;
  };
  /** Reverse triangle winding if profile points are authored clockwise. */
  readonly flipWinding?: boolean;
}

export interface SweepOptions {
  /** Optional tile-local origin subtracted in Float64 before writing Float32 attributes. */
  readonly origin?: LocalMetricPosition | undefined;
  /** Optional constant RGB vertex color baked for opaque-paint batching compatibility. */
  readonly vertexColorHex?: number | undefined;
}

export interface SweptGeometryResult {
  readonly geometry: THREE.BufferGeometry;
  readonly ringCount: number;
  readonly ringVertexCount: number;
  readonly triangleCount: number;
  readonly startArcSM: number;
  readonly endArcSM: number;
  readonly startV: number;
  readonly endV: number;
  /** Exact Float64 world-space positions of the first and last swept rings for seam checks. */
  readonly startRingWorld: readonly LocalMetricPosition[];
  readonly endRingWorld: readonly LocalMetricPosition[];
}

export interface SeamCheckMetrics {
  readonly maxPositionErrorM: number;
  readonly maxUvVError: number;
  readonly ringPointCountMatches: boolean;
}

function evalProfilePointWorld(frame: TrackSweepFrame, u: number, v: number): LocalMetricPosition {
  return {
    x: frame.position.x + frame.right.x * u + frame.up.x * v,
    y: frame.position.y + frame.right.y * u + frame.up.y * v,
    z: frame.position.z + frame.right.z * u + frame.up.z * v,
  };
}

function buildCumulativeTexU(points: readonly SweepProfilePoint[], closed: boolean): number[] {
  const result: number[] = [];
  let accum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i] as SweepProfilePoint;
    if (i > 0) {
      const prev = points[i - 1] as SweepProfilePoint;
      accum += Math.hypot(pt.u - prev.u, pt.v - prev.v);
    }
    result.push(pt.texU ?? accum);
  }
  if (closed && points.length >= 2) {
    const last = points[points.length - 1] as SweepProfilePoint;
    const first = points[0] as SweepProfilePoint;
    accum += Math.hypot(first.u - last.u, first.v - last.v);
    result.push(accum);
  }
  return result;
}

function computeSegmentNormal2D(
  a: SweepProfilePoint,
  b: SweepProfilePoint,
  flipWinding: boolean,
): { readonly nu: number; readonly nv: number } {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const len = Math.hypot(du, dv);
  if (!(len > 1e-12)) {
    return { nu: 0, nv: 1 };
  }
  // Right-handed outward normal for CCW profile in (u = right, v = up)
  const sign = flipWinding ? -1 : 1;
  return { nu: (dv / len) * sign, nv: (-du / len) * sign };
}

function ensureProfileWinding(points: readonly SweepProfilePoint[], closed: boolean): number {
  if (!closed || points.length < 3) {
    return 1;
  }
  let area2 = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i] as SweepProfilePoint;
    const b = points[(i + 1) % points.length] as SweepProfilePoint;
    area2 += a.u * b.v - b.u * a.v;
  }
  return area2 >= 0 ? 1 : -1;
}

/**
 * Sweeps a 2D cross-section profile along an ordered list of Float64 `TrackSweepFrame` rings.
 */
export function sweepProfileAlongFrames(
  frames: readonly TrackSweepFrame[],
  profile: SweepProfileSpec,
  options: SweepOptions = {},
): SweptGeometryResult {
  const minProfilePoints = profile.closed ? 3 : 2;
  if (frames.length < 2 || profile.points.length < minProfilePoints) {
    const empty = new THREE.BufferGeometry();
    empty.name = profile.name;
    empty.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('uv', new THREE.Float32BufferAttribute([], 2));
    return {
      geometry: empty,
      ringCount: frames.length,
      ringVertexCount: 0,
      triangleCount: 0,
      startArcSM: frames[0]?.arcSM ?? 0,
      endArcSM: frames[frames.length - 1]?.arcSM ?? 0,
      startV: 0,
      endV: 0,
      startRingWorld: [],
      endRingWorld: [],
    };
  }

  const vTile = Math.max(1e-4, profile.vTileLengthM);
  const uTile = Math.max(1e-4, profile.uTileLengthM ?? 1.0);
  const splitHardEdges = profile.splitHardEdges ?? true;
  const baseLat = profile.lateralOffsetM ?? 0;
  const baseVert = profile.verticalOffsetM ?? 0;
  const ox = options.origin?.x ?? 0;
  const oy = options.origin?.y ?? 0;
  const oz = options.origin?.z ?? 0;

  // Normalize closed profile orientation so outward normals point away from interior
  const areaSign = ensureProfileWinding(profile.points, profile.closed);
  const flipWinding = Boolean(profile.flipWinding) !== areaSign < 0;

  const pts = profile.points;
  const segCount = profile.closed ? pts.length : pts.length - 1;
  const rawTexU = buildCumulativeTexU(pts, profile.closed);

  // Build ring vertex layout
  interface RingSlot {
    readonly ptIndex: number;
    readonly texU: number;
    readonly nu: number;
    readonly nv: number;
  }

  const ringSlots: RingSlot[] = [];
  const segSlotPairs: readonly [number, number][] = [];
  const mutablePairs: [number, number][] = [];

  if (splitHardEdges) {
    for (let s = 0; s < segCount; s += 1) {
      const i0 = s;
      const i1 = (s + 1) % pts.length;
      const p0 = pts[i0] as SweepProfilePoint;
      const p1 = pts[i1] as SweepProfilePoint;
      const { nu, nv } = computeSegmentNormal2D(p0, p1, flipWinding);
      const u0 = (rawTexU[s] ?? 0) / uTile;
      const u1 = (rawTexU[s + 1] ?? u0) / uTile;
      const slotA = ringSlots.length;
      ringSlots.push({ ptIndex: i0, texU: u0, nu, nv });
      const slotB = ringSlots.length;
      ringSlots.push({ ptIndex: i1, texU: u1, nu, nv });
      mutablePairs.push([slotA, slotB]);
    }
  } else {
    // Smooth averaged normals across adjacent profile segments
    const smoothNormals: { nu: number; nv: number }[] = pts.map(() => ({ nu: 0, nv: 0 }));
    for (let s = 0; s < segCount; s += 1) {
      const i0 = s;
      const i1 = (s + 1) % pts.length;
      const { nu, nv } = computeSegmentNormal2D(
        pts[i0] as SweepProfilePoint,
        pts[i1] as SweepProfilePoint,
        flipWinding,
      );
      const n0 = smoothNormals[i0];
      const n1 = smoothNormals[i1];
      if (n0) {
        n0.nu += nu;
        n0.nv += nv;
      }
      if (n1) {
        n1.nu += nu;
        n1.nv += nv;
      }
    }
    const normalized = smoothNormals.map((n) => {
      const len = Math.hypot(n.nu, n.nv);
      return len > 1e-12 ? { nu: n.nu / len, nv: n.nv / len } : { nu: 0, nv: 1 };
    });

    const slotCount = profile.closed ? pts.length + 1 : pts.length;
    for (let i = 0; i < slotCount; i += 1) {
      const ptIdx = i % pts.length;
      const n = normalized[ptIdx] ?? { nu: 0, nv: 1 };
      ringSlots.push({
        ptIndex: ptIdx,
        texU: (rawTexU[i] ?? 0) / uTile,
        nu: n.nu,
        nv: n.nv,
      });
    }
    for (let s = 0; s < segCount; s += 1) {
      mutablePairs.push([s, s + 1]);
    }
  }
  const slotPairs: readonly [number, number][] =
    mutablePairs.length > 0 ? mutablePairs : segSlotPairs;

  const ringVertexCount = ringSlots.length;
  const ringCount = frames.length;

  const capTriCount =
    profile.closed && pts.length >= 3
      ? (profile.capStart ? pts.length - 2 : 0) + (profile.capEnd ? pts.length - 2 : 0)
      : 0;
  const capVertCount =
    profile.closed && pts.length >= 3
      ? (profile.capStart ? pts.length : 0) + (profile.capEnd ? pts.length : 0)
      : 0;

  const totalVerts = ringCount * ringVertexCount + capVertCount;
  const bodyTriCount = (ringCount - 1) * segCount * 2;
  const totalIndices = (bodyTriCount + capTriCount) * 3;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices =
    totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  const startRingWorld: LocalMetricPosition[] = [];
  const endRingWorld: LocalMetricPosition[] = [];

  for (let r = 0; r < ringCount; r += 1) {
    const frame = frames[r] as TrackSweepFrame;
    const dyn = profile.frameOffset?.(frame);
    const latOffset = baseLat + (dyn?.lateralM ?? 0);
    const vertOffset = baseVert + (dyn?.verticalM ?? 0);
    const vCoord = frame.arcSM / vTile;

    const ringBase = r * ringVertexCount;
    for (let k = 0; k < ringVertexCount; k += 1) {
      const slot = ringSlots[k] as RingSlot;
      const pt = pts[slot.ptIndex] as SweepProfilePoint;
      const world = evalProfilePointWorld(frame, pt.u + latOffset, pt.v + vertOffset);

      if (r === 0) {
        startRingWorld.push(world);
      }
      if (r === ringCount - 1) {
        endRingWorld.push(world);
      }

      const vi = ringBase + k;
      positions[vi * 3] = world.x - ox;
      positions[vi * 3 + 1] = world.y - oy;
      positions[vi * 3 + 2] = world.z - oz;

      const nx = frame.right.x * slot.nu + frame.up.x * slot.nv;
      const ny = frame.right.y * slot.nu + frame.up.y * slot.nv;
      const nz = frame.right.z * slot.nu + frame.up.z * slot.nv;
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen > 1e-12) {
        normals[vi * 3] = nx / nLen;
        normals[vi * 3 + 1] = ny / nLen;
        normals[vi * 3 + 2] = nz / nLen;
      } else {
        normals[vi * 3] = frame.up.x;
        normals[vi * 3 + 1] = frame.up.y;
        normals[vi * 3 + 2] = frame.up.z;
      }

      uvs[vi * 2] = slot.texU;
      uvs[vi * 2 + 1] = vCoord;
    }
  }

  let idxCursor = 0;
  for (let r = 0; r < ringCount - 1; r += 1) {
    const row0 = r * ringVertexCount;
    const row1 = (r + 1) * ringVertexCount;
    for (const [sA, sB] of slotPairs) {
      const a0 = row0 + sA;
      const b0 = row0 + sB;
      const a1 = row1 + sA;
      const b1 = row1 + sB;
      if (flipWinding) {
        indices[idxCursor++] = a0;
        indices[idxCursor++] = a1;
        indices[idxCursor++] = b1;
        indices[idxCursor++] = a0;
        indices[idxCursor++] = b1;
        indices[idxCursor++] = b0;
      } else {
        indices[idxCursor++] = a0;
        indices[idxCursor++] = b1;
        indices[idxCursor++] = a1;
        indices[idxCursor++] = a0;
        indices[idxCursor++] = b0;
        indices[idxCursor++] = b1;
      }
    }
  }

  // Optional start / end caps for closed profiles (convex fan triangulation)
  let capVertCursor = ringCount * ringVertexCount;
  const appendCap = (frame: TrackSweepFrame, isEnd: boolean) => {
    const dyn = profile.frameOffset?.(frame);
    const latOffset = baseLat + (dyn?.lateralM ?? 0);
    const vertOffset = baseVert + (dyn?.verticalM ?? 0);
    const baseVertex = capVertCursor;
    const nSign = isEnd ? 1 : -1;
    const nx = frame.forward.x * nSign;
    const ny = frame.forward.y * nSign;
    const nz = frame.forward.z * nSign;

    for (let i = 0; i < pts.length; i += 1) {
      const pt = pts[i] as SweepProfilePoint;
      const world = evalProfilePointWorld(frame, pt.u + latOffset, pt.v + vertOffset);
      const vi = capVertCursor++;
      positions[vi * 3] = world.x - ox;
      positions[vi * 3 + 1] = world.y - oy;
      positions[vi * 3 + 2] = world.z - oz;
      normals[vi * 3] = nx;
      normals[vi * 3 + 1] = ny;
      normals[vi * 3 + 2] = nz;
      uvs[vi * 2] = pt.u / uTile;
      uvs[vi * 2 + 1] = pt.v / uTile;
    }

    const reverseCap = isEnd !== flipWinding;
    for (let i = 1; i < pts.length - 1; i += 1) {
      if (reverseCap) {
        indices[idxCursor++] = baseVertex;
        indices[idxCursor++] = baseVertex + i + 1;
        indices[idxCursor++] = baseVertex + i;
      } else {
        indices[idxCursor++] = baseVertex;
        indices[idxCursor++] = baseVertex + i;
        indices[idxCursor++] = baseVertex + i + 1;
      }
    }
  };

  if (profile.closed && pts.length >= 3) {
    if (profile.capStart) {
      appendCap(frames[0] as TrackSweepFrame, false);
    }
    if (profile.capEnd) {
      appendCap(frames[ringCount - 1] as TrackSweepFrame, true);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.name = profile.name;
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  if (options.vertexColorHex !== undefined) {
    const c = new THREE.Color(options.vertexColorHex);
    const colors = new Float32Array(totalVerts * 3);
    for (let i = 0; i < totalVerts; i += 1) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const firstFrame = frames[0] as TrackSweepFrame;
  const lastFrame = frames[ringCount - 1] as TrackSweepFrame;

  return {
    geometry,
    ringCount,
    ringVertexCount,
    triangleCount: bodyTriCount + capTriCount,
    startArcSM: firstFrame.arcSM,
    endArcSM: lastFrame.arcSM,
    startV: firstFrame.arcSM / vTile,
    endV: lastFrame.arcSM / vTile,
    startRingWorld,
    endRingWorld,
  };
}

/**
 * Measures maximum vertex seam gap (m) and UV-V discontinuity between the end ring
 * of `firstChunk` and the start ring of `nextChunk`.
 */
export function measureSweepSeamContinuity(
  firstChunk: SweptGeometryResult,
  nextChunk: SweptGeometryResult,
): SeamCheckMetrics {
  const endA = firstChunk.endRingWorld;
  const startB = nextChunk.startRingWorld;
  if (endA.length !== startB.length || endA.length === 0) {
    return {
      maxPositionErrorM: Number.POSITIVE_INFINITY,
      maxUvVError: Number.POSITIVE_INFINITY,
      ringPointCountMatches: false,
    };
  }

  let maxPosErr = 0;
  for (let i = 0; i < endA.length; i += 1) {
    const a = endA[i] as LocalMetricPosition;
    const b = startB[i] as LocalMetricPosition;
    const dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    if (dist > maxPosErr) {
      maxPosErr = dist;
    }
  }

  return {
    maxPositionErrorM: maxPosErr,
    maxUvVError: Math.abs(firstChunk.endV - nextChunk.startV),
    ringPointCountMatches: true,
  };
}

/**
 * Verifies every position, normal, and UV component of a `BufferGeometry` is finite (no NaN/Infinity).
 */
export function verifyGeometryFinite(geometry: THREE.BufferGeometry): boolean {
  for (const attrName of ['position', 'normal', 'uv', 'color'] as const) {
    const attr = geometry.getAttribute(attrName);
    if (!attr) {
      continue;
    }
    const arr = attr.array;
    for (let i = 0; i < arr.length; i += 1) {
      if (!Number.isFinite(arr[i])) {
        return false;
      }
    }
  }
  return true;
}
