import type { CompiledCorridorChunk } from '@senkiro/data-tokyo-3d';
import * as THREE from 'three';

import { hashString32 } from './seed.ts';
import {
  CITY_MATERIAL_SLOTS,
  type CityLodLevel,
  type CityMaterialSlotName,
  type StreetLampLightRecord,
} from './types.ts';

/**
 * Clearance-verified instanced urban vegetation, street lamps, and corridor fences (`W2-S2` M1).
 *
 * - Consumes `W1-S2` `QuantizedTreeInstance[]` directly (already railway-clearance avoided).
 * - Places street lamps and corridor boundary fences strictly on safe `sidewalk`/`curb` edges
 *   after verifying against `RailClearanceGuard` (never intrudes on `rail_bed`, overhead catenary
 *   envelope, `water`, `cutouts` underpasses, or `buildings` footprints).
 * - Emits `InstancedMesh` buffers for low draw-call budgets plus `StreetLampLightRecord[]`
 *   consumed by `W2-S3`'s height-encoded overhead lamp lightmap.
 */

export interface InstancedPropSpec {
  readonly kind:
    | 'tree_trunk'
    | 'tree_canopy'
    | 'street_lamp_pole'
    | 'street_lamp_head'
    | 'rail_fence';
  readonly materialSlot: CityMaterialSlotName;
  readonly geometry: THREE.BufferGeometry;
  readonly matrices: readonly THREE.Matrix4[];
  /** Tile-local placement positions `(x, y, z)` for deterministic clearance verification. */
  readonly placementsLocal: readonly {
    readonly x: number;
    readonly y: number;
    readonly z: number;
  }[];
  readonly trianglesPerInstance: number;
}

export interface BuiltChunkProps {
  readonly chunkId: string;
  readonly lodLevel: CityLodLevel;
  readonly specs: readonly InstancedPropSpec[];
  readonly streetLampLights: readonly StreetLampLightRecord[];
  readonly totalInstanceCount: number;
  readonly drawCallCount: number;
  readonly totalRenderedTriangles: number;
}

export interface ClearanceViolation {
  readonly propKind: InstancedPropSpec['kind'];
  readonly index: number;
  readonly reason: 'rail_bed' | 'water' | 'building' | 'cutout';
  readonly x: number;
  readonly z: number;
}

