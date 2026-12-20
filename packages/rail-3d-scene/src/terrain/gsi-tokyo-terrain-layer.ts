import type { LocalMetricPosition, SpatialFrameSpec, TaggedHeight } from '@senkiro/contracts';
import {
  localToZone9,
  TOKYO_CORRIDOR_FRAME,
  wgs84ToZone9,
  zone9ToWgs84,
} from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { HeightEncodedLamplightMap } from '../lighting/lamplight-map.ts';
import type { LightingLookbookParams } from '../lighting/presets-and-exposure.ts';
import type { SolarEphemerisResult } from '../lighting/solar-ephemeris.ts';
import {
  applyPlateauCityShaderToMaterial,
  evaluatePlateauCityShaderStateForPreset,
  evaluatePlateauCityShaderStateFromSolar,
  type PlateauCityShaderState,
  type PlateauShaderMaterialBinding,
} from '../plateau/city-shader.ts';
import {
  evaluateFloatingOriginRebase,
  tagGsiDemOrthometricHeight,
  ZERO_RENDER_ORIGIN,
  zone9ToFloatingLocal,
} from '../plateau/coordinates.ts';
import { createPlateauSafeRequestInit, type FetchLike } from '../plateau/cors-fetch.ts';
import type { LightingPresetId, QualityTier } from '../types.ts';
import {
  buildGsiDemTileUrl,
  type DecodedGsiDemGrid,
  decodeGsiDemRgbaBuffer,
  decodePngBytesToRgbaBrowser,
  enumerateGsiTilesInBounds,
  GSI_DEM_ATTRIBUTION_TEXT,
  GSI_DEM_TILE_PIXELS,
  GSI_DEM5A_DEFAULT_ZOOM,
  type GsiDemDatasetKind,
  type GsiTileBoundsDeg,
  type GsiTileCoord,
  getParentDem10bCoord,
  gsiTileKey,
  gsiTilePixelToLonLat,
  lonLatToGsiTileFractionalPixel,
  lonLatToGsiTileXY,
  sampleDemGridBilinearLonLat,
} from './gsi-dem-codec.ts';

/** Geographic coverage of the 7 Tokyo Core wards (`v2-tokyo-core-plateau.json`). */
export const TOKYO_CORE_TERRAIN_BOUNDS_DEG: GsiTileBoundsDeg = Object.freeze({
  west: 139.66,
  south: 35.62,
  east: 139.81,
  north: 35.75,
});

export type TerrainSampleSource = 'dem5a' | 'dem10b_fallback' | 'neighbor_fallback' | 'missing';

export interface TerrainElevationSample {
  readonly eastM: number;
  readonly northM: number;
  /** TP orthometric elevation in meters, or `null` when unavailable (never fabricated 0 m). */
  readonly elevationTpM: number | null;
  readonly height: TaggedHeight;
  readonly source: TerrainSampleSource;
  /** True when the underlying DEM5A cell was `0x800000` (water body / NA) and resolved via fallback. */
  readonly isWaterMask: boolean;
  readonly tileKey: string | null;
}

export interface MergedDemTileData {
  readonly coord: GsiTileCoord;
  readonly width: number;
  readonly height: number;
  /** Resolved TP orthometric height (`NaN` only if BOTH DEM5A and DEM10B had no valid sample). */
  readonly resolvedTpM: Float32Array;
  /** Independent water / DEM5A-NA mask (`1` = DEM5A was `0x800000`, `0` = valid DEM5A land). */
  readonly waterMask: Uint8Array;
  /** Per-pixel provenance: `0 = dem5a`, `1 = dem10b_fallback`, `2 = neighbor_fallback`, `3 = missing`. */
  readonly sourceFlags: Uint8Array;
  readonly dem5aValidCount: number;
  readonly dem10bFallbackCount: number;
  readonly waterMaskPixelCount: number;
  readonly unresolvedGapCount: number;
  readonly boundsDeg: GsiTileBoundsDeg;
}

export type TerrainPngDecoder = (
  pngBytes: ArrayBuffer,
  coord: GsiTileCoord,
  dataset: GsiDemDatasetKind,
) => Promise<{
  readonly rgba: Uint8Array | Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}>;

