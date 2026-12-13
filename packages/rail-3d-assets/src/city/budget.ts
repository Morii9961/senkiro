import * as THREE from 'three';

import type { SharedCityTextureLibrary } from './procedural-textures.ts';
import type { CityLodLevel, CityQualityTier } from './types.ts';

/**
 * CPU/GPU memory budget accounting and distance/screen-coverage LOD gating (`W2-S2` M3).
 *
 * Implements `technical-research.md` §3.4 & §10.3 constraints:
 * - CPU geometry `byteLength` sums unique TypedArray backing `ArrayBuffer` sizes.
 * - GPU texture estimate accounts for dimensions, channel bpp, and full mipmap pyramid (`× 4/3`).
 * - Enforces 900 m circular working-set ceilings (39 × 256 m chunks):
 *   geometry <= 96 MiB, textures <= 256 MiB, active CPU buffers <= 384 MiB.
 * - Gates high-res aerial roof textures by distance (`600 m` default / `900 m` high, disabled
 *   in `compat`), screen coverage, and `1.3×` downgrade hysteresis.
 */

export const CITY_WORKING_SET_BUDGET_LIMITS = Object.freeze({
  sightlineRadiusM: 900,
  workingSetChunkCount900m: 39,
  maxGeometryGpuBytes: 96 * 1024 * 1024,
  maxTextureGpuBytes: 256 * 1024 * 1024,
  maxCpuActiveBytes: 384 * 1024 * 1024,
  maxTotalCityBudgetBytes: 512 * 1024 * 1024,
} as const);

export interface CityChunkLodTexturePolicy {
  readonly lodLevel: CityLodLevel;
  readonly allowHighResAerialRoof: boolean;
  readonly aerialRoofMaxDistanceM: number;
  readonly reason: string;
}

/**
 * Selects building LOD and high-res roof texture activation from distance, screen coverage,
 * quality tier, and optional previous state (`1.3×` downgrade hysteresis per Technical Research §2.2).
 */
export function selectCityChunkLodAndTexturePolicy(
  distanceM: number,
  screenCoverage: number,
  qualityTier: CityQualityTier,
  previous?: CityChunkLodTexturePolicy,
): CityChunkLodTexturePolicy {
  const safeDist = Math.max(0, Number.isFinite(distanceM) ? distanceM : 0);
  const safeCov = Math.max(0, Math.min(1, Number.isFinite(screenCoverage) ? screenCoverage : 0));

  // LOD distance thresholds with hysteresis when moving away from camera
  const lod0ExitM = previous?.lodLevel === 0 ? 340 : 300;
  const lod1ExitM = previous !== undefined && previous.lodLevel <= 1 ? 780 : 650;

  let lodLevel: CityLodLevel;
  if (qualityTier === 'compat') {
    lodLevel = safeDist < 220 ? 1 : 2;
  } else if (safeDist < lod0ExitM && safeCov >= 0.015) {
    lodLevel = 0;
  } else if (safeDist < lod1ExitM) {
    lodLevel = 1;
  } else {
    lodLevel = 2;
  }

  if (qualityTier === 'compat') {
    return {
      lodLevel,
      allowHighResAerialRoof: false,
      aerialRoofMaxDistanceM: 0,
      reason: 'compat tier forces pure procedural roof without BPTC/RGTC or aerial atlas',
    };
  }

  const baseAerialDistM = qualityTier === 'high' ? 900 : 600;
  const effectiveAerialDistM = previous?.allowHighResAerialRoof
    ? baseAerialDistM * 1.3
    : baseAerialDistM;
  const minScreenCov = previous?.allowHighResAerialRoof ? 0.012 : 0.02;

  const allowHighResAerialRoof =
    safeDist <= effectiveAerialDistM && safeCov >= minScreenCov && lodLevel <= 1;

  return {
    lodLevel,
    allowHighResAerialRoof,
    aerialRoofMaxDistanceM: baseAerialDistM,
    reason: allowHighResAerialRoof
      ? `within ${effectiveAerialDistM.toFixed(0)} m & screen coverage >= ${minScreenCov}`
      : 'outside distance/coverage gate; downgraded to procedural roof',
  };
}

