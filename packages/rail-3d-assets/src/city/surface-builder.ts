import type {
  CompiledCorridorChunk,
  CutoutShellBoundary,
  QuantizedSurfaceTriangle,
  SurfaceClass,
} from '@senkiro/data-tokyo-3d';
import * as THREE from 'three';

import {
  CITY_MATERIAL_SLOTS,
  type CityMaterialSlotName,
  SURFACE_CLASS_TO_MATERIAL_SLOT,
  SURFACE_MATERIAL_SPECS,
} from './types.ts';

/**
 * Co-triangulated draped surface & underpass cutout geometry builder (`W2-S2` M1).
 *
 * Root fix for Lab A Symptoms #1 (White Ground) and #3 (Ground Z-Fighting):
 * - Directly consumes `W1-S2`'s co-triangulated `QuantizedSurfaceTriangle[]` and partitions
 *   triangles strictly 1:1 by `SurfaceClass` into disjoint meshes — NEVER stacks roads,
 *   sidewalks, or curbs as second coplanar meshes above terrain.
 * - Uses world-metric continuous UVs (`(worldX, worldZ) / tilePeriodM`) so 256 m chunk seams
 *   have zero texture jump.
 * - Converts world-local `CutoutShellBoundary` coordinates into tile-local space for recessed
 *   underpass retaining walls and sunken roadway floors.
 */

export interface BuiltSurfaceBucket {
  readonly surface: SurfaceClass;
  readonly materialSlot: CityMaterialSlotName;
  readonly geometry: THREE.BufferGeometry;
  readonly triangleCount: number;
}

export interface BuiltCutoutShellGeometry {
  readonly materialSlot: CityMaterialSlotName;
  readonly geometry: THREE.BufferGeometry;
  readonly triangleCount: number;
  readonly cutoutCount: number;
}

export interface BuiltChunkSurfaces {
  readonly chunkId: string;
  readonly buckets: readonly BuiltSurfaceBucket[];
  readonly cutoutShell: BuiltCutoutShellGeometry | null;
  readonly totalSurfaceTriangles: number;
  readonly totalCutoutTriangles: number;
}

const ORDERED_SURFACE_CLASSES: readonly SurfaceClass[] = [
  'terrain',
  'road',
  'sidewalk',
  'curb',
  'rail_bed',
  'water',
  'plaza',
];

function computeUpwardNormal(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): readonly [number, number, number, boolean] {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = cx - ax;
  const vy = cy - ay;
  const vz = cz - az;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len <= 1e-8) {
    return [0, 1, 0, false];
  }
  nx /= len;
  ny /= len;
  nz /= len;
  if (ny < 0) {
    return [-nx, -ny, -nz, true];
  }
  return [nx, ny, nz, false];
}