export interface GsiTokyoTerrainLayerOptions {
  readonly frame?: SpatialFrameSpec;
  readonly registry?: GpuResourceRegistry;
  readonly qualityTier?: QualityTier;
  readonly initialLightingPreset?: LightingPresetId;
  /** Mesh grid divisions per tile edge (default 32 -> 33x33 vertices per ZL15 ~1 km tile). */
  readonly meshSegments?: number;
  readonly maxCachedTiles?: number;
  readonly fetchImpl?: FetchLike;
  readonly pngDecoder?: TerrainPngDecoder;
}

export interface GsiTerrainStats {
  readonly loadedDem5aTiles: number;
  readonly loadedDem10bTiles: number;
  readonly totalDem10bFallbackPixels: number;
  readonly totalWaterMaskPixels: number;
  readonly totalUnresolvedGapPixels: number;
  readonly meshCount: number;
  readonly waterMeshCount: number;
  readonly evictedTileCount: number;
  readonly renderOrigin: LocalMetricPosition;
}

interface MountedTerrainTile {
  readonly key: string;
  readonly merged: MergedDemTileData;
  readonly group: THREE.Group;
  readonly landMesh: THREE.Mesh;
  readonly waterMesh: THREE.Mesh | null;
  readonly geometries: readonly THREE.BufferGeometry[];
  readonly materials: readonly THREE.Material[];
  readonly bindings: readonly PlateauShaderMaterialBinding[];
  lastTouchedSeq: number;
}

/**
 * Merges a DEM5A grid with its parent DEM10B grid:
 * 1. Valid DEM5A pixels keep exact TP orthometric elevation (`source = dem5a`, `waterMask = 0`).
 * 2. Every DEM5A `0x800000` NA pixel sets `waterMask = 1` (preserved independently!) and
 *    bilinearly interpolates from `dem10bGrid` (`source = dem10b_fallback`).
 * 3. If `dem10bGrid` is absent or also NA at that coordinate, never silently sets `0 m` —
 *    leaves `NaN` (`source = missing`, counted in `unresolvedGapCount`).
 */
export function mergeDem5aWithDem10bFallback(
  dem5a: DecodedGsiDemGrid,
  dem10b: DecodedGsiDemGrid | null,
): MergedDemTileData {
  const count = dem5a.width * dem5a.height;
  const resolvedTpM = new Float32Array(count);
  const waterMask = new Uint8Array(count);
  const sourceFlags = new Uint8Array(count);

  let dem5aValidCount = 0;
  let dem10bFallbackCount = 0;
  let waterMaskPixelCount = 0;
  let unresolvedGapCount = 0;

  for (let row = 0; row < dem5a.height; row += 1) {
    for (let col = 0; col < dem5a.width; col += 1) {
      const idx = row * dem5a.width + col;
      const rawVal = dem5a.elevationsTpM[idx];
      const isNa = dem5a.naMask[idx] === 1 || rawVal === undefined || !Number.isFinite(rawVal);

      if (!isNa) {
        resolvedTpM[idx] = rawVal;
        waterMask[idx] = 0;
        sourceFlags[idx] = 0;
        dem5aValidCount += 1;
        continue;
      }

      // Preserve independent water / NA mask
      waterMask[idx] = 1;
      waterMaskPixelCount += 1;

      let fallbackElev: number | null = null;
      if (dem10b) {
        const geo = gsiTilePixelToLonLat(dem5a.coord, col, row, dem5a.width, dem5a.height);
        fallbackElev = sampleDemGridBilinearLonLat(dem10b, geo);
      }

      if (fallbackElev !== null && Number.isFinite(fallbackElev)) {
        resolvedTpM[idx] = fallbackElev;
        sourceFlags[idx] = 1;
        dem10bFallbackCount += 1;
      } else {
        // Strictly NEVER fabricate 0 m for missing DEM pixels
        resolvedTpM[idx] = Number.NaN;
        sourceFlags[idx] = 3;
        unresolvedGapCount += 1;
      }
    }
  }

  return {
    coord: dem5a.coord,
    width: dem5a.width,
    height: dem5a.height,
    resolvedTpM,
    waterMask,
    sourceFlags,
    dem5aValidCount,
    dem10bFallbackCount,
    waterMaskPixelCount,
    unresolvedGapCount,
    boundsDeg: dem5a.boundsDeg,
  };
}

