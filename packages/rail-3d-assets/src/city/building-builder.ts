import type { CompiledCorridorChunk, QuantizedBuildingChunkRecord } from '@senkiro/data-tokyo-3d';
import { decodeTilePosition, TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import { computeBuildingSeed, createSeededRng } from './seed.ts';
import {
  ARCHETYPE_TO_FACADE_SLOT,
  BUILDING_ARCHETYPE_INDEX,
  type BuildingDistrictArchetype,
  CITY_MATERIAL_SLOTS,
  type CityLodLevel,
  type CityMaterialSlotName,
  DISTRICT_FACADE_SPECS,
} from './types.ts';

/**
 * District-aware procedural Tokyo building 3D modeler (`W2-S2` M1).
 *
 * Consumes `@senkiro/data-tokyo-3d` `QuantizedBuildingChunkRecord[]` and generates:
 * - Metric-UV extruded facades batched by `BuildingDistrictArchetype` with per-vertex
 *   `aBuildingMeta` (`[seed01, floorHeightM, bayWidthM, archetypeIndex]`) so a single draw call
 *   renders dozens of uniquely seeded, zero-stretch buildings.
 * - Outward-oriented foundation skirts from `building.skirtTriangles` (zero floating on slopes).
 * - Ear-clipped polygon roofs with `[0..1]` aerial texture UVs + world-metric procedural coordinates.
 * - LOD0 / LOD1 / LOD2 architectural progression:
 *   - LOD0: parapet wall rim + balconies / awnings / vertical sign-slot fins / spandrel ribs +
 *           rooftop penthouse, HVAC units, water tanks, and skyscraper helipad.
 *   - LOD1: clean massing + parapet rim + primary rooftop penthouse volume.
 *   - LOD2: simplified massing prism + skyscraper crown silhouette.
 */

export interface BuildingClassificationRecord {
  readonly buildingId: string;
  readonly gmlId: string | null;
  readonly archetype: BuildingDistrictArchetype;
  readonly seedInt: number;
  readonly seed01: number;
  readonly heightM: number;
  readonly floorHeightM: number;
  readonly bayWidthM: number;
  readonly estimatedStoreys: number;
}

export interface BuiltFacadeBatch {
  readonly archetype: BuildingDistrictArchetype;
  readonly materialSlot: CityMaterialSlotName;
  readonly geometry: THREE.BufferGeometry;
  readonly triangleCount: number;
  readonly buildingCount: number;
}

export interface BuiltStaticGeometryPart {
  readonly materialSlot: CityMaterialSlotName;
  readonly geometry: THREE.BufferGeometry;
  readonly triangleCount: number;
}

export interface BuiltChunkBuildings {
  readonly chunkId: string;
  readonly lodLevel: CityLodLevel;
  readonly classifications: readonly BuildingClassificationRecord[];
  readonly facadeBatches: readonly BuiltFacadeBatch[];
  readonly roofPart: BuiltStaticGeometryPart | null;
  readonly skirtPart: BuiltStaticGeometryPart | null;
  readonly roofEquipmentPart: BuiltStaticGeometryPart | null;
  readonly detailPart: BuiltStaticGeometryPart | null;
  readonly totalTriangles: number;
  readonly facadeTriangles: number;
  readonly roofTriangles: number;
  readonly skirtTriangles: number;
  readonly equipmentTriangles: number;
  readonly detailTriangles: number;
}

interface Vec2 {
  readonly x: number;
  readonly z: number;
}

interface DynamicMeshAcc {
  readonly positions: number[];
  readonly normals: number[];
  readonly uvs: number[];
  readonly meta?: number[];
}

function createMeshAcc(withMeta: boolean): DynamicMeshAcc {
  if (withMeta) {
    return { positions: [], normals: [], uvs: [], meta: [] };
  }
  return { positions: [], normals: [], uvs: [] };
}

function pushTri(
  acc: DynamicMeshAcc,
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
  meta4?: readonly [number, number, number, number],
): void {
  acc.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  acc.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  acc.uvs.push(u0, v0, u1, v1, u2, v2);
  if (acc.meta && meta4) {
    acc.meta.push(
      meta4[0],
      meta4[1],
      meta4[2],
      meta4[3],
      meta4[0],
      meta4[1],
      meta4[2],
      meta4[3],
      meta4[0],
      meta4[1],
      meta4[2],
      meta4[3],
    );
  }
}

function finalizeGeometry(acc: DynamicMeshAcc): THREE.BufferGeometry | null {
  if (acc.positions.length === 0) {
    return null;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(acc.positions), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(acc.normals), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(acc.uvs), 2));
  if (acc.meta && acc.meta.length > 0) {
    geometry.setAttribute(
      'aBuildingMeta',
      new THREE.BufferAttribute(new Float32Array(acc.meta), 4),
    );
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function parseFootprintRing(coords: readonly number[]): Vec2[] {
  const ring: Vec2[] = [];
  const count = Math.floor(coords.length / 2);
  for (let i = 0; i < count; i++) {
    const x = coords[i * 2];
    const z = coords[i * 2 + 1];
    if (x === undefined || z === undefined || !Number.isFinite(x) || !Number.isFinite(z)) {
      continue;
    }
    const prev = ring[ring.length - 1];
    if (prev && Math.hypot(x - prev.x, z - prev.z) < 1e-4) {
      continue;
    }
    ring.push({ x, z });
  }
  if (ring.length >= 2) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first && last && Math.hypot(first.x - last.x, first.z - last.z) < 1e-4) {
      ring.pop();
    }
  }
  return ring;
}