interface Tri2D {
  readonly ax: number;
  readonly az: number;
  readonly bx: number;
  readonly bz: number;
  readonly cx: number;
  readonly cz: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

interface Poly2D {
  readonly points: readonly { readonly x: number; readonly z: number }[];
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface RailClearanceGuard {
  /** Minimum lateral clearance from any `rail_bed` triangle in metres. */
  readonly minRailClearanceM: number;
  isBlocked(
    localX: number,
    localZ: number,
    extraRadiusM?: number,
  ): 'rail_bed' | 'water' | 'building' | 'cutout' | null;
}

function distSqPointToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq <= 1e-10) {
    return (px - ax) ** 2 + (pz - az) ** 2;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const qx = ax + dx * t;
  const qz = az + dz * t;
  return (px - qx) ** 2 + (pz - qz) ** 2;
}

function pointInTri2D(px: number, pz: number, t: Tri2D): boolean {
  const s1 = (t.bx - t.ax) * (pz - t.az) - (t.bz - t.az) * (px - t.ax);
  const s2 = (t.cx - t.bx) * (pz - t.bz) - (t.cz - t.bz) * (px - t.bx);
  const s3 = (t.ax - t.cx) * (pz - t.cz) - (t.az - t.cz) * (px - t.cx);
  const hasNeg = s1 < -1e-6 || s2 < -1e-6 || s3 < -1e-6;
  const hasPos = s1 > 1e-6 || s2 > 1e-6 || s3 > 1e-6;
  return !(hasNeg && hasPos);
}

function pointNearTri2D(px: number, pz: number, t: Tri2D, marginM: number): boolean {
  if (
    px < t.minX - marginM ||
    px > t.maxX + marginM ||
    pz < t.minZ - marginM ||
    pz > t.maxZ + marginM
  ) {
    return false;
  }
  if (pointInTri2D(px, pz, t)) {
    return true;
  }
  if (marginM <= 0) {
    return false;
  }
  const m2 = marginM * marginM;
  return (
    distSqPointToSegment2D(px, pz, t.ax, t.az, t.bx, t.bz) <= m2 ||
    distSqPointToSegment2D(px, pz, t.bx, t.bz, t.cx, t.cz) <= m2 ||
    distSqPointToSegment2D(px, pz, t.cx, t.cz, t.ax, t.az) <= m2
  );
}

function pointInPoly2D(px: number, pz: number, poly: Poly2D, marginM: number): boolean {
  if (
    px < poly.minX - marginM ||
    px > poly.maxX + marginM ||
    pz < poly.minZ - marginM ||
    pz > poly.maxZ + marginM
  ) {
    return false;
  }
  let inside = false;
  const pts = poly.points;
  const n = pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = pts[i];
    const pj = pts[j];
    if (!pi || !pj) {
      continue;
    }
    if (
      marginM > 0 &&
      distSqPointToSegment2D(px, pz, pj.x, pj.z, pi.x, pi.z) <= marginM * marginM
    ) {
      return true;
    }
    const intersects =
      pi.z > pz !== pj.z > pz && px < ((pj.x - pi.x) * (pz - pi.z)) / (pj.z - pi.z + 1e-12) + pi.x;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

function makeTri2D(v: readonly number[]): Tri2D {
  const ax = v[0] ?? 0;
  const az = v[2] ?? 0;
  const bx = v[3] ?? 0;
  const bz = v[5] ?? 0;
  const cx = v[6] ?? 0;
  const cz = v[8] ?? 0;
  return {
    ax,
    az,
    bx,
    bz,
    cx,
    cz,
    minX: Math.min(ax, bx, cx),
    maxX: Math.max(ax, bx, cx),
    minZ: Math.min(az, bz, cz),
    maxZ: Math.max(az, bz, cz),
  };
}

function makePoly2D(points: readonly { readonly x: number; readonly z: number }[]): Poly2D | null {
  if (points.length < 3) {
    return null;
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of points) {
    if (p.x < minX) {
      minX = p.x;
    }
    if (p.x > maxX) {
      maxX = p.x;
    }
    if (p.z < minZ) {
      minZ = p.z;
    }
    if (p.z > maxZ) {
      maxZ = p.z;
    }
  }
  return { points, minX, maxX, minZ, maxZ };
}

/**
 * Creates a tile-local 2D clearance guard from `W1-S2` chunk surface triangles,
 * building footprints, and underpass cutout shells.
 */
export function createRailClearanceGuard(
  chunk: CompiledCorridorChunk,
  minRailClearanceM = 3.5,
): RailClearanceGuard {
  const railTris: Tri2D[] = [];
  const waterTris: Tri2D[] = [];
  for (const tri of chunk.surfaceTriangles) {
    if (tri.surface === 'rail_bed') {
      railTris.push(makeTri2D(tri.v));
    } else if (tri.surface === 'water') {
      waterTris.push(makeTri2D(tri.v));
    }
  }

  const buildingPolys: Poly2D[] = [];
  for (const b of chunk.buildings) {
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i + 1 < b.footprintLocalXZ.length; i += 2) {
      const x = b.footprintLocalXZ[i];
      const z = b.footprintLocalXZ[i + 1];
      if (x !== undefined && z !== undefined) {
        pts.push({ x, z });
      }
    }
    const poly = makePoly2D(pts);
    if (poly) {
      buildingPolys.push(poly);
    }
  }

  const cutoutPolys: Poly2D[] = [];
  for (const c of chunk.cutouts) {
    const pts = c.ring.map((p) => ({
      x: p.x - chunk.centerLocal.x,
      z: p.z - chunk.centerLocal.z,
    }));
    const poly = makePoly2D(pts);
    if (poly) {
      cutoutPolys.push(poly);
    }
  }

  return {
    minRailClearanceM,
    isBlocked(localX: number, localZ: number, extraRadiusM = 0) {
      const railMargin = minRailClearanceM + extraRadiusM;
      for (const t of railTris) {
        if (pointNearTri2D(localX, localZ, t, railMargin)) {
          return 'rail_bed';
        }
      }
      const waterMargin = 0.5 + extraRadiusM;
      for (const t of waterTris) {
        if (pointNearTri2D(localX, localZ, t, waterMargin)) {
          return 'water';
        }
      }
      const bldgMargin = 0.6 + extraRadiusM;
      for (const p of buildingPolys) {
        if (pointInPoly2D(localX, localZ, p, bldgMargin)) {
          return 'building';
        }
      }
      const cutMargin = 1.0 + extraRadiusM;
      for (const p of cutoutPolys) {
        if (pointInPoly2D(localX, localZ, p, cutMargin)) {
          return 'cutout';
        }
      }
      return null;
    },
  };
}

function geometryTriangleCount(geo: THREE.BufferGeometry): number {
  const index = geo.getIndex();
  if (index) {
    return Math.floor(index.count / 3);
  }
  const pos = geo.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

function createTreeTrunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.14, 0.24, 1.0, 6, 1);
  geo.translate(0, 0.5, 0);
  return geo;
}