function sampleMergedTileBilinear(
  merged: MergedDemTileData,
  px: number,
  py: number,
): {
  readonly elevationTpM: number | null;
  readonly isWaterMask: boolean;
  readonly source: TerrainSampleSource;
} {
  const clampedX = Math.max(0, Math.min(merged.width - 1, px));
  const clampedY = Math.max(0, Math.min(merged.height - 1, py));
  const x0 = Math.floor(clampedX);
  const y0 = Math.floor(clampedY);
  const x1 = Math.min(merged.width - 1, x0 + 1);
  const y1 = Math.min(merged.height - 1, y0 + 1);
  const fx = clampedX - x0;
  const fy = clampedY - y0;

  const nearestIdx = Math.round(clampedY) * merged.width + Math.round(clampedX);
  const isWaterMask = merged.waterMask[nearestIdx] === 1;
  const flag = merged.sourceFlags[nearestIdx] ?? 3;

  const corners: readonly [number, number, number][] = [
    [x0, y0, (1 - fx) * (1 - fy)],
    [x1, y0, fx * (1 - fy)],
    [x0, y1, (1 - fx) * fy],
    [x1, y1, fx * fy],
  ];

  let sum = 0;
  let weight = 0;
  let anyDem10b = false;
  for (const [cx, cy, w] of corners) {
    const idx = cy * merged.width + cx;
    const val = merged.resolvedTpM[idx];
    if (val !== undefined && Number.isFinite(val)) {
      sum += val * w;
      weight += w;
      if (merged.sourceFlags[idx] === 1) {
        anyDem10b = true;
      }
    }
  }

  if (weight <= 1e-8) {
    return { elevationTpM: null, isWaterMask, source: 'missing' };
  }

  const source: TerrainSampleSource =
    flag === 1 || (isWaterMask && anyDem10b)
      ? 'dem10b_fallback'
      : flag === 2
        ? 'neighbor_fallback'
        : 'dem5a';

  return {
    elevationTpM: sum / weight,
    isWaterMask,
    source,
  };
}