function polygonSignedArea2(ring: readonly Vec2[]): number {
  let area2 = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    if (a && b) {
      area2 += a.x * b.z - b.x * a.z;
    }
  }
  return area2;
}

/** Ensures positive signed area in `(x, z)` so wall/roof winding formulas are invariant. */
function normalizeFootprintWinding(ring: readonly Vec2[]): Vec2[] {
  const area2 = polygonSignedArea2(ring);
  if (area2 < 0) {
    return [...ring].reverse();
  }
  return [...ring];
}

function cross2D(a: Vec2, b: Vec2, c: Vec2): number {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

function pointInTriangle2D(p: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  const c1 = cross2D(a, b, p);
  const c2 = cross2D(b, c, p);
  const c3 = cross2D(c, a, p);
  return c1 >= -1e-6 && c2 >= -1e-6 && c3 >= -1e-6;
}

/**
 * Simple deterministic ear-clipping triangulation for positive-area 2D `(x, z)` polygons.
 * Returns index triplets `[i0, i1, i2]` in positive `(x, z)` order.
 */
function triangulatePolygonXZ(ring: readonly Vec2[]): [number, number, number][] {
  const n = ring.length;
  if (n < 3) {
    return [];
  }
  if (n === 3) {
    return [[0, 1, 2]];
  }
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    indices.push(i);
  }
  const triangles: [number, number, number][] = [];
  let guard = n * n + 8;

  while (indices.length > 3 && guard > 0) {
    guard--;
    let clipped = false;
    const m = indices.length;
    for (let i = 0; i < m; i++) {
      const iPrev = indices[(i - 1 + m) % m];
      const iCurr = indices[i];
      const iNext = indices[(i + 1) % m];
      if (iPrev === undefined || iCurr === undefined || iNext === undefined) {
        continue;
      }
      const a = ring[iPrev];
      const b = ring[iCurr];
      const c = ring[iNext];
      if (!a || !b || !c) {
        continue;
      }
      if (cross2D(a, b, c) <= 1e-6) {
        continue;
      }
      let containsOther = false;
      for (let j = 0; j < m; j++) {
        const idx = indices[j];
        if (idx === undefined || idx === iPrev || idx === iCurr || idx === iNext) {
          continue;
        }
        const p = ring[idx];
        if (p && pointInTriangle2D(p, a, b, c)) {
          containsOther = true;
          break;
        }
      }
      if (!containsOther) {
        triangles.push([iPrev, iCurr, iNext]);
        indices.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) {
      // Degenerate/collinear fallback fan
      const i0 = indices[0];
      const i1 = indices[1];
      const i2 = indices[2];
      if (i0 !== undefined && i1 !== undefined && i2 !== undefined) {
        triangles.push([i0, i1, i2]);
      }
      indices.splice(1, 1);
    }
  }
  if (indices.length === 3) {
    const i0 = indices[0];
    const i1 = indices[1];
    const i2 = indices[2];
    if (i0 !== undefined && i1 !== undefined && i2 !== undefined) {
      triangles.push([i0, i1, i2]);
    }
  }
  return triangles;
}

/**
 * Classifies a `QuantizedBuildingChunkRecord` into one of the five Tokyo corridor archetypes
 * based on `kind`, `usage`, building height, and corridor-world coordinates.
 */
export function classifyBuildingArchetype(
  building: QuantizedBuildingChunkRecord,
  chunk: CompiledCorridorChunk,
): BuildingDistrictArchetype {
  const usage = (building.usage ?? '').toLowerCase();
  if (building.kind === 'trusted_plateau_bridge' || usage.includes('bridge')) {
    return 'urban_bridge';
  }
  const heightM = Math.max(0, building.roofElevationM - building.buildingPadElevationM);

  if (
    usage.includes('skyscraper') ||
    usage.includes('highrise') ||
    heightM >= 85 ||
    (building.storeysAboveGround !== null && building.storeysAboveGround >= 24)
  ) {
    return 'nishi_shinjuku_skyscraper';
  }

  if (usage.includes('station_department') || usage.includes('station_hotel')) {
    return 'station_complex';
  }

  if (
    usage.includes('kabukicho') ||
    usage.includes('alley_commercial') ||
    usage.includes('procedural_commercial') ||
    usage.includes('commercial')
  ) {
    return 'kabukicho_commercial';
  }

  if (usage.includes('residential')) {
    return 'okubo_mixed';
  }

  // Fallback by corridor district position using `@senkiro/rail-3d-core` tile decoding
  const ring = parseFootprintRing(building.footprintLocalXZ);
  const samplePt = ring[0] ?? { x: 0, z: 0 };
  const worldPos = decodeTilePosition(
    { x: samplePt.x, y: building.buildingPadElevationM, z: samplePt.z },
    { ix: chunk.ix, iz: chunk.iz },
    TOKYO_CORRIDOR_FRAME,
  );
  if (worldPos.x < -160 && worldPos.z > 120 && heightM >= 55) {
    return 'nishi_shinjuku_skyscraper';
  }
  if (worldPos.x > 0 && worldPos.z > -200) {
    return 'kabukicho_commercial';
  }
  return 'okubo_mixed';
}

function appendBox(
  acc: DynamicMeshAcc,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  yawRad = 0,
): void {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const cos = Math.cos(yawRad);
  const sin = Math.sin(yawRad);

  const transform = (lx: number, ly: number, lz: number): readonly [number, number, number] => [
    cx + lx * cos - lz * sin,
    cy + ly,
    cz + lx * sin + lz * cos,
  ];
  const rotNorm = (nx: number, ny: number, nz: number): readonly [number, number, number] => [
    nx * cos - nz * sin,
    ny,
    nx * sin + nz * cos,
  ];

  // 8 box corners
  const p000 = transform(-hx, -hy, -hz);
  const p100 = transform(hx, -hy, -hz);
  const p110 = transform(hx, hy, -hz);
  const p010 = transform(-hx, hy, -hz);
  const p001 = transform(-hx, -hy, hz);
  const p101 = transform(hx, -hy, hz);
  const p111 = transform(hx, hy, hz);
  const p011 = transform(-hx, hy, hz);

  const emitQuad = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    d: readonly [number, number, number],
    n: readonly [number, number, number],
    uw: number,
    vh: number,
  ) => {
    pushTri(
      acc,
      a[0],
      a[1],
      a[2],
      b[0],
      b[1],
      b[2],
      c[0],
      c[1],
      c[2],
      n[0],
      n[1],
      n[2],
      0,
      0,
      uw,
      0,
      uw,
      vh,
    );
    pushTri(
      acc,
      a[0],
      a[1],
      a[2],
      c[0],
      c[1],
      c[2],
      d[0],
      d[1],
      d[2],
      n[0],
      n[1],
      n[2],
      0,
      0,
      uw,
      vh,
      0,
      vh,
    );
  };

  // +Y top
  emitQuad(p011, p111, p110, p010, rotNorm(0, 1, 0), sx, sz);
  // -Y bottom
  emitQuad(p000, p100, p101, p001, rotNorm(0, -1, 0), sx, sz);
  // +Z south
  emitQuad(p001, p101, p111, p011, rotNorm(0, 0, 1), sx, sy);
  // -Z north
  emitQuad(p100, p000, p010, p110, rotNorm(0, 0, -1), sx, sy);
  // +X east
  emitQuad(p101, p100, p110, p111, rotNorm(1, 0, 0), sz, sy);
  // -X west
  emitQuad(p000, p001, p011, p010, rotNorm(-1, 0, 0), sz, sy);
}