function buildSurfaceBucketGeometry(
  surface: SurfaceClass,
  triangles: readonly QuantizedSurfaceTriangle[],
  centerX: number,
  centerZ: number,
): THREE.BufferGeometry {
  const triCount = triangles.length;
  const positions = new Float32Array(triCount * 9);
  const normals = new Float32Array(triCount * 9);
  const uvs = new Float32Array(triCount * 6);
  const colors = new Float32Array(triCount * 9);

  const spec = SURFACE_MATERIAL_SPECS[surface];
  const invPeriod = 1 / spec.tilePeriodM;

  for (let i = 0; i < triCount; i++) {
    const tri = triangles[i];
    if (!tri) {
      continue;
    }
    const v = tri.v;
    const ax = v[0];
    const ay = v[1];
    const az = v[2];
    let bx = v[3];
    let by = v[4];
    let bz = v[5];
    let cx = v[6];
    let cy = v[7];
    let cz = v[8];

    const [nx, ny, nz, flipped] = computeUpwardNormal(ax, ay, az, bx, by, bz, cx, cy, cz);
    if (flipped) {
      const tx = bx;
      const ty = by;
      const tz = bz;
      bx = cx;
      by = cy;
      bz = cz;
      cx = tx;
      cy = ty;
      cz = tz;
    }

    const pOff = i * 9;
    positions[pOff] = ax;
    positions[pOff + 1] = ay;
    positions[pOff + 2] = az;
    positions[pOff + 3] = bx;
    positions[pOff + 4] = by;
    positions[pOff + 5] = bz;
    positions[pOff + 6] = cx;
    positions[pOff + 7] = cy;
    positions[pOff + 8] = cz;

    for (let k = 0; k < 3; k++) {
      normals[pOff + k * 3] = nx;
      normals[pOff + k * 3 + 1] = ny;
      normals[pOff + k * 3 + 2] = nz;
    }

    // World-metric continuous UVs across 256 m chunk boundaries.
    const uvOff = i * 6;
    uvs[uvOff] = (centerX + ax) * invPeriod;
    uvs[uvOff + 1] = (centerZ + az) * invPeriod;
    uvs[uvOff + 2] = (centerX + bx) * invPeriod;
    uvs[uvOff + 3] = (centerZ + bz) * invPeriod;
    uvs[uvOff + 4] = (centerX + cx) * invPeriod;
    uvs[uvOff + 5] = (centerZ + cz) * invPeriod;

    // Subtle linear vertex tint modulation (stays strictly below white; adds slope greening on terrain).
    let r = 1.0;
    let g = 1.0;
    let b = 1.0;
    if (surface === 'terrain') {
      const slopeFactor = Math.min(1, Math.max(0, (1 - ny) * 18));
      // Muted green embankment tint on steeper rail/terrace slopes, neutral urban earth on flat areas
      r = 0.94 - slopeFactor * 0.14;
      g = 0.96 + slopeFactor * 0.04;
      b = 0.92 - slopeFactor * 0.16;
    } else if (surface === 'road') {
      r = 0.98;
      g = 0.98;
      b = 1.0;
    }

    for (let k = 0; k < 3; k++) {
      colors[pOff + k * 3] = r;
      colors[pOff + k * 3 + 1] = g;
      colors[pOff + k * 3 + 2] = b;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function buildCutoutShellGeometry(
  cutouts: readonly CutoutShellBoundary[],
  centerX: number,
  centerZ: number,
): BuiltCutoutShellGeometry | null {
  if (cutouts.length === 0) {
    return null;
  }

  const posList: number[] = [];
  const normList: number[] = [];
  const uvList: number[] = [];

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    nx: number,
    ny: number,
    nz: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    u2: number,
    v2: number,
  ) => {
    posList.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normList.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uvList.push(u0, v0, u1, v1, u2, v2);
  };

  for (const cutout of cutouts) {
    if (cutout.ring.length < 3 || cutout.boundaryEdges.length === 0) {
      continue;
    }

    // Compute centroid of the recessed underpass opening in tile-local XZ
    let cx = 0;
    let cz = 0;
    for (const pt of cutout.ring) {
      cx += pt.x - centerX;
      cz += pt.z - centerZ;
    }
    cx /= cutout.ring.length;
    cz /= cutout.ring.length;

    // 1. Vertical retaining walls along each boundary edge (normals point INWARD into the pit)
    let accumU = 0;
    for (const edge of cutout.boundaryEdges) {
      const sx = edge.startTop.x - centerX;
      const sy = edge.startTop.y;
      const sz = edge.startTop.z - centerZ;
      const ex = edge.endTop.x - centerX;
      const ey = edge.endTop.y;
      const ez = edge.endTop.z - centerZ;
      const floorY = edge.floorElevationM;

      const edgeLen = Math.hypot(ex - sx, ez - sz);
      if (edgeLen <= 1e-4) {
        continue;
      }

      // Compute horizontal normal pointing toward pit centroid
      const dx = (ex - sx) / edgeLen;
      const dz = (ez - sz) / edgeLen;
      let nx = -dz;
      let nz = dx;
      const midX = (sx + ex) * 0.5;
      const midZ = (sz + ez) * 0.5;
      const toCenterDot = nx * (cx - midX) + nz * (cz - midZ);
      const flip = toCenterDot < 0;
      if (flip) {
        nx = -nx;
        nz = -nz;
      }

      const u0 = accumU * 0.25;
      const u1 = (accumU + edgeLen) * 0.25;
      const vTopS = Math.max(0, sy - floorY) * 0.25;
      const vTopE = Math.max(0, ey - floorY) * 0.25;
      accumU += edgeLen;

      if (!flip) {
        // CCW when viewed from pit interior
        pushTri(sx, floorY, sz, ex, floorY, ez, ex, ey, ez, nx, 0, nz, u0, 0, u1, 0, u1, vTopE);
        pushTri(sx, floorY, sz, ex, ey, ez, sx, sy, sz, nx, 0, nz, u0, 0, u1, vTopE, u0, vTopS);
      } else {
        pushTri(ex, floorY, ez, sx, floorY, sz, sx, sy, sz, nx, 0, nz, u1, 0, u0, 0, u0, vTopS);
        pushTri(ex, floorY, ez, sx, sy, sz, ex, ey, ez, nx, 0, nz, u1, 0, u0, vTopS, u1, vTopE);
      }
    }

    // 2. Recessed floor slab fan at `floorElevationM` (normal pointing +Y)
    const floorY = cutout.floorElevationM;
    const localRing = cutout.ring.map((p) => ({ x: p.x - centerX, z: p.z - centerZ }));
    let area2 = 0;
    for (let i = 0; i < localRing.length; i++) {
      const a = localRing[i];
      const b = localRing[(i + 1) % localRing.length];
      if (a && b) {
        area2 += a.x * b.z - b.x * a.z;
      }
    }
    const p0 = localRing[0];
    if (p0) {
      for (let i = 1; i + 1 < localRing.length; i++) {
        const p1 = localRing[i];
        const p2 = localRing[i + 1];
        if (!p1 || !p2) {
          continue;
        }
        // Positive XZ area -> emit (p0, p2, p1) for +Y upward normal
        const [va, vb, vc] = area2 >= 0 ? [p0, p2, p1] : [p0, p1, p2];
        pushTri(
          va.x,
          floorY,
          va.z,
          vb.x,
          floorY,
          vb.z,
          vc.x,
          floorY,
          vc.z,
          0,
          1,
          0,
          (centerX + va.x) / 6,
          (centerZ + va.z) / 6,
          (centerX + vb.x) / 6,
          (centerZ + vb.z) / 6,
          (centerX + vc.x) / 6,
          (centerZ + vc.z) / 6,
        );
      }
    }
  }

  const triangleCount = posList.length / 9;
  if (triangleCount === 0) {
    return null;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posList), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normList), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvList), 2));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return {
    materialSlot: CITY_MATERIAL_SLOTS.cutoutWall,
    geometry,
    triangleCount,
    cutoutCount: cutouts.length,
  };
}