function buildTerrainTileGeometries(
  merged: MergedDemTileData,
  segments: number,
  renderOrigin: LocalMetricPosition,
  frame: SpatialFrameSpec,
): {
  readonly landGeometry: THREE.BufferGeometry;
  readonly waterGeometry: THREE.BufferGeometry | null;
} {
  const gridN = Math.max(4, segments);
  const vertsPerSide = gridN + 1;
  const vertexCount = vertsPerSide * vertsPerSide;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const waterFlags = new Uint8Array(vertexCount);
  const validFlags = new Uint8Array(vertexCount);

  // Compute fallback mean elevation ONLY for rendering gap triangles if any exist
  let meanSum = 0;
  let meanCount = 0;
  for (let i = 0; i < merged.resolvedTpM.length; i += 1) {
    const v = merged.resolvedTpM[i];
    if (v !== undefined && Number.isFinite(v)) {
      meanSum += v;
      meanCount += 1;
    }
  }
  const renderGapFallbackY = meanCount > 0 ? meanSum / meanCount : 0;

  for (let gy = 0; gy <= gridN; gy += 1) {
    const v = gy / gridN;
    const py = v * (merged.height - 1);
    for (let gx = 0; gx <= gridN; gx += 1) {
      const u = gx / gridN;
      const px = u * (merged.width - 1);
      const vIdx = gy * vertsPerSide + gx;

      const geo = gsiTilePixelToLonLat(merged.coord, px, py, merged.width, merged.height);
      const zone9 = wgs84ToZone9(geo);
      const sample = sampleMergedTileBilinear(merged, px, py);
      const hasValid = sample.elevationTpM !== null;
      const yTp = hasValid ? sample.elevationTpM : renderGapFallbackY;

      // GSI DEM is ALREADY TP orthometric height — never subtract geoid N
      const local = zone9ToFloatingLocal(
        zone9,
        tagGsiDemOrthometricHeight(yTp),
        renderOrigin,
        frame,
      );

      positions[vIdx * 3] = local.x;
      positions[vIdx * 3 + 1] = local.y;
      positions[vIdx * 3 + 2] = local.z;
      uvs[vIdx * 2] = u;
      uvs[vIdx * 2 + 1] = 1 - v;
      waterFlags[vIdx] = sample.isWaterMask ? 1 : 0;
      validFlags[vIdx] = hasValid ? 1 : 0;
    }
  }

  const landIndices: number[] = [];
  const waterIndices: number[] = [];

  for (let gy = 0; gy < gridN; gy += 1) {
    for (let gx = 0; gx < gridN; gx += 1) {
      const a = gy * vertsPerSide + gx;
      const b = a + 1;
      const c = (gy + 1) * vertsPerSide + gx;
      const d = c + 1;

      const allValid =
        validFlags[a] === 1 && validFlags[b] === 1 && validFlags[c] === 1 && validFlags[d] === 1;
      if (!allValid) {
        continue;
      }

      const waterVotes =
        (waterFlags[a] ?? 0) + (waterFlags[b] ?? 0) + (waterFlags[c] ?? 0) + (waterFlags[d] ?? 0);
      // Right-handed +X East, +Z South: (a -> c -> b) faces +Y Up
      if (waterVotes >= 2) {
        waterIndices.push(a, c, b, b, c, d);
      } else {
        landIndices.push(a, c, b, b, c, d);
      }
    }
  }

  const landGeometry = new THREE.BufferGeometry();
  landGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  landGeometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  landGeometry.setIndex(landIndices);
  landGeometry.computeVertexNormals();
  landGeometry.computeBoundingBox();
  landGeometry.computeBoundingSphere();

  let waterGeometry: THREE.BufferGeometry | null = null;
  if (waterIndices.length > 0) {
    // Independent water surface mesh lifted by +0.02 m above fallback bed to avoid coplanar z-fighting
    const waterPos = new Float32Array(positions.length);
    waterPos.set(positions);
    for (let i = 1; i < waterPos.length; i += 3) {
      waterPos[i] = (waterPos[i] ?? 0) + 0.02;
    }
    waterGeometry = new THREE.BufferGeometry();
    waterGeometry.setAttribute('position', new THREE.BufferAttribute(waterPos, 3));
    waterGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    waterGeometry.setIndex(waterIndices);
    waterGeometry.computeVertexNormals();
    waterGeometry.computeBoundingBox();
    waterGeometry.computeBoundingSphere();
  }

  return { landGeometry, waterGeometry };
}

/**
 * GSI 5 m (`dem5a_png`) + 10 m (`dem_png` 10B fallback) Tokyo Core 7-ward terrain base layer.
 *
 * - Strictly treats `0x800000` as NA, falls back to parent `dem_png` 10B bilinear interpolation,
 *   and preserves an independent water mask mesh (never coerces NA to 0 m).
 * - Never subtracts geoid N from GSI TP orthometric heights.
 * - Exposes `sampleTerrainElevationTpM(eastM, northM)` for downstream free-camera anti-clipping
 *   and street-level draping.
 * - Tracks all GPU allocations in `GpuResourceRegistry` for zero-leak 10x mount/dispose.
 */
export class GsiTokyoTerrainLayer {
  readonly root: THREE.Group;
  readonly registry: GpuResourceRegistry;
  readonly frame: SpatialFrameSpec;
  readonly attributionText = GSI_DEM_ATTRIBUTION_TEXT;

  private readonly ownsRegistry: boolean;
  private readonly meshSegments: number;
  private readonly maxCachedTiles: number;
  private readonly fetchImpl: FetchLike;
  private readonly pngDecoder: TerrainPngDecoder;
  private readonly dem10bCache = new Map<string, DecodedGsiDemGrid>();
  private readonly mountedTiles = new Map<string, MountedTerrainTile>();
  private readonly sharedZeroLampTex: THREE.DataTexture;

  private qualityTier: QualityTier;
  private shaderState: PlateauCityShaderState;
  private lastLamplightMap: HeightEncodedLamplightMap | null = null;
  private renderOrigin: LocalMetricPosition = { ...ZERO_RENDER_ORIGIN };
  private touchSeq = 0;
  private evictedTileCount = 0;
  private disposed = false;