function appendParapetWall(
  acc: DynamicMeshAcc,
  ring: readonly Vec2[],
  roofY: number,
  parapetHeightM: number,
  parapetThicknessM: number,
): void {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    if (!a || !b) {
      continue;
    }
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) {
      continue;
    }
    // Positive-area XZ ring -> inward normal points (-dz/len, dx/len)
    const inX = -dz / len;
    const inZ = dx / len;
    const mx = (a.x + b.x) * 0.5 + inX * (parapetThicknessM * 0.5);
    const mz = (a.z + b.z) * 0.5 + inZ * (parapetThicknessM * 0.5);
    const yaw = Math.atan2(dz, dx);
    appendBox(
      acc,
      mx,
      roofY + parapetHeightM * 0.5,
      mz,
      Math.max(0.2, len - parapetThicknessM * 0.5),
      parapetHeightM,
      parapetThicknessM,
      yaw,
    );
  }
}

/**
 * Appends LOD0 facade architectural protrusions (balconies, canopies/sign-slot fins, spandrel ribs).
 * Kept strictly small-projection (`<= 0.9 m`) to stay clear of adjacent corridors.
 */
function appendFacadeDetailsLod0(
  acc: DynamicMeshAcc,
  ring: readonly Vec2[],
  padY: number,
  roofY: number,
  archetype: BuildingDistrictArchetype,
  floorHeightM: number,
  seedInt: number,
): void {
  const spec = DISTRICT_FACADE_SPECS[archetype];
  const heightM = roofY - padY;
  if (heightM < floorHeightM * 1.5) {
    return;
  }
  const rng = createSeededRng(seedInt ^ 0x51a7);
  const storeys = Math.min(24, Math.max(1, Math.floor(heightM / floorHeightM)));

  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    if (!a || !b) {
      continue;
    }
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const edgeLen = Math.hypot(dx, dz);
    if (edgeLen < 4.0) {
      continue;
    }
    // Outward normal for positive-area XZ ring: (dz/len, -dx/len)
    const outX = dz / edgeLen;
    const outZ = -dx / edgeLen;
    const yaw = Math.atan2(dz, dx);
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;

    if (spec.hasBalconies) {
      // Okubo residential / mixed-use horizontal balconies on upper floors
      const depth = 0.75;
      const span = Math.max(1.6, edgeLen - 1.4);
      for (let f = 1; f < Math.min(storeys, 10); f++) {
        const slabY = padY + f * floorHeightM + 0.12;
        if (slabY + 0.9 >= roofY) {
          break;
        }
        appendBox(
          acc,
          mx + outX * (depth * 0.5),
          slabY,
          mz + outZ * (depth * 0.5),
          span,
          0.22,
          depth,
          yaw,
        );
        // Balcony guardrail front wall
        appendBox(
          acc,
          mx + outX * (depth - 0.08),
          slabY + 0.52,
          mz + outZ * (depth - 0.08),
          span,
          0.85,
          0.14,
          yaw,
        );
      }
    } else if (spec.hasCommercialFins) {
      // Ground-floor retail awning + trademark-free vertical sign-slot blades (Kabukicho / Station East)
      const awningY = padY + Math.min(3.4, floorHeightM * 0.92);
      if (awningY < roofY - 1.0) {
        appendBox(
          acc,
          mx + outX * 0.45,
          awningY,
          mz + outZ * 0.45,
          Math.max(2.0, edgeLen - 1.2),
          0.26,
          0.9,
          yaw,
        );
      }
      const finCount = Math.min(3, Math.floor(edgeLen / 10));
      for (let k = 0; k < finCount; k++) {
        const t = (k + 0.5) / finCount;
        const fx = a.x + dx * t + outX * 0.42;
        const fz = a.z + dz * t + outZ * 0.42;
        const finBottom = padY + floorHeightM * 1.1;
        const finHeight = Math.min(
          Math.max(floorHeightM * 1.6, rng.range(4.5, 11.5)),
          Math.max(1.5, roofY - finBottom - 0.8),
        );
        if (finBottom + finHeight < roofY) {
          appendBox(acc, fx, finBottom + finHeight * 0.5, fz, 0.24, finHeight, 0.72, yaw);
        }
      }
    } else if (spec.hasSpandrelRibs) {
      // Nishi-Shinjuku skyscraper horizontal aluminum spandrel ribs every 4 floors
      const ribDepth = 0.32;
      const span = Math.max(2.0, edgeLen - 0.4);
      const stepFloors = storeys > 20 ? 4 : 2;
      for (let f = stepFloors; f < storeys; f += stepFloors) {
        const ry = padY + f * floorHeightM;
        if (ry >= roofY - 1.5) {
          break;
        }
        appendBox(
          acc,
          mx + outX * (ribDepth * 0.5),
          ry,
          mz + outZ * (ribDepth * 0.5),
          span,
          0.38,
          ribDepth,
          yaw,
        );
      }
    }
  }
}