/**
 * Computes exact CPU backing-buffer `byteLength` for a `THREE.BufferGeometry`,
 * deduplicating shared backing `ArrayBuffer` instances (Technical Research §10.3).
 */
export function computeGeometryByteLength(geometry: THREE.BufferGeometry): number {
  const seenBuffers = new Set<ArrayBufferLike>();
  let bytes = 0;

  const accountBuffer = (array: ArrayBufferView | null | undefined) => {
    if (!array) {
      return;
    }
    if (!seenBuffers.has(array.buffer)) {
      seenBuffers.add(array.buffer);
      bytes += array.buffer.byteLength;
    }
  };

  accountBuffer(geometry.getIndex()?.array);
  for (const attr of Object.values(geometry.attributes)) {
    if ('array' in attr && attr.array) {
      accountBuffer(attr.array as ArrayBufferView);
    }
  }
  return bytes;
}

/**
 * Computes exact CPU geometry + instance transform/color buffer `byteLength` for an `InstancedMesh`.
 */
export function computeInstancedMeshByteLength(mesh: THREE.InstancedMesh): {
  readonly geometryBytes: number;
  readonly instanceBufferBytes: number;
  readonly totalBytes: number;
} {
  const geometryBytes = computeGeometryByteLength(mesh.geometry);
  let instanceBufferBytes = mesh.instanceMatrix.array.byteLength;
  if (mesh.instanceColor) {
    instanceBufferBytes += mesh.instanceColor.array.byteLength;
  }
  return {
    geometryBytes,
    instanceBufferBytes,
    totalBytes: geometryBytes + instanceBufferBytes,
  };
}

/**
 * Estimates GPU texture memory in bytes, accounting for dimensions, RGBA8/half-float/compressed
 * format, and mipmap pyramid (`× 4/3` when `generateMipmaps` is true).
 */
export function computeTextureByteLength(texture: THREE.Texture): number {
  const img = texture.image as
    | { width?: number; height?: number; data?: ArrayBufferView }
    | undefined;
  if (!img) {
    return 0;
  }
  const width = typeof img.width === 'number' && img.width > 0 ? img.width : 0;
  const height = typeof img.height === 'number' && img.height > 0 ? img.height : 0;
  if (width === 0 || height === 0) {
    return img.data ? img.data.byteLength : 0;
  }
  let bytesPerPixel = 4;
  if (texture.type === THREE.HalfFloatType) {
    bytesPerPixel = 8;
  } else if (texture.type === THREE.FloatType) {
    bytesPerPixel = 16;
  }
  const baseLevelBytes = width * height * bytesPerPixel;
  return texture.generateMipmaps ? Math.ceil((baseLevelBytes * 4) / 3) : baseLevelBytes;
}

export function computeSharedTextureLibraryByteLength(library: SharedCityTextureLibrary): number {
  let bytes = 0;
  for (const set of Object.values(library.sets)) {
    bytes += computeTextureByteLength(set.albedoMap);
    bytes += computeTextureByteLength(set.roughnessMap);
    bytes += computeTextureByteLength(set.normalMap);
  }
  return bytes;
}

export interface CityChunkTriangleBreakdown {
  readonly surface: number;
  readonly cutouts: number;
  readonly facades: number;
  readonly roofs: number;
  readonly skirts: number;
  readonly roofEquipment: number;
  readonly lod0Details: number;
  readonly instancedPropsRendered: number;
  readonly total: number;
}

export interface CityChunkDrawCallBreakdown {
  readonly surface: number;
  readonly cutouts: number;
  readonly buildings: number;
  readonly instancedProps: number;
  readonly total: number;
}

export interface CityChunkBudgetMetrics {
  readonly chunkId: string;
  readonly lodLevel: CityLodLevel;
  readonly qualityTier: CityQualityTier;
  readonly triangles: CityChunkTriangleBreakdown;
  readonly drawCalls: CityChunkDrawCallBreakdown;
  readonly geometryByteLength: number;
  readonly instanceBufferByteLength: number;
  readonly totalChunkByteLength: number;
  readonly buildingCount: number;
  readonly propInstanceCount: number;
}