  constructor(options: GsiTokyoTerrainLayerOptions = {}) {
    this.root = new THREE.Group();
    this.root.name = 'senkiro_gsi_tokyo_5m_terrain_layer';

    this.frame = options.frame ?? TOKYO_CORRIDOR_FRAME;
    this.ownsRegistry = !options.registry;
    this.registry = options.registry ?? new GpuResourceRegistry();
    this.qualityTier = options.qualityTier ?? 'default';
    this.meshSegments = Math.max(8, Math.min(128, options.meshSegments ?? 32));
    this.maxCachedTiles = Math.max(4, options.maxCachedTiles ?? 64);

    this.fetchImpl =
      options.fetchImpl ??
      ((input, init) => {
        if (typeof globalThis.fetch !== 'function') {
          return Promise.reject(new Error('Global fetch is unavailable'));
        }
        return globalThis.fetch(input, init);
      });
    this.pngDecoder = options.pngDecoder ?? (async (bytes) => decodePngBytesToRgbaBrowser(bytes));

    this.shaderState = evaluatePlateauCityShaderStateForPreset(
      options.initialLightingPreset ?? 'noon',
      this.qualityTier,
    );

    this.sharedZeroLampTex = new THREE.DataTexture(
      new Uint8Array([0, 0, 0, 0]),
      1,
      1,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    this.sharedZeroLampTex.colorSpace = THREE.NoColorSpace;
    this.sharedZeroLampTex.minFilter = THREE.LinearFilter;
    this.sharedZeroLampTex.magFilter = THREE.LinearFilter;
    this.sharedZeroLampTex.generateMipmaps = false;
    this.sharedZeroLampTex.needsUpdate = true;
    this.registry.trackTexture(this.sharedZeroLampTex);
  }

  get currentRenderOrigin(): LocalMetricPosition {
    return this.renderOrigin;
  }

  /**
   * Registers a pre-decoded DEM10B tile (ZL14) into the fallback cache (offline fixtures or prefetched).
   */
  registerDem10bGrid(grid: DecodedGsiDemGrid): void {
    const key = gsiTileKey('dem_png', grid.coord);
    this.dem10bCache.set(key, grid);
  }

  /**
   * Mounts a pre-decoded DEM5A tile (ZL15) with strict DEM10B bilinear fallback & independent water mask.
   */
  mountDecodedDem5aGrid(
    dem5a: DecodedGsiDemGrid,
    dem10bOverride?: DecodedGsiDemGrid | null,
  ): MergedDemTileData {
    if (this.disposed) {
      throw new Error('Cannot mount DEM tile on disposed GsiTokyoTerrainLayer');
    }
    const parentCoord = getParentDem10bCoord(dem5a.coord);
    const parentKey = gsiTileKey('dem_png', parentCoord);
    const dem10b = dem10bOverride ?? this.dem10bCache.get(parentKey) ?? null;
    if (dem10bOverride) {
      this.dem10bCache.set(parentKey, dem10bOverride);
    }

    const merged = mergeDem5aWithDem10bFallback(dem5a, dem10b);
    const key = gsiTileKey('dem5a_png', dem5a.coord);

    if (this.mountedTiles.has(key)) {
      this.unmountTile(key);
    }

    const { landGeometry, waterGeometry } = buildTerrainTileGeometries(
      merged,
      this.meshSegments,
      this.renderOrigin,
      this.frame,
    );

    const landMaterial = new THREE.MeshStandardMaterial({
      name: `gsi_land_${key}`,
      color: 0x5c6066,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.FrontSide,
    });
    const landBinding = applyPlateauCityShaderToMaterial(landMaterial, {
      isBuilding: false,
      initialState: this.shaderState,
      sharedZeroLamplightTexture: this.sharedZeroLampTex,
      untexturedWallHex: 0x595d63,
      untexturedRoofHex: 0x52575e,
    });
    landBinding.updateState(this.shaderState, { lamplightMap: this.lastLamplightMap });

    const landMesh = new THREE.Mesh(landGeometry, landMaterial);
    landMesh.name = `gsi_dem5a_land_${dem5a.coord.z}_${dem5a.coord.x}_${dem5a.coord.y}`;
    landMesh.receiveShadow = true;

    const group = new THREE.Group();
    group.name = `gsi_terrain_tile_${dem5a.coord.z}_${dem5a.coord.x}_${dem5a.coord.y}`;
    group.add(landMesh);

    const geometries: THREE.BufferGeometry[] = [landGeometry];
    const materials: THREE.Material[] = [landMaterial];
    const bindings: PlateauShaderMaterialBinding[] = [landBinding];

    let waterMesh: THREE.Mesh | null = null;
    if (waterGeometry) {
      const waterMaterial = new THREE.MeshStandardMaterial({
        name: `gsi_water_mask_${key}`,
        color: 0x1c354c,
        roughness: 0.16,
        metalness: 0.08,
        side: THREE.FrontSide,
      });
      const waterBinding = applyPlateauCityShaderToMaterial(waterMaterial, {
        isBuilding: false,
        initialState: this.shaderState,
        sharedZeroLamplightTexture: this.sharedZeroLampTex,
        untexturedWallHex: 0x1b344a,
        untexturedRoofHex: 0x1a3044,
      });
      waterBinding.updateState(this.shaderState, { lamplightMap: this.lastLamplightMap });

      waterMesh = new THREE.Mesh(waterGeometry, waterMaterial);
      waterMesh.name = `gsi_water_mask_${dem5a.coord.z}_${dem5a.coord.x}_${dem5a.coord.y}`;
      waterMesh.userData.isWaterMask = true;
      group.add(waterMesh);

      geometries.push(waterGeometry);
      materials.push(waterMaterial);
      bindings.push(waterBinding);
    }

    for (const geom of geometries) {
      this.registry.trackGeometry(geom);
    }
    for (const mat of materials) {
      this.registry.trackMaterial(mat);
    }

    this.root.add(group);
    this.touchSeq += 1;
    this.mountedTiles.set(key, {
      key,
      merged,
      group,
      landMesh,
      waterMesh,
      geometries,
      materials,
      bindings,
      lastTouchedSeq: this.touchSeq,
    });

    this.enforceTileLruLimit(key);
    return merged;
  }

  /**
   * Fetches and mounts a DEM5A tile over simple CORS GET, automatically fetching the parent
   * DEM10B tile (`dem_png`) whenever any `0x800000` NA pixel is encountered.
   */
  async loadTile(coord: GsiTileCoord): Promise<MergedDemTileData> {
    const dem5a = await this.fetchAndDecodeTile('dem5a_png', coord);
    let dem10b: DecodedGsiDemGrid | null = null;
    if (dem5a.naPixelCount > 0) {
      const parentCoord = getParentDem10bCoord(coord);
      const parentKey = gsiTileKey('dem_png', parentCoord);
      dem10b = this.dem10bCache.get(parentKey) ?? null;
      if (!dem10b) {
        try {
          dem10b = await this.fetchAndDecodeTile('dem_png', parentCoord);
          this.dem10bCache.set(parentKey, dem10b);
        } catch {
          dem10b = null;
        }
      }
    }
    return this.mountDecodedDem5aGrid(dem5a, dem10b);
  }

  /**
   * Enumerates required ZL15 DEM5A tile coordinates for the Tokyo Core 7-ward bounding box
   * or a smaller region around a focus point.
   */
  listTileCoordsForBounds(
    bounds: GsiTileBoundsDeg = TOKYO_CORE_TERRAIN_BOUNDS_DEG,
    zoom: number = GSI_DEM5A_DEFAULT_ZOOM,
  ): GsiTileCoord[] {
    return enumerateGsiTilesInBounds(bounds, zoom);
  }

  /**
   * Public elevation query API (`EPSG:6677` Zone IX `eastM`, `northM` -> TP orthometric meters).
   * Returns `null` if the coordinate is outside loaded terrain tiles or has no valid DEM data
   * (NEVER fabricates 0 m).
   */
  sampleTerrainElevationTpM(eastM: number, northM: number): number | null {
    return this.sampleTerrainAtZone9(eastM, northM).elevationTpM;
  }

  /**
   * Detailed elevation query including water mask flag, source provenance, and `TaggedHeight`.
   */
  sampleTerrainAtZone9(eastM: number, northM: number): TerrainElevationSample {
    if (!Number.isFinite(eastM) || !Number.isFinite(northM)) {
      return {
        eastM,
        northM,
        elevationTpM: null,
        height: { heightKind: 'unknown', heightM: null, geoidModelApplied: null },
        source: 'missing',
        isWaterMask: false,
        tileKey: null,
      };
    }

    const geo = zone9ToWgs84({ eastM, northM });
    const coord = lonLatToGsiTileXY(geo, GSI_DEM5A_DEFAULT_ZOOM);
    const key = gsiTileKey('dem5a_png', coord);
    const mounted = this.mountedTiles.get(key);

    if (mounted) {
      this.touchSeq += 1;
      mounted.lastTouchedSeq = this.touchSeq;
      const { px, py } = lonLatToGsiTileFractionalPixel(
        geo,
        mounted.merged.coord,
        mounted.merged.width,
        mounted.merged.height,
      );
      const sampled = sampleMergedTileBilinear(mounted.merged, px, py);
      return {
        eastM,
        northM,
        elevationTpM: sampled.elevationTpM,
        height:
          sampled.elevationTpM !== null
            ? tagGsiDemOrthometricHeight(sampled.elevationTpM)
            : { heightKind: 'unknown', heightM: null, geoidModelApplied: null },
        source: sampled.source,
        isWaterMask: sampled.isWaterMask,
        tileKey: key,
      };
    }

    // Fallback to any loaded DEM10B tile covering the point
    const parentCoord = getParentDem10bCoord(coord);
    const parentKey = gsiTileKey('dem_png', parentCoord);
    const dem10b = this.dem10bCache.get(parentKey);
    if (dem10b) {
      const elev = sampleDemGridBilinearLonLat(dem10b, geo);
      if (elev !== null) {
        return {
          eastM,
          northM,
          elevationTpM: elev,
          height: tagGsiDemOrthometricHeight(elev),
          source: 'dem10b_fallback',
          isWaterMask: false,
          tileKey: parentKey,
        };
      }
    }

    return {
      eastM,
      northM,
      elevationTpM: null,
      height: { heightKind: 'unknown', heightM: null, geoidModelApplied: null },
      source: 'missing',
      isWaterMask: false,
      tileKey: null,
    };
  }

  /**
   * Convenience elevation sampler in floating-origin local coordinates (`x`, `z`).
   */
  sampleTerrainElevationAtLocalM(
    localX: number,
    localZ: number,
    renderOrigin: LocalMetricPosition = this.renderOrigin,
  ): number | null {
    const zone9 = localToZone9(
      { x: localX + renderOrigin.x, y: 0, z: localZ + renderOrigin.z },
      this.frame,
    );
    return this.sampleTerrainElevationTpM(zone9.eastM, zone9.northM);
  }

  updateLighting(
    solar: SolarEphemerisResult,
    options?: {
      readonly lookbookOverride?: LightingLookbookParams;
      readonly lamplightMap?: HeightEncodedLamplightMap | null;
      readonly qualityTier?: QualityTier;
    },
  ): void {
    if (this.disposed) {
      return;
    }
    if (options?.qualityTier) {
      this.qualityTier = options.qualityTier;
    }
    this.shaderState = evaluatePlateauCityShaderStateFromSolar(
      solar,
      this.qualityTier,
      options?.lookbookOverride,
    );
    if (options?.lamplightMap !== undefined) {
      this.lastLamplightMap = options.lamplightMap;
    }
    for (const tile of this.mountedTiles.values()) {
      for (const binding of tile.bindings) {
        binding.updateState(this.shaderState, { lamplightMap: this.lastLamplightMap });
      }
    }
  }

  rebaseRenderOrigin(cameraCorridorLocal: LocalMetricPosition): boolean {
    const { rebased, renderOrigin } = evaluateFloatingOriginRebase(
      cameraCorridorLocal,
      this.renderOrigin,
      this.frame,
    );
    if (!rebased) {
      return false;
    }
    const dx = renderOrigin.x - this.renderOrigin.x;
    const dy = renderOrigin.y - this.renderOrigin.y;
    const dz = renderOrigin.z - this.renderOrigin.z;
    this.renderOrigin = renderOrigin;
    for (const tile of this.mountedTiles.values()) {
      tile.group.position.x -= dx;
      tile.group.position.y -= dy;
      tile.group.position.z -= dz;
    }
    return true;
  }

  unmountTile(key: string): boolean {
    const tile = this.mountedTiles.get(key);
    if (!tile) {
      return false;
    }
    this.mountedTiles.delete(key);
    this.root.remove(tile.group);
    for (const geom of tile.geometries) {
      this.registry.untrackAndDisposeGeometry(geom);
    }
    for (const mat of tile.materials) {
      mat.dispose();
    }
    return true;
  }

  getStats(): GsiTerrainStats {
    let totalDem10bFallbackPixels = 0;
    let totalWaterMaskPixels = 0;
    let totalUnresolvedGapPixels = 0;
    let waterMeshCount = 0;

    for (const tile of this.mountedTiles.values()) {
      totalDem10bFallbackPixels += tile.merged.dem10bFallbackCount;
      totalWaterMaskPixels += tile.merged.waterMaskPixelCount;
      totalUnresolvedGapPixels += tile.merged.unresolvedGapCount;
      if (tile.waterMesh) {
        waterMeshCount += 1;
      }
    }

    return {
      loadedDem5aTiles: this.mountedTiles.size,
      loadedDem10bTiles: this.dem10bCache.size,
      totalDem10bFallbackPixels,
      totalWaterMaskPixels,
      totalUnresolvedGapPixels,
      meshCount: this.mountedTiles.size,
      waterMeshCount,
      evictedTileCount: this.evictedTileCount,
      renderOrigin: { ...this.renderOrigin },
    };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const key of [...this.mountedTiles.keys()]) {
      this.unmountTile(key);
    }
    this.mountedTiles.clear();
    this.dem10bCache.clear();
    this.registry.untrackAndDisposeTexture(this.sharedZeroLampTex);
    this.root.clear();
    if (this.ownsRegistry) {
      this.registry.disposeAll();
    }
  }