function createTreeCanopyGeometry(lodLevel: CityLodLevel): THREE.BufferGeometry {
  const detail = lodLevel === 0 ? 1 : 0;
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  geo.scale(1.0, 0.85, 1.0);
  return geo;
}

function createStreetLampPoleGeometry(): THREE.BufferGeometry {
  // Single compact pole geometry (height 6.5 m)
  const geo = new THREE.CylinderGeometry(0.06, 0.11, 6.5, 6, 1);
  geo.translate(0, 3.25, 0);
  return geo;
}

function createStreetLampHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.68, 0.14, 0.28);
  geo.translate(0.28, 6.45, 0);
  return geo;
}

function createRailFencePostGeometry(): THREE.BufferGeometry {
  // 2.0 m modular corridor safety fence panel
  const geo = new THREE.BoxGeometry(2.0, 1.35, 0.08);
  geo.translate(0, 0.675, 0);
  return geo;
}

/**
 * Builds clearance-verified `InstancedMesh` prop specs and street lamp light descriptors
 * for a 256 m compiled corridor chunk.
 */
export function buildChunkProps(
  chunk: CompiledCorridorChunk,
  lodLevel: CityLodLevel = 0,
): BuiltChunkProps {
  const guard = createRailClearanceGuard(chunk, 3.5);
  const specs: InstancedPropSpec[] = [];
  const streetLampLights: StreetLampLightRecord[] = [];

  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  // 1. Trees from W1-S2 `chunk.trees` (already clearance-avoided, double-checked against guard)
  if (chunk.trees.length > 0) {
    const trunkMatrices: THREE.Matrix4[] = [];
    const canopyMatrices: THREE.Matrix4[] = [];
    const placements: { x: number; y: number; z: number }[] = [];

    for (const tree of chunk.trees) {
      if (guard.isBlocked(tree.x, tree.z, 0.2) !== null) {
        continue;
      }
      const trunkH = Math.max(2.0, tree.heightM * 0.44);
      const canopyY = tree.y + trunkH + tree.canopyRadiusM * 0.45;
      const yaw = ((hashString32(tree.id) & 0xffff) / 65536) * Math.PI * 2;

      dummyPos.set(tree.x, tree.y, tree.z);
      dummyQuat.setFromAxisAngle(upAxis, yaw);
      dummyScale.set(1, trunkH, 1);
      trunkMatrices.push(new THREE.Matrix4().compose(dummyPos, dummyQuat, dummyScale));

      dummyPos.set(tree.x, canopyY, tree.z);
      dummyScale.set(tree.canopyRadiusM, tree.canopyRadiusM * 1.05, tree.canopyRadiusM);
      canopyMatrices.push(new THREE.Matrix4().compose(dummyPos, dummyQuat, dummyScale));

      placements.push({ x: tree.x, y: tree.y, z: tree.z });
    }

    if (trunkMatrices.length > 0) {
      const trunkGeo = createTreeTrunkGeometry();
      const canopyGeo = createTreeCanopyGeometry(lodLevel);
      specs.push({
        kind: 'tree_trunk',
        materialSlot: CITY_MATERIAL_SLOTS.treeTrunk,
        geometry: trunkGeo,
        matrices: trunkMatrices,
        placementsLocal: placements,
        trianglesPerInstance: geometryTriangleCount(trunkGeo),
      });
      specs.push({
        kind: 'tree_canopy',
        materialSlot: CITY_MATERIAL_SLOTS.treeCanopy,
        geometry: canopyGeo,
        matrices: canopyMatrices,
        placementsLocal: placements,
        trianglesPerInstance: geometryTriangleCount(canopyGeo),
      });
    }
  }

  // 2. Street lamps along safe sidewalk/curb locations (LOD0 & LOD1 only; omitted on LOD2)
  if (lodLevel <= 1) {
    const lampPoleMatrices: THREE.Matrix4[] = [];
    const lampHeadMatrices: THREE.Matrix4[] = [];
    const lampPlacements: { x: number; y: number; z: number }[] = [];

    // Deterministic 28 m spacing spatial hash cell along sidewalk/plaza triangles
    const LAMP_SPACING_M = 28;
    const occupiedLampCells = new Set<string>();

    for (let i = 0; i < chunk.surfaceTriangles.length; i++) {
      const tri = chunk.surfaceTriangles[i];
      if (!tri || (tri.surface !== 'sidewalk' && tri.surface !== 'plaza')) {
        continue;
      }
      const v = tri.v;
      const cx = (v[0] + v[3] + v[6]) / 3;
      const cy = (v[1] + v[4] + v[7]) / 3;
      const cz = (v[2] + v[5] + v[8]) / 3;

      const cellKey = `${Math.floor((cx + 128) / LAMP_SPACING_M)}:${Math.floor((cz + 128) / LAMP_SPACING_M)}`;
      if (occupiedLampCells.has(cellKey)) {
        continue;
      }
      if (guard.isBlocked(cx, cz, 0.8) !== null) {
        continue;
      }

      // Limit per-chunk lamp density cleanly (max 16 per 256 m chunk)
      if (lampPlacements.length >= 16) {
        break;
      }
      occupiedLampCells.add(cellKey);

      const worldX = chunk.centerLocal.x + cx;
      const worldZ = chunk.centerLocal.z + cz;
      const lampId = `lamp:${chunk.chunkId}:${cellKey}`;
      const lampHash = hashString32(lampId);
      const yaw = ((lampHash % 4) * Math.PI) / 2;

      dummyPos.set(cx, cy, cz);
      dummyQuat.setFromAxisAngle(upAxis, yaw);
      dummyScale.set(1, 1, 1);
      const m = new THREE.Matrix4().compose(dummyPos, dummyQuat, dummyScale);
      lampPoleMatrices.push(m);
      lampHeadMatrices.push(m.clone());
      lampPlacements.push({ x: cx, y: cy, z: cz });

      const isPlazaLed = tri.surface === 'plaza' || (lampHash & 1) === 0;
      streetLampLights.push({
        id: lampId,
        worldX,
        groundElevationM: cy,
        headElevationM: cy + 6.45,
        worldZ,
        lampKind: isPlazaLed ? 'neutral_led' : 'warm_sodium',
        colorHex: isPlazaLed ? 0xdce8ff : 0xffaa55,
        radiusM: isPlazaLed ? 11.0 : 13.5,
      });
    }

    if (lampPoleMatrices.length > 0) {
      const poleGeo = createStreetLampPoleGeometry();
      const headGeo = createStreetLampHeadGeometry();
      specs.push({
        kind: 'street_lamp_pole',
        materialSlot: CITY_MATERIAL_SLOTS.streetLampPole,
        geometry: poleGeo,
        matrices: lampPoleMatrices,
        placementsLocal: lampPlacements,
        trianglesPerInstance: geometryTriangleCount(poleGeo),
      });
      specs.push({
        kind: 'street_lamp_head',
        materialSlot: CITY_MATERIAL_SLOTS.streetLampHead,
        geometry: headGeo,
        matrices: lampHeadMatrices,
        placementsLocal: lampPlacements,
        trianglesPerInstance: geometryTriangleCount(headGeo),
      });
    }
  }

  // 3. Corridor boundary fence panels (LOD0 only) placed strictly OUTSIDE the rail clearance envelope
  if (lodLevel === 0) {
    const fenceMatrices: THREE.Matrix4[] = [];
    const fencePlacements: { x: number; y: number; z: number }[] = [];
    const occupiedFenceCells = new Set<string>();

    for (const tri of chunk.surfaceTriangles) {
      if (tri.surface !== 'curb' && tri.surface !== 'sidewalk') {
        continue;
      }
      const v = tri.v;
      const cx = (v[0] + v[3] + v[6]) / 3;
      const cy = (v[1] + v[4] + v[7]) / 3;
      const cz = (v[2] + v[5] + v[8]) / 3;

      // Only place boundary fence near the corridor side where rail_bed is 4–7 m away
      const nearRailZone = guard.isBlocked(cx, cz, 3.2) === 'rail_bed';
      if (!nearRailZone) {
        continue;
      }
      // Must NOT violate the strict 3.5 m clearance guard itself!
      if (guard.isBlocked(cx, cz, 0.3) !== null) {
        continue;
      }

      const cellKey = `${Math.floor((cx + 128) / 14)}:${Math.floor((cz + 128) / 14)}`;
      if (occupiedFenceCells.has(cellKey) || fencePlacements.length >= 24) {
        continue;
      }
      occupiedFenceCells.add(cellKey);

      dummyPos.set(cx, cy, cz);
      // Orient fence along north-south corridor axis (+Z)
      dummyQuat.setFromAxisAngle(upAxis, Math.PI * 0.5);
      dummyScale.set(1, 1, 1);
      fenceMatrices.push(new THREE.Matrix4().compose(dummyPos, dummyQuat, dummyScale));
      fencePlacements.push({ x: cx, y: cy, z: cz });
    }

    if (fenceMatrices.length > 0) {
      const fenceGeo = createRailFencePostGeometry();
      specs.push({
        kind: 'rail_fence',
        materialSlot: CITY_MATERIAL_SLOTS.railFence,
        geometry: fenceGeo,
        matrices: fenceMatrices,
        placementsLocal: fencePlacements,
        trianglesPerInstance: geometryTriangleCount(fenceGeo),
      });
    }
  }

  let totalInstanceCount = 0;
  let totalRenderedTriangles = 0;
  for (const spec of specs) {
    totalInstanceCount += spec.matrices.length;
    totalRenderedTriangles += spec.matrices.length * spec.trianglesPerInstance;
  }

  return {
    chunkId: chunk.chunkId,
    lodLevel,
    specs,
    streetLampLights,
    totalInstanceCount,
    drawCallCount: specs.length,
    totalRenderedTriangles,
  };
}

/**
 * Exhaustive clearance compliance audit for tests and QA gates (`W2-S2` M1/M3).
 * Returns an empty array when zero props intrude on tracks, water, cutouts, or buildings.
 */
export function verifyPropsClearanceCompliance(
  chunk: CompiledCorridorChunk,
  props: BuiltChunkProps,
  minRailClearanceM = 3.5,
): readonly ClearanceViolation[] {
  const guard = createRailClearanceGuard(chunk, minRailClearanceM);
  const violations: ClearanceViolation[] = [];

  for (const spec of props.specs) {
    for (let i = 0; i < spec.placementsLocal.length; i++) {
      const p = spec.placementsLocal[i];
      if (!p) {
        continue;
      }
      const blocked = guard.isBlocked(p.x, p.z, 0);
      if (blocked !== null) {
        violations.push({
          propKind: spec.kind,
          index: i,
          reason: blocked,
          x: p.x,
          z: p.z,
        });
      }
    }
  }
  return violations;
}