/**
 * Appends deterministic rooftop silhouettes (penthouse, HVAC units, water tanks, skyscraper helipad).
 * All elements are inset inside the building bounding box so nothing overhangs edges.
 */
function appendRooftopEquipment(
  acc: DynamicMeshAcc,
  ring: readonly Vec2[],
  roofY: number,
  heightM: number,
  archetype: BuildingDistrictArchetype,
  lodLevel: CityLodLevel,
  seedInt: number,
): void {
  if (archetype === 'urban_bridge') {
    return;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const pt of ring) {
    if (pt.x < minX) {
      minX = pt.x;
    }
    if (pt.x > maxX) {
      maxX = pt.x;
    }
    if (pt.z < minZ) {
      minZ = pt.z;
    }
    if (pt.z > maxZ) {
      maxZ = pt.z;
    }
  }

  const width = maxX - minX;
  const depth = maxZ - minZ;
  if (width < 4 || depth < 4) {
    return;
  }

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const rng = createSeededRng(seedInt ^ 0x93c1);

  // Parapet rim on LOD0 & LOD1
  if (lodLevel <= 1) {
    const parapetH = archetype === 'nishi_shinjuku_skyscraper' ? 1.45 : 0.95;
    appendParapetWall(acc, ring, roofY, parapetH, 0.36);
  }

  // LOD2 only gets skyscraper crown silhouettes to keep distant skyline recognizable
  if (lodLevel === 2) {
    if (archetype === 'nishi_shinjuku_skyscraper' && heightM >= 80) {
      const crownW = width * 0.52;
      const crownD = depth * 0.52;
      const crownH = Math.min(12, Math.max(4.5, heightM * 0.045));
      appendBox(acc, cx, roofY + crownH * 0.5, cz, crownW, crownH, crownD);
    }
    return;
  }

  // Primary elevator machine room / mechanical penthouse (LOD0 + LOD1)
  const phW = Math.min(width * 0.42, Math.max(3.2, width * rng.range(0.24, 0.38)));
  const phD = Math.min(depth * 0.42, Math.max(3.2, depth * rng.range(0.24, 0.38)));
  const phH =
    archetype === 'nishi_shinjuku_skyscraper'
      ? Math.min(10.5, Math.max(4.2, heightM * 0.038))
      : rng.range(2.6, 4.4);
  const phX = cx + (rng.next() - 0.5) * Math.max(0, width * 0.18);
  const phZ = cz + (rng.next() - 0.5) * Math.max(0, depth * 0.18);
  appendBox(acc, phX, roofY + phH * 0.5, phZ, phW, phH, phD);

  if (lodLevel === 1) {
    return;
  }

  // LOD0 extra rooftop HVAC chillers / water tank / helipad
  if (archetype === 'nishi_shinjuku_skyscraper' && width >= 18 && depth >= 18) {
    // Raised helipad deck on skyscraper crown
    const padSize = Math.min(14, Math.min(width, depth) * 0.32);
    appendBox(acc, cx, roofY + phH + 0.35, cz, padSize, 0.5, padSize);
    // Corner cooling towers
    const unitW = Math.min(4.2, width * 0.14);
    const unitD = Math.min(3.4, depth * 0.14);
    appendBox(acc, cx - width * 0.24, roofY + 1.4, cz - depth * 0.24, unitW, 2.8, unitD);
    appendBox(acc, cx + width * 0.24, roofY + 1.4, cz + depth * 0.24, unitW, 2.8, unitD);
  } else {
    // Residential / commercial rooftop water tank & HVAC outdoor units
    const tankW = Math.min(3.0, width * 0.18);
    const tankD = Math.min(2.6, depth * 0.18);
    const tankH = rng.range(1.8, 2.6);
    const tankX = cx - width * 0.22;
    const tankZ = cz + depth * 0.2;
    appendBox(acc, tankX, roofY + tankH * 0.5 + 0.4, tankZ, tankW, tankH, tankD);

    const hvacCount = width * depth > 400 ? 3 : 2;
    for (let h = 0; h < hvacCount; h++) {
      const hx = cx + width * 0.2;
      const hz = cz - depth * 0.22 + h * Math.min(3.2, depth * 0.16);
      appendBox(acc, hx, roofY + 0.75, hz, 1.6, 1.5, 1.2);
    }
  }
}