export interface CorridorWorkingSetBudgetSummary {
  readonly chunkCount: number;
  readonly qualityTier: CityQualityTier;
  readonly sharedTextureByteLength: number;
  readonly totalGeometryByteLength: number;
  readonly totalInstanceBufferByteLength: number;
  readonly totalCpuByteLength: number;
  readonly averageChunkByteLength: number;
  readonly maxChunkByteLength: number;
  readonly averageChunkTriangles: number;
  readonly maxChunkTriangles: number;
  readonly averageChunkDrawCalls: number;
  readonly maxChunkDrawCalls: number;
  readonly projected39ChunkGeometryBytes: number;
  readonly projected39ChunkTotalGpuBytes: number;
  readonly withinBudget: boolean;
}

export function summarizeCorridorWorkingSetBudget(
  chunkMetrics: readonly CityChunkBudgetMetrics[],
  sharedTextureLibrary: SharedCityTextureLibrary,
): CorridorWorkingSetBudgetSummary {
  const count = chunkMetrics.length;
  const sharedTextureByteLength = computeSharedTextureLibraryByteLength(sharedTextureLibrary);

  let totalGeometryByteLength = 0;
  let totalInstanceBufferByteLength = 0;
  let maxChunkByteLength = 0;
  let totalTriangles = 0;
  let maxChunkTriangles = 0;
  let totalDrawCalls = 0;
  let maxChunkDrawCalls = 0;

  for (const m of chunkMetrics) {
    totalGeometryByteLength += m.geometryByteLength;
    totalInstanceBufferByteLength += m.instanceBufferByteLength;
    if (m.totalChunkByteLength > maxChunkByteLength) {
      maxChunkByteLength = m.totalChunkByteLength;
    }
    totalTriangles += m.triangles.total;
    if (m.triangles.total > maxChunkTriangles) {
      maxChunkTriangles = m.triangles.total;
    }
    totalDrawCalls += m.drawCalls.total;
    if (m.drawCalls.total > maxChunkDrawCalls) {
      maxChunkDrawCalls = m.drawCalls.total;
    }
  }

  const totalCpuByteLength =
    totalGeometryByteLength + totalInstanceBufferByteLength + sharedTextureByteLength;
  const averageChunkByteLength =
    count > 0 ? Math.round((totalGeometryByteLength + totalInstanceBufferByteLength) / count) : 0;
  const averageChunkTriangles = count > 0 ? Math.round(totalTriangles / count) : 0;
  const averageChunkDrawCalls = count > 0 ? Number((totalDrawCalls / count).toFixed(2)) : 0;

  const projected39ChunkGeometryBytes =
    averageChunkByteLength * CITY_WORKING_SET_BUDGET_LIMITS.workingSetChunkCount900m;
  const projected39ChunkTotalGpuBytes = projected39ChunkGeometryBytes + sharedTextureByteLength;

  const withinBudget =
    projected39ChunkGeometryBytes <= CITY_WORKING_SET_BUDGET_LIMITS.maxGeometryGpuBytes &&
    sharedTextureByteLength <= CITY_WORKING_SET_BUDGET_LIMITS.maxTextureGpuBytes &&
    totalCpuByteLength <= CITY_WORKING_SET_BUDGET_LIMITS.maxCpuActiveBytes;

  return {
    chunkCount: count,
    qualityTier: sharedTextureLibrary.tier,
    sharedTextureByteLength,
    totalGeometryByteLength,
    totalInstanceBufferByteLength,
    totalCpuByteLength,
    averageChunkByteLength,
    maxChunkByteLength,
    averageChunkTriangles,
    maxChunkTriangles,
    averageChunkDrawCalls,
    maxChunkDrawCalls,
    projected39ChunkGeometryBytes,
    projected39ChunkTotalGpuBytes,
    withinBudget,
  };
}