/**
 * Builds co-triangulated single-layer surface geometries and recessed underpass shells
 * for a 256 m compiled corridor chunk.
 */
export function buildChunkSurfaces(chunk: CompiledCorridorChunk): BuiltChunkSurfaces {
  const grouped = new Map<SurfaceClass, QuantizedSurfaceTriangle[]>();
  for (const surface of ORDERED_SURFACE_CLASSES) {
    grouped.set(surface, []);
  }
  for (const tri of chunk.surfaceTriangles) {
    const list = grouped.get(tri.surface);
    if (list) {
      list.push(tri);
    }
  }

  const buckets: BuiltSurfaceBucket[] = [];
  let totalSurfaceTriangles = 0;

  for (const surface of ORDERED_SURFACE_CLASSES) {
    const tris = grouped.get(surface);
    if (!tris || tris.length === 0) {
      continue;
    }
    const geometry = buildSurfaceBucketGeometry(
      surface,
      tris,
      chunk.centerLocal.x,
      chunk.centerLocal.z,
    );
    buckets.push({
      surface,
      materialSlot: SURFACE_CLASS_TO_MATERIAL_SLOT[surface],
      geometry,
      triangleCount: tris.length,
    });
    totalSurfaceTriangles += tris.length;
  }

  const cutoutShell = buildCutoutShellGeometry(
    chunk.cutouts,
    chunk.centerLocal.x,
    chunk.centerLocal.z,
  );

  return {
    chunkId: chunk.chunkId,
    buckets,
    cutoutShell,
    totalSurfaceTriangles,
    totalCutoutTriangles: cutoutShell?.triangleCount ?? 0,
  };
}