  private async fetchAndDecodeTile(
    dataset: GsiDemDatasetKind,
    coord: GsiTileCoord,
  ): Promise<DecodedGsiDemGrid> {
    const url = buildGsiDemTileUrl(dataset, coord);
    const init = createPlateauSafeRequestInit();
    const res = await this.fetchImpl(url, init);
    if (!res.ok) {
      throw new Error(
        `Failed to fetch GSI ${dataset} tile ${coord.z}/${coord.x}/${coord.y}: HTTP ${res.status}`,
      );
    }
    const bytes = await res.arrayBuffer();
    const decoded = await this.pngDecoder(bytes, coord, dataset);
    return decodeGsiDemRgbaBuffer(
      decoded.rgba,
      decoded.width || GSI_DEM_TILE_PIXELS,
      decoded.height || GSI_DEM_TILE_PIXELS,
      coord,
      dataset,
    );
  }

  private enforceTileLruLimit(protectedKey?: string): void {
    while (this.mountedTiles.size > this.maxCachedTiles) {
      let oldest: MountedTerrainTile | null = null;
      for (const candidate of this.mountedTiles.values()) {
        if (candidate.key === protectedKey && this.mountedTiles.size > 1) {
          continue;
        }
        if (!oldest || candidate.lastTouchedSeq < oldest.lastTouchedSeq) {
          oldest = candidate;
        }
      }
      if (!oldest) {
        break;
      }
      this.unmountTile(oldest.key);
      this.evictedTileCount += 1;
    }
  }
}

/**
 * Convenience functional wrapper around `GsiTokyoTerrainLayer.sampleTerrainElevationTpM`.
 */
export function sampleTerrainElevationTpM(
  layer: Pick<GsiTokyoTerrainLayer, 'sampleTerrainElevationTpM'>,
  eastM: number,
  northM: number,
): number | null {
  return layer.sampleTerrainElevationTpM(eastM, northM);
}