/**
 * Builds district-differentiated procedural building geometries for a 256 m compiled corridor chunk.
 */
export function buildChunkBuildings(
  chunk: CompiledCorridorChunk,
  lodLevel: CityLodLevel = 0,
): BuiltChunkBuildings {
  const facadeAccByArchetype = new Map<BuildingDistrictArchetype, DynamicMeshAcc>();
  const buildingCountByArchetype = new Map<BuildingDistrictArchetype, number>();
  const roofAcc = createMeshAcc(false);
  const skirtAcc = createMeshAcc(false);
  const equipmentAcc = createMeshAcc(false);
  const detailAcc = createMeshAcc(false);

  const classifications: BuildingClassificationRecord[] = [];

  for (const building of chunk.buildings) {
    const rawRing = parseFootprintRing(building.footprintLocalXZ);
    if (rawRing.length < 3) {
      continue;
    }
    const ring = normalizeFootprintWinding(rawRing);
    const padY = building.buildingPadElevationM;
    const roofY = building.roofElevationM;
    const heightM = roofY - padY;
    if (!Number.isFinite(heightM) || heightM <= 0.2) {
      continue;
    }

    const archetype = classifyBuildingArchetype(building, chunk);
    const spec = DISTRICT_FACADE_SPECS[archetype];
    const seedIdentity = computeBuildingSeed(building.id, building.gmlId, chunk.chunkId);
    const estimatedStoreys =
      building.storeysAboveGround !== null && building.storeysAboveGround > 0
        ? building.storeysAboveGround
        : Math.max(1, Math.round(heightM / spec.floorHeightM));

    // Align floor height cleanly to actual building height so top parapet never slices a window row.
    const floorHeightM =
      archetype === 'urban_bridge'
        ? spec.floorHeightM
        : Math.max(2.6, Math.min(5.2, heightM / estimatedStoreys));

    classifications.push({
      buildingId: building.id,
      gmlId: building.gmlId,
      archetype,
      seedInt: seedIdentity.seedInt,
      seed01: seedIdentity.seed01,
      heightM,
      floorHeightM,
      bayWidthM: spec.bayWidthM,
      estimatedStoreys,
    });

    let facadeAcc = facadeAccByArchetype.get(archetype);
    if (!facadeAcc) {
      facadeAcc = createMeshAcc(true);
      facadeAccByArchetype.set(archetype, facadeAcc);
    }
    buildingCountByArchetype.set(archetype, (buildingCountByArchetype.get(archetype) ?? 0) + 1);

    const meta4: readonly [number, number, number, number] = [
      seedIdentity.seed01,
      floorHeightM,
      spec.bayWidthM,
      BUILDING_ARCHETYPE_INDEX[archetype],
    ];

    // 1. Extruded facade walls with exact metric UVs (u = cumulative edge m, v = height above pad m)
    let perimeterM = 0;
    let centroidX = 0;
    let centroidZ = 0;
    for (const pt of ring) {
      centroidX += pt.x;
      centroidZ += pt.z;
    }
    centroidX /= ring.length;
    centroidZ /= ring.length;

    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      if (!a || !b) {
        continue;
      }
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen <= 1e-4) {
        continue;
      }
      // Positive XZ signed area -> outward normal is (dz/len, 0, -dx/len)
      const nx = dz / edgeLen;
      const nz = -dx / edgeLen;
      const u0 = perimeterM;
      const u1 = perimeterM + edgeLen;
      perimeterM = u1;

      // Right-hand rule verified outward CCW triangles:
      // Tri 1: (A_bot, B_top, B_bot)  Tri 2: (A_bot, A_top, B_top)
      pushTri(
        facadeAcc,
        a.x,
        padY,
        a.z,
        b.x,
        roofY,
        b.z,
        b.x,
        padY,
        b.z,
        nx,
        0,
        nz,
        u0,
        0,
        u1,
        heightM,
        u1,
        0,
        meta4,
      );
      pushTri(
        facadeAcc,
        a.x,
        padY,
        a.z,
        a.x,
        roofY,
        a.z,
        b.x,
        roofY,
        b.z,
        nx,
        0,
        nz,
        u0,
        0,
        u0,
        heightM,
        u1,
        heightM,
        meta4,
      );
    }

    // 2. Ear-clipped polygon roof cap at `roofElevationM` (+Y upward normal)
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const pt of ring) {
      if (pt.x < minX) {
        minX = pt.x;
      }
      if (pt.x > maxX) {
        maxX = pt.x;
      }
      if (pt.z < minZ) {
        minZ = pt.z;
      }
      if (pt.z > maxZ) {
        maxZ = pt.z;
      }
    }
    const spanX = Math.max(1e-3, maxX - minX);
    const spanZ = Math.max(1e-3, maxZ - minZ);
    const roofTris = triangulatePolygonXZ(ring);
    const roofTarget = archetype === 'urban_bridge' ? facadeAcc : roofAcc;

    for (const [i0, i1, i2] of roofTris) {
      const p0 = ring[i0];
      const p1 = ring[i1];
      const p2 = ring[i2];
      if (!p0 || !p1 || !p2) {
        continue;
      }
      // Positive XZ signed area -> reverse (p0, p2, p1) yields +Y upward normal
      const u0 = (p0.x - minX) / spanX;
      const v0 = (p0.z - minZ) / spanZ;
      const u2 = (p2.x - minX) / spanX;
      const v2 = (p2.z - minZ) / spanZ;
      const u1 = (p1.x - minX) / spanX;
      const v1 = (p1.z - minZ) / spanZ;

      pushTri(
        roofTarget,
        p0.x,
        roofY,
        p0.z,
        p2.x,
        roofY,
        p2.z,
        p1.x,
        roofY,
        p1.z,
        0,
        1,
        0,
        u0,
        v0,
        u2,
        v2,
        u1,
        v1,
        archetype === 'urban_bridge' ? meta4 : undefined,
      );
    }

    // 3. Sloped foundation skirt from W1-S2 `skirtTriangles` (oriented strictly outward)
    for (const st of building.skirtTriangles) {
      const ax = st[0];
      const ay = st[1];
      const az = st[2];
      let bx = st[3];
      let by = st[4];
      let bz = st[5];
      let cx = st[6];
      let cy = st[7];
      let cz = st[8];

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
      if (len <= 1e-6) {
        continue;
      }
      nx /= len;
      ny /= len;
      nz /= len;

      const triCenterX = (ax + bx + cx) / 3;
      const triCenterZ = (az + bz + cz) / 3;
      const outwardDot = nx * (triCenterX - centroidX) + nz * (triCenterZ - centroidZ);
      if (outwardDot < 0) {
        const tx = bx;
        const ty = by;
        const tz = bz;
        bx = cx;
        by = cy;
        bz = cz;
        cx = tx;
        cy = ty;
        cz = tz;
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      pushTri(
        skirtAcc,
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        cx,
        cy,
        cz,
        nx,
        ny,
        nz,
        (ax + az) * 0.25,
        ay * 0.25,
        (bx + bz) * 0.25,
        by * 0.25,
        (cx + cz) * 0.25,
        cy * 0.25,
      );
    }

    // 4. Rooftop parapet / HVAC / water tanks / helipad
    appendRooftopEquipment(
      equipmentAcc,
      ring,
      roofY,
      heightM,
      archetype,
      lodLevel,
      seedIdentity.seedInt,
    );

    // 5. LOD0 architectural facade protrusions (balconies, awnings, sign-slot fins, spandrel ribs)
    if (lodLevel === 0 && archetype !== 'urban_bridge') {
      appendFacadeDetailsLod0(
        detailAcc,
        ring,
        padY,
        roofY,
        archetype,
        floorHeightM,
        seedIdentity.seedInt,
      );
    }
  }

  const facadeBatches: BuiltFacadeBatch[] = [];
  let facadeTriangles = 0;
  for (const [archetype, acc] of facadeAccByArchetype.entries()) {
    const geometry = finalizeGeometry(acc);
    if (!geometry) {
      continue;
    }
    const triangleCount = acc.positions.length / 9;
    facadeTriangles += triangleCount;
    facadeBatches.push({
      archetype,
      materialSlot: ARCHETYPE_TO_FACADE_SLOT[archetype],
      geometry,
      triangleCount,
      buildingCount: buildingCountByArchetype.get(archetype) ?? 0,
    });
  }

  const roofGeo = finalizeGeometry(roofAcc);
  const skirtGeo = finalizeGeometry(skirtAcc);
  const equipmentGeo = finalizeGeometry(equipmentAcc);
  const detailGeo = finalizeGeometry(detailAcc);

  const roofTriangles = roofAcc.positions.length / 9;
  const skirtTriangles = skirtAcc.positions.length / 9;
  const equipmentTriangles = equipmentAcc.positions.length / 9;
  const detailTriangles = detailAcc.positions.length / 9;

  return {
    chunkId: chunk.chunkId,
    lodLevel,
    classifications,
    facadeBatches,
    roofPart: roofGeo
      ? {
          materialSlot: CITY_MATERIAL_SLOTS.roofProcedural,
          geometry: roofGeo,
          triangleCount: roofTriangles,
        }
      : null,
    skirtPart: skirtGeo
      ? {
          materialSlot: CITY_MATERIAL_SLOTS.buildingSkirt,
          geometry: skirtGeo,
          triangleCount: skirtTriangles,
        }
      : null,
    roofEquipmentPart: equipmentGeo
      ? {
          materialSlot: CITY_MATERIAL_SLOTS.roofEquipment,
          geometry: equipmentGeo,
          triangleCount: equipmentTriangles,
        }
      : null,
    detailPart: detailGeo
      ? {
          materialSlot: CITY_MATERIAL_SLOTS.balconyDetail,
          geometry: detailGeo,
          triangleCount: detailTriangles,
        }
      : null,
    totalTriangles:
      facadeTriangles + roofTriangles + skirtTriangles + equipmentTriangles + detailTriangles,
    facadeTriangles,
    roofTriangles,
    skirtTriangles,
    equipmentTriangles,
    detailTriangles,
  };
}
