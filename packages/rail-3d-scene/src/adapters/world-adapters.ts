import type { LocalMetricPosition, PhysicalTrack, StoppingAnchor } from '@senkiro/contracts';
import {
  type CompiledCorridorChunk,
  SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK,
} from '@senkiro/data-tokyo-3d';
import {
  buildCorridorCityWorkingSet,
  type CityLightingUniformState,
  type CityLodLevel,
  type CorridorCityWorkingSet,
  createProceduralRailWorldAdapter,
  type ProceduralRailCorridorAssembly,
  type StreetLampLightRecord,
} from '@senkiro/rail-3d-assets';
import { sampleTrack } from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { HeightEncodedLamplightMap, StreetLampSource } from '../lighting/lamplight-map.ts';
import type { LightingLookbookParams } from '../lighting/presets-and-exposure.ts';
import type { SolarEphemerisResult } from '../lighting/solar-ephemeris.ts';
import type { QualityTier } from '../types.ts';
import {
  type CorridorHeroPlacementRecord,
  normalizeHeroPlacements,
} from './corridor-hero-loader.ts';

export type WorldAdapterSourceKind = 'greybox_placeholder' | 'procedural_real';

export interface RailAdapterBuildContext {
  readonly track: PhysicalTrack;
  readonly departureStop: StoppingAnchor;
  readonly arrivalStop: StoppingAnchor;
  readonly registry: GpuResourceRegistry;
}

export interface RailAdapterStats {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly cpuBackingBytes: number;
}

/**
 * Pluggable adapter contract for W2-S1 (Procedural Rail, Viaduct, O-Guard & 3-Tier Platforms).
 * Stage 2 defaults to `createProceduralRailCorridorAdapter()` (`sourceKind: 'procedural_real'`);
 * `createGreyboxRailAdapter()` remains available as explicit fallback / test fixture.
 */
export interface ProceduralRailAdapter {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly root: THREE.Group;
  build(context: RailAdapterBuildContext): void;
  updateLighting(params: LightingLookbookParams): void;
  getStreetLamps(): readonly StreetLampSource[];
  getStats(): RailAdapterStats;
  getHeroPlacements?(): readonly CorridorHeroPlacementRecord[];
  setHeroProxyVisibility?(hiddenAssetIds: ReadonlySet<string>): void;
  getAssembly?(): ProceduralRailCorridorAssembly | null;
  dispose(): void;
}

export interface CityAdapterBuildContext {
  readonly track: PhysicalTrack;
  readonly seed: number;
  readonly registry: GpuResourceRegistry;
  readonly qualityTier?: QualityTier;
  readonly focusPosition?: LocalMetricPosition;
}

export interface CityAdapterStats {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly seed: number;
  readonly tileCount: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly cpuBackingBytes: number;
}

/**
 * Pluggable adapter contract for W2-S2 (Procedural Tokyo Cityscape, Facades & Draped Ground).
 * Stage 2 defaults to `createProceduralCityWorldAdapter()` (`sourceKind: 'procedural_real'`);
 * `createGreyboxCityAdapter()` remains available as explicit fallback / test fixture.
 */
export interface ProceduralCityAdapter {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly root: THREE.Group;
  readonly seed: number;
  build(context: CityAdapterBuildContext): void;
  updateLighting(
    params: LightingLookbookParams,
    lamplightMap: HeightEncodedLamplightMap,
    solar?: SolarEphemerisResult,
    qualityTier?: QualityTier,
  ): void;
  updateQualityTier?(tier: QualityTier): void;
  updateVisibility?(
    camera: THREE.Camera,
    focusPosition?: LocalMetricPosition,
    force?: boolean,
  ): void;
  getStreetLamps(): readonly StreetLampSource[];
  getStats(): CityAdapterStats;
  getWorkingSet?(): CorridorCityWorkingSet | null;
  getLastLightingState?(): CityLightingUniformState | null;
  dispose(): void;
}

export interface ProceduralRailCorridorAdapterOptions {
  readonly chunkLengthM?: number;
  readonly sweepStepM?: number;
  readonly northBufferShiftM?: number;
}

/**
 * Builds an open inverted-U overhead catenary portal arch matching `corridorHeroAssets.portal`
 * (`X ∈ [-0.36, 0.36], Y ∈ [0, 7.99], Z ∈ [-4.56, 4.56]`) so the procedural fallback proxy never
 * places a solid wall across the train clearance envelope (`Z ∈ [-4.0, +4.0], Y ∈ [0, 6.65]`).
 */
function buildOpenCatenaryPortalGeometry(): THREE.BufferGeometry {
  const parts: THREE.BoxGeometry[] = [
    new THREE.BoxGeometry(0.42, 7.99, 0.42), // left mast at Z = -4.35
    new THREE.BoxGeometry(0.42, 7.99, 0.42), // right mast at Z = +4.35
    new THREE.BoxGeometry(0.48, 0.95, 9.12), // top crossbeam at Y = 7.25
  ];
  parts[0]?.translate(0, 3.995, -4.35);
  parts[1]?.translate(0, 3.995, 4.35);
  parts[2]?.translate(0, 7.25, 0);

  let totalVerts = 0;
  let totalIdx = 0;
  for (const part of parts) {
    totalVerts += part.attributes.position?.count ?? 0;
    totalIdx += part.index?.count ?? 0;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const part of parts) {
    const pos = part.attributes.position as THREE.BufferAttribute;
    const norm = part.attributes.normal as THREE.BufferAttribute;
    const uv = part.attributes.uv as THREE.BufferAttribute;
    const idx = part.index as THREE.BufferAttribute;

    positions.set(pos.array as Float32Array, vOffset * 3);
    normals.set(norm.array as Float32Array, vOffset * 3);
    uvs.set(uv.array as Float32Array, vOffset * 2);
    for (let k = 0; k < idx.count; k += 1) {
      indices[iOffset + k] = idx.getX(k) + vOffset;
    }
    vOffset += pos.count;
    iOffset += idx.count;
    part.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

const HERO_PROXY_ID_RE = /(?:^rail_hero_instanced_|_instanced_)([a-z0-9-]+)$/;

/**
 * Stage 2 default real procedural rail & station world adapter (`sourceKind: 'procedural_real'`).
 * Wraps W2-S1 `createProceduralRailWorldAdapter()`, exposes all 20 canopy/underpass lamps
 * and W1-S4 hero placement matrices, and registers all GPU resources in `GpuResourceRegistry`.
 */
export function createProceduralRailCorridorAdapter(
  options: ProceduralRailCorridorAdapterOptions = {},
): ProceduralRailAdapter {
  const root = new THREE.Group();
  root.name = 'senkiro_procedural_rail_corridor_adapter';
  let inner: ReturnType<typeof createProceduralRailWorldAdapter> | null = null;
  let heroPlacements: CorridorHeroPlacementRecord[] = [];

  return {
    sourceKind: 'procedural_real',
    root,
    build({ track, departureStop, arrivalStop, registry }) {
      if (inner) {
        inner.dispose();
        inner = null;
      }
      root.clear();
      heroPlacements = [];

      // Only apply north staging buffer shift when track includes the north extension (> 1,300 m).
      const inferredShift =
        options.northBufferShiftM ??
        (track.lengthM > 1300 ? Math.max(0, departureStop.arcSM - 50.1) : 0);

      inner = createProceduralRailWorldAdapter({
        ...(options.chunkLengthM !== undefined ? { chunkLengthM: options.chunkLengthM } : {}),
        ...(options.sweepStepM !== undefined ? { sweepStepM: options.sweepStepM } : {}),
        northBufferShiftM: inferredShift,
      });

      inner.build({
        track,
        departureStop,
        arrivalStop,
        registry,
      });

      // Replace solid bounding-box catenary portal proxy with an open inverted-U arch (same 1 draw call)
      // so the forward camera view along the centerline is 100% unobstructed even before GLBs load.
      inner.root.traverse((obj) => {
        const mesh = obj as Partial<THREE.InstancedMesh>;
        if (mesh.isMesh && obj.name === 'rail_hero_instanced_portal' && mesh.geometry) {
          const oldGeo = mesh.geometry;
          const openPortalGeo = buildOpenCatenaryPortalGeometry();
          mesh.geometry = openPortalGeo;
          registry.untrackAndDisposeGeometry(oldGeo);
          registry.trackGeometry(openPortalGeo);
        }
      });

      // Ensure textures (e.g., un-tone-mapped dynamic station sign textures) are also tracked.
      registry.trackObject3D(inner.root);
      root.add(inner.root);

      const assembly = inner.getAssembly();
      if (assembly) {
        heroPlacements = normalizeHeroPlacements(assembly.tracks.heroPlacements, [
          ...assembly.shinOkubo.heroPlacements,
          ...assembly.shinjukuTrack14.heroPlacements,
          ...assembly.extraStations.flatMap((s) => s.heroPlacements),
        ]);
      }
    },
    updateLighting(params) {
      inner?.updateLighting({ canopyEmissiveIntensity: params.canopyEmissiveIntensity });
    },
    getStreetLamps() {
      return inner ? inner.getStreetLamps() : [];
    },
    getStats() {
      if (!inner) {
        return {
          sourceKind: 'procedural_real',
          drawCalls: 0,
          triangles: 0,
          cpuBackingBytes: 0,
        };
      }
      return inner.getStats();
    },
    getHeroPlacements() {
      return heroPlacements;
    },
    setHeroProxyVisibility(hiddenAssetIds) {
      if (!inner) {
        return;
      }
      inner.root.traverse((obj) => {
        const mesh = obj as Partial<THREE.Mesh>;
        if (!mesh.isMesh) {
          return;
        }
        const match = HERO_PROXY_ID_RE.exec(obj.name);
        if (!match) {
          return;
        }
        const assetId = match[1];
        if (assetId) {
          obj.visible = !hiddenAssetIds.has(assetId);
        }
      });
    },
    getAssembly() {
      return inner ? inner.getAssembly() : null;
    },
    dispose() {
      inner?.dispose();
      inner = null;
      heroPlacements = [];
      root.clear();
      root.removeFromParent();
    },
  };
}

export interface ProceduralCityWorldAdapterOptions {
  /** Compiled 256 m corridor chunks (defaults to all 28 `SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK` chunks). */
  readonly chunks?: readonly CompiledCorridorChunk[];
  readonly forceLodLevel?: CityLodLevel;
  readonly renderOrigin?: LocalMetricPosition;
  readonly aerialRoofMap?: THREE.Texture | null;
}

export function convertCityLampRecordsToSources(
  records: readonly StreetLampLightRecord[],
): StreetLampSource[] {
  return records.map((rec) => ({
    position: {
      x: rec.worldX,
      // Encode ground surface TP elevation in A-channel for anti-bleed mask
      y: rec.groundElevationM,
      z: rec.worldZ,
    },
    radiusM: rec.radiusM,
    colorHex: rec.colorHex,
    intensity: rec.lampKind === 'warm_sodium' ? 0.95 : 0.85,
  }));
}

export function buildCityLightingUniformState(params: {
  readonly lookbook: LightingLookbookParams;
  readonly lamplightMap: HeightEncodedLamplightMap;
  readonly solar?: SolarEphemerisResult;
  readonly qualityTier: QualityTier;
}): CityLightingUniformState {
  const { lookbook, lamplightMap, solar, qualityTier } = params;
  const sunDir = solar
    ? new THREE.Vector3(
        solar.sunDirection.x,
        solar.sunDirection.y,
        solar.sunDirection.z,
      ).normalize()
    : new THREE.Vector3(-0.1418, 0.7089, 0.6909).normalize();

  const isCompat = qualityTier === 'compat';
  return {
    sunAltitudeDeg: solar?.altitudeDeg ?? 45.15,
    sunDirection: sunDir,
    skyTopColor: new THREE.Color(lookbook.skyTopColorHex),
    skyHorizonColor: new THREE.Color(lookbook.skyHorizonColorHex),
    windowEmissive: lookbook.windowEmissive,
    lampGroundGain: isCompat ? 0.0 : lookbook.lampGroundGain,
    qualityTier,
    lampMap: {
      texture: isCompat ? null : lamplightMap.mapTexture,
      centerX: lamplightMap.centerXZ.x,
      centerZ: lamplightMap.centerXZ.z,
      halfExtentM: lamplightMap.coverageM * 0.5,
      heightMinM: lamplightMap.minHeightM,
      heightMaxM: lamplightMap.maxHeightM,
    },
  };
}

/**
 * Merges static city meshes across all 28 corridor chunks by shared material, shadow flags,
 * and vertex-attribute layout (and combines matching InstancedMeshes per material) so the
 * entire Tokyo cityscape submits in ~22–26 draw calls instead of ~154, dramatically cutting
 * per-frame WebGL VAO/uniform CPU overhead with identical visuals.
 */
function buildBatchedCityGroup(
  sourceRoot: THREE.Object3D,
  registry: GpuResourceRegistry,
): { readonly group: THREE.Group; dispose(): void } {
  sourceRoot.updateMatrixWorld(true);
  const batchedRoot = new THREE.Group();
  batchedRoot.name = 'senkiro_tokyo_city_batched';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedInstanced: THREE.InstancedMesh[] = [];

  interface StaticBucket {
    readonly material: THREE.Material;
    readonly castShadow: boolean;
    readonly receiveShadow: boolean;
    readonly attrNames: readonly string[];
    readonly meshes: THREE.Mesh[];
  }
  interface InstancedBucket {
    readonly material: THREE.Material;
    readonly castShadow: boolean;
    readonly receiveShadow: boolean;
    readonly templateGeo: THREE.BufferGeometry;
    readonly meshes: THREE.InstancedMesh[];
  }

  const staticBuckets = new Map<string, StaticBucket>();
  const instancedBuckets = new Map<string, InstancedBucket>();

  sourceRoot.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.geometry || !mesh.material || Array.isArray(mesh.material)) {
      return;
    }
    const geo = mesh.geometry;
    const mat = mesh.material;
    const cast = Boolean(mesh.castShadow);
    const recv = Boolean(mesh.receiveShadow);
    const inst = obj as Partial<THREE.InstancedMesh>;

    if (inst.isInstancedMesh) {
      const posCount = geo.attributes.position?.count ?? 0;
      const idxCount = geo.index?.count ?? 0;
      const key = `${mat.uuid}|${cast ? 1 : 0}|${recv ? 1 : 0}|${posCount}|${idxCount}`;
      let bucket = instancedBuckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: cast,
          receiveShadow: recv,
          templateGeo: geo,
          meshes: [],
        };
        instancedBuckets.set(key, bucket);
      }
      bucket.meshes.push(obj as THREE.InstancedMesh);
      return;
    }

    const attrNames = Object.keys(geo.attributes).sort();
    const key = `${mat.uuid}|${cast ? 1 : 0}|${recv ? 1 : 0}|${attrNames.join(',')}|${geo.index ? 'idx' : 'non'}`;
    let bucket = staticBuckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: cast,
        receiveShadow: recv,
        attrNames,
        meshes: [],
      };
      staticBuckets.set(key, bucket);
    }
    bucket.meshes.push(obj as THREE.Mesh);
  });

  const tmpVec = new THREE.Vector3();
  const tmpNormalMat = new THREE.Matrix3();
  const identityEl = new THREE.Matrix4().elements;
  const isIdentityMatrix = (m: THREE.Matrix4): boolean => {
    const e = m.elements;
    for (let i = 0; i < 16; i += 1) {
      if (Math.abs((e[i] as number) - (identityEl[i] as number)) > 1e-6) {
        return false;
      }
    }
    return true;
  };

  let staticIdx = 0;
  for (const bucket of staticBuckets.values()) {
    const firstGeo = bucket.meshes[0]?.geometry;
    if (!firstGeo) {
      continue;
    }
    let totalVerts = 0;
    let totalIndices = 0;
    const hasIndex = firstGeo.index !== null;
    for (const m of bucket.meshes) {
      totalVerts += m.geometry.attributes.position?.count ?? 0;
      if (hasIndex && m.geometry.index) {
        totalIndices += m.geometry.index.count;
      }
    }
    if (totalVerts === 0) {
      continue;
    }

    const merged = new THREE.BufferGeometry();
    const attrMeta = bucket.attrNames.map((name) => {
      const sample = firstGeo.attributes[name] as THREE.BufferAttribute;
      return {
        name,
        itemSize: sample.itemSize,
        normalized: sample.normalized,
        out: new Float32Array(totalVerts * sample.itemSize),
      };
    });
    const outIndices = hasIndex ? new Uint32Array(totalIndices) : null;

    let vOffset = 0;
    let iOffset = 0;
    for (const m of bucket.meshes) {
      const geo = m.geometry;
      const vCount = geo.attributes.position?.count ?? 0;
      if (vCount === 0) {
        continue;
      }
      const identity = isIdentityMatrix(m.matrixWorld);
      if (!identity) {
        tmpNormalMat.getNormalMatrix(m.matrixWorld);
      }

      for (const meta of attrMeta) {
        const src = geo.attributes[meta.name] as THREE.BufferAttribute;
        const dst = meta.out;
        const stride = meta.itemSize;
        if (!identity && meta.name === 'position' && stride === 3) {
          for (let v = 0; v < vCount; v += 1) {
            tmpVec.fromBufferAttribute(src, v).applyMatrix4(m.matrixWorld);
            const o = (vOffset + v) * 3;
            dst[o] = tmpVec.x;
            dst[o + 1] = tmpVec.y;
            dst[o + 2] = tmpVec.z;
          }
        } else if (!identity && meta.name === 'normal' && stride === 3) {
          for (let v = 0; v < vCount; v += 1) {
            tmpVec.fromBufferAttribute(src, v).applyMatrix3(tmpNormalMat).normalize();
            const o = (vOffset + v) * 3;
            dst[o] = tmpVec.x;
            dst[o + 1] = tmpVec.y;
            dst[o + 2] = tmpVec.z;
          }
        } else {
          dst.set(src.array as ArrayLike<number>, vOffset * stride);
        }
      }

      if (outIndices && geo.index) {
        const srcIdx = geo.index;
        for (let k = 0; k < srcIdx.count; k += 1) {
          outIndices[iOffset + k] = srcIdx.getX(k) + vOffset;
        }
        iOffset += srcIdx.count;
      }
      vOffset += vCount;
    }

    for (const meta of attrMeta) {
      merged.setAttribute(
        meta.name,
        new THREE.BufferAttribute(meta.out, meta.itemSize, meta.normalized),
      );
    }
    if (outIndices) {
      merged.setIndex(new THREE.BufferAttribute(outIndices, 1));
    }
    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.name = `city_batched_${bucket.material.name || staticIdx}`;
    staticIdx += 1;
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.matrixWorld.copy(mesh.matrix);
    batchedRoot.add(mesh);
    ownedGeos.push(merged);
    registry.trackGeometry(merged);
    registry.trackMaterial(bucket.material);
  }

  const instMat = new THREE.Matrix4();
  const worldInstMat = new THREE.Matrix4();
  let instIdx = 0;
  for (const bucket of instancedBuckets.values()) {
    let totalCount = 0;
    for (const m of bucket.meshes) {
      totalCount += m.count;
    }
    if (totalCount === 0) {
      continue;
    }
    const geoClone = bucket.templateGeo.clone();
    const combined = new THREE.InstancedMesh(geoClone, bucket.material, totalCount);
    combined.name = `city_batched_inst_${bucket.material.name || instIdx}`;
    instIdx += 1;
    combined.castShadow = bucket.castShadow;
    combined.receiveShadow = bucket.receiveShadow;
    let cursor = 0;
    for (const m of bucket.meshes) {
      const identity = isIdentityMatrix(m.matrixWorld);
      for (let i = 0; i < m.count; i += 1) {
        m.getMatrixAt(i, instMat);
        if (identity) {
          combined.setMatrixAt(cursor, instMat);
        } else {
          worldInstMat.multiplyMatrices(m.matrixWorld, instMat);
          combined.setMatrixAt(cursor, worldInstMat);
        }
        cursor += 1;
      }
    }
    combined.instanceMatrix.needsUpdate = true;
    combined.computeBoundingBox();
    combined.computeBoundingSphere();
    combined.matrixAutoUpdate = false;
    combined.updateMatrix();
    combined.matrixWorld.copy(combined.matrix);
    batchedRoot.add(combined);
    ownedGeos.push(geoClone);
    ownedInstanced.push(combined);
    registry.trackGeometry(geoClone);
    registry.trackMaterial(bucket.material);
  }

  batchedRoot.matrixAutoUpdate = false;
  batchedRoot.updateMatrix();
  batchedRoot.matrixWorld.copy(batchedRoot.matrix);

  return {
    group: batchedRoot,
    dispose() {
      for (const inst of ownedInstanced) {
        inst.dispose();
      }
      for (const geo of ownedGeos) {
        geo.dispose();
      }
      batchedRoot.clear();
      batchedRoot.removeFromParent();
    },
  };
}

/**
 * Stage 2 default real procedural Tokyo cityscape adapter (`sourceKind: 'procedural_real'`).
 * Consumes `@senkiro/data-tokyo-3d` (`SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK`, 28 compiled 256 m chunks)
 * + W2-S2 `buildCorridorCityWorkingSet` / `SharedCityMaterialLibrary`, syncing four-period solar
 * lighting and height-encoded `HeightEncodedLamplightMap` uniforms every frame.
 */
export function createProceduralCityWorldAdapter(
  options: ProceduralCityWorldAdapterOptions = {},
): ProceduralCityAdapter {
  const root = new THREE.Group();
  root.name = 'senkiro_procedural_city_world_adapter';
  let currentSeed = 20261015;
  let activeQuality: QualityTier = 'default';
  let workingSet: CorridorCityWorkingSet | null = null;
  let batchedCity: { readonly group: THREE.Group; dispose(): void } | null = null;
  let lamps: StreetLampSource[] = [];
  let lastLightingState: CityLightingUniformState | null = null;
  let lastContext: CityAdapterBuildContext | null = null;
  const scratchSunDir = new THREE.Vector3(-0.1418, 0.7089, 0.6909).normalize();
  const scratchSkyTop = new THREE.Color();
  const scratchSkyHorizon = new THREE.Color();
  let lastSunAlt = Number.NaN;
  let lastSkyTopHex = -1;
  let lastSkyHorizonHex = -1;
  let lastWindowEmissive = Number.NaN;
  let lastLampGain = Number.NaN;
  let lastLampTier: QualityTier | null = null;
  let lastLampUpdates = -1;
  let lastLampTex: THREE.Texture | null | undefined;

  function buildInternal(context: CityAdapterBuildContext, tier: QualityTier): void {
    if (batchedCity) {
      batchedCity.dispose();
      batchedCity = null;
    }
    if (workingSet) {
      workingSet.dispose();
      workingSet = null;
    }
    root.clear();
    lamps = [];
    currentSeed = context.seed;
    activeQuality = tier;
    lastContext = context;

    const chunks =
      options.chunks ?? Object.values(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data.chunksById);
    const focus =
      context.focusPosition ?? sampleTrack(context.track, context.track.lengthM * 0.5).position;

    workingSet = buildCorridorCityWorkingSet(chunks, focus, {
      qualityTier: tier,
      ...(options.forceLodLevel !== undefined ? { forceLodLevel: options.forceLodLevel } : {}),
      ...(options.renderOrigin ? { renderOrigin: options.renderOrigin } : {}),
      ...(options.aerialRoofMap !== undefined ? { aerialRoofMap: options.aerialRoofMap } : {}),
    });

    // Batch all 28 static chunks by shared material (~154 -> ~26 draw calls) and release unmerged chunk geometries.
    batchedCity = buildBatchedCityGroup(workingSet.rootGroup, context.registry);
    for (const chunk of workingSet.chunks) {
      chunk.group.traverse((obj) => {
        const mesh = obj as Partial<THREE.Mesh>;
        if (mesh.isMesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
      });
    }
    context.registry.trackObject3D(batchedCity.group);
    for (const set of Object.values(workingSet.materialLibrary.textureLibrary.sets)) {
      context.registry.trackTexture(set.albedoMap);
      context.registry.trackTexture(set.roughnessMap);
      context.registry.trackTexture(set.normalMap);
    }

    root.add(batchedCity.group);
    root.matrixAutoUpdate = false;
    root.updateMatrix();
    root.matrixWorld.copy(root.matrix);
    lamps = convertCityLampRecordsToSources(workingSet.streetLampLights);

    if (lastLightingState) {
      workingSet.updateLighting({ ...lastLightingState, qualityTier: tier });
      lastLampTier = tier;
    } else {
      lastLampTier = null;
    }
    lastLampUpdates = -1;
    lastLampTex = undefined;
  }

  return {
    sourceKind: 'procedural_real',
    root,
    get seed() {
      return currentSeed;
    },
    build(context) {
      buildInternal(context, context.qualityTier ?? activeQuality);
    },
    updateLighting(params, lamplightMap, solar, qualityTier) {
      const tier = qualityTier ?? activeQuality;
      activeQuality = tier;
      const isCompat = tier === 'compat';
      const sunAlt = solar?.altitudeDeg ?? 45.15;
      const lampGain = isCompat ? 0.0 : params.lampGroundGain;
      const lampTex = isCompat ? null : lamplightMap.mapTexture;
      const lampUpdates = isCompat ? 0 : lamplightMap.totalUpdates;

      if (
        lastLightingState !== null &&
        sunAlt === lastSunAlt &&
        params.skyTopColorHex === lastSkyTopHex &&
        params.skyHorizonColorHex === lastSkyHorizonHex &&
        params.windowEmissive === lastWindowEmissive &&
        lampGain === lastLampGain &&
        tier === lastLampTier &&
        lampUpdates === lastLampUpdates &&
        lampTex === lastLampTex
      ) {
        return;
      }

      if (solar) {
        scratchSunDir
          .set(solar.sunDirection.x, solar.sunDirection.y, solar.sunDirection.z)
          .normalize();
      } else {
        scratchSunDir.set(-0.1418, 0.7089, 0.6909).normalize();
      }
      scratchSkyTop.setHex(params.skyTopColorHex);
      scratchSkyHorizon.setHex(params.skyHorizonColorHex);

      const center = lamplightMap.centerXZ;
      const state: CityLightingUniformState = {
        sunAltitudeDeg: sunAlt,
        sunDirection: scratchSunDir,
        skyTopColor: scratchSkyTop,
        skyHorizonColor: scratchSkyHorizon,
        windowEmissive: params.windowEmissive,
        lampGroundGain: lampGain,
        qualityTier: tier,
        lampMap: {
          texture: lampTex,
          centerX: center.x,
          centerZ: center.z,
          halfExtentM: lamplightMap.coverageM * 0.5,
          heightMinM: lamplightMap.minHeightM,
          heightMaxM: lamplightMap.maxHeightM,
        },
      };
      lastSunAlt = sunAlt;
      lastSkyTopHex = params.skyTopColorHex;
      lastSkyHorizonHex = params.skyHorizonColorHex;
      lastWindowEmissive = params.windowEmissive;
      lastLampGain = lampGain;
      lastLampTier = tier;
      lastLampUpdates = lampUpdates;
      lastLampTex = lampTex;
      lastLightingState = state;
      workingSet?.updateLighting(state);
    },
    updateQualityTier(tier) {
      if (tier === activeQuality) {
        return;
      }
      activeQuality = tier;
      if (lastContext && workingSet) {
        buildInternal(lastContext, tier);
      }
    },
    getStreetLamps() {
      return lamps;
    },
    getStats() {
      if (!workingSet) {
        return {
          sourceKind: 'procedural_real',
          seed: currentSeed,
          tileCount: 0,
          drawCalls: 0,
          triangles: 0,
          cpuBackingBytes: 0,
        };
      }
      let drawCalls = 0;
      let triangles = 0;
      for (const chunk of workingSet.chunks) {
        drawCalls += chunk.metrics.drawCalls.total;
        triangles += chunk.metrics.triangles.total;
      }
      return {
        sourceKind: 'procedural_real',
        seed: currentSeed,
        tileCount: workingSet.chunks.length,
        drawCalls,
        triangles,
        cpuBackingBytes: workingSet.summary.totalCpuByteLength,
      };
    },
    getWorkingSet() {
      return workingSet;
    },
    getLastLightingState() {
      return lastLightingState;
    },
    dispose() {
      batchedCity?.dispose();
      batchedCity = null;
      workingSet?.dispose();
      workingSet = null;
      lamps = [];
      lastLightingState = null;
      lastContext = null;
      lastSunAlt = Number.NaN;
      lastSkyTopHex = -1;
      lastSkyHorizonHex = -1;
      lastWindowEmissive = Number.NaN;
      lastLampGain = Number.NaN;
      lastLampTier = null;
      lastLampUpdates = -1;
      lastLampTex = undefined;
      root.clear();
      root.removeFromParent();
    },
  };
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function countObjectStats(root: THREE.Object3D): {
  readonly drawCalls: number;
  readonly triangles: number;
} {
  let drawCalls = 0;
  let triangles = 0;
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) {
      return;
    }
    drawCalls += 1;
    const idx = mesh.geometry.index;
    const pos = mesh.geometry.attributes.position;
    const baseTris = idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
    const inst = obj as Partial<THREE.InstancedMesh>;
    const count = inst.isInstancedMesh ? (inst.count ?? 1) : 1;
    triangles += Math.floor(baseTris) * count;
  });
  return { drawCalls, triangles };
}

/**
 * Honest greybox fixture for W2-S1 (explicit fallback / lightweight test fixture).
 * Uses low-saturation physical albedo (never pure white #FFFFFF).
 */
export function createGreyboxRailAdapter(): ProceduralRailAdapter {
  const root = new THREE.Group();
  root.name = 'senkiro_greybox_rail_adapter';
  let canopyLightMat: THREE.MeshStandardMaterial | null = null;
  let registryRef: GpuResourceRegistry | null = null;
  let lamps: StreetLampSource[] = [];

  return {
    sourceKind: 'greybox_placeholder',
    root,
    build({ track, departureStop, arrivalStop, registry }) {
      registryRef = registry;
      root.clear();
      lamps = [];

      const ballastMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_ballast',
          color: 0x544f4b,
          roughness: 0.92,
          metalness: 0.0,
        }),
      );
      const railMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_steel',
          color: 0x62666b,
          roughness: 0.42,
          metalness: 0.85,
        }),
      );
      const platformMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_platform',
          color: 0x6b6e70,
          roughness: 0.84,
          metalness: 0.05,
        }),
      );
      const bridgeMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_oguard',
          color: 0x3b444e,
          roughness: 0.65,
          metalness: 0.45,
        }),
      );
      canopyLightMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_canopy_light',
          color: 0xf4f0e4,
          emissive: 0xfff1d6,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        }),
      );

      const stepM = 10;
      const segCount = Math.max(1, Math.floor(track.lengthM / stepM));
      const ballastGeo = registry.trackGeometry(new THREE.BoxGeometry(3.8, 0.35, stepM + 0.1));
      const railGeo = registry.trackGeometry(new THREE.BoxGeometry(0.08, 0.14, stepM + 0.05));
      const ballastInst = new THREE.InstancedMesh(ballastGeo, ballastMat, segCount);
      ballastInst.name = 'greybox_ballast_instanced';
      ballastInst.receiveShadow = true;

      const railInst = new THREE.InstancedMesh(railGeo, railMat, segCount * 2);
      railInst.name = 'greybox_rails_1067mm_instanced';

      const dummy = new THREE.Object3D();
      const halfGauge = 1.067 * 0.5;
      for (let i = 0; i < segCount; i += 1) {
        const s0 = i * stepM;
        const s1 = Math.min(track.lengthM, (i + 1) * stepM);
        const p0 = sampleTrack(track, s0).position;
        const p1 = sampleTrack(track, s1).position;
        const midX = (p0.x + p1.x) * 0.5;
        const midY = (p0.y + p1.y) * 0.5;
        const midZ = (p0.z + p1.z) * 0.5;
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const yaw = Math.atan2(dx, dz);

        dummy.position.set(midX, midY - 0.18, midZ);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        ballastInst.setMatrixAt(i, dummy.matrix);

        const lenXZ = Math.max(1e-6, Math.hypot(dx, dz));
        const rx = -dz / lenXZ;
        const rz = dx / lenXZ;
        for (const [rIdx, sign] of [
          [0, -1],
          [1, 1],
        ] as const) {
          dummy.position.set(
            midX + rx * halfGauge * sign,
            midY - 0.02,
            midZ + rz * halfGauge * sign,
          );
          dummy.rotation.set(0, yaw, 0);
          dummy.updateMatrix();
          railInst.setMatrixAt(i * 2 + rIdx, dummy.matrix);
        }
      }
      ballastInst.instanceMatrix.needsUpdate = true;
      railInst.instanceMatrix.needsUpdate = true;
      root.add(ballastInst);
      root.add(railInst);

      const addPlatform = (name: string, stop: StoppingAnchor, lengthM: number) => {
        const centerS = Math.max(
          lengthM * 0.5,
          Math.min(track.lengthM - 5, stop.arcSM - lengthM * 0.45),
        );
        const pt = sampleTrack(track, centerS).position;
        const ahead = sampleTrack(track, Math.min(track.lengthM, centerS + 5)).position;
        const dx = ahead.x - pt.x;
        const dz = ahead.z - pt.z;
        const lenXZ = Math.max(1e-6, Math.hypot(dx, dz));
        const rightX = -dz / lenXZ;
        const rightZ = dx / lenXZ;
        const sideSign = stop.openingSide === 'left' ? -1 : 1;
        const widthM = 7.5;
        const offset = (1.525 + widthM * 0.5) * sideSign;

        const platGeo = registry.trackGeometry(new THREE.BoxGeometry(widthM, 1.1, lengthM));
        const platMesh = new THREE.Mesh(platGeo, platformMat);
        platMesh.name = name;
        platMesh.position.set(pt.x + rightX * offset, pt.y + 0.55, pt.z + rightZ * offset);
        platMesh.rotation.y = Math.atan2(dx, dz);
        platMesh.receiveShadow = true;
        root.add(platMesh);

        if (stop.trackNumber === '14' && canopyLightMat) {
          const stripGeo = registry.trackGeometry(new THREE.BoxGeometry(1.2, 0.14, lengthM * 0.85));
          const strip = new THREE.Mesh(stripGeo, canopyLightMat);
          strip.name = 'greybox_shinjuku_track14_canopy_strip';
          strip.position.set(pt.x + rightX * offset, pt.y + 4.9, pt.z + rightZ * offset);
          strip.rotation.y = Math.atan2(dx, dz);
          root.add(strip);

          for (let k = -3; k <= 3; k += 1) {
            lamps.push({
              position: {
                x: pt.x + rightX * offset + (dx / lenXZ) * (k * 28),
                y: pt.y + 1.1,
                z: pt.z + rightZ * offset + (dz / lenXZ) * (k * 28),
              },
              radiusM: 22,
              colorHex: 0xdce8ff,
              intensity: 0.9,
            });
          }
        }
      };

      addPlatform('greybox_shin_okubo_platform_2', departureStop, 210);
      addPlatform('greybox_shinjuku_platform_14', arrivalStop, 225);

      if (track.lengthM > 840) {
        const og = sampleTrack(track, 833).position;
        const ogGeo = registry.trackGeometry(new THREE.BoxGeometry(18, 1.4, 34));
        const ogMesh = new THREE.Mesh(ogGeo, bridgeMat);
        ogMesh.name = 'greybox_shinjuku_oguard_bridge';
        ogMesh.position.set(og.x, og.y - 1.1, og.z);
        root.add(ogMesh);

        lamps.push({
          position: { x: og.x, y: 31.5, z: og.z },
          radiusM: 26,
          colorHex: 0xffaa55,
          intensity: 1.0,
        });
      }
    },
    updateLighting(params) {
      if (canopyLightMat) {
        canopyLightMat.emissiveIntensity = params.canopyEmissiveIntensity;
      }
    },
    getStreetLamps() {
      return lamps;
    },
    getStats() {
      const { drawCalls, triangles } = countObjectStats(root);
      return {
        sourceKind: 'greybox_placeholder',
        drawCalls,
        triangles,
        cpuBackingBytes: registryRef ? Math.floor(registryRef.measureGeometryCpuBytes() * 0.25) : 0,
      };
    },
    dispose() {
      root.clear();
      root.removeFromParent();
      lamps = [];
      canopyLightMat = null;
    },
  };
}

/**
 * Honest greybox fixture for W2-S2 (explicit fallback / lightweight test fixture).
 */
export function createGreyboxCityAdapter(initialSeed = 20261015): ProceduralCityAdapter {
  const root = new THREE.Group();
  root.name = 'senkiro_greybox_city_adapter';
  let currentSeed = initialSeed;
  let windowMat: THREE.MeshStandardMaterial | null = null;
  let tileCount = 0;
  let lamps: StreetLampSource[] = [];

  return {
    sourceKind: 'greybox_placeholder',
    root,
    get seed() {
      return currentSeed;
    },
    build({ track, seed, registry }) {
      currentSeed = seed;
      root.clear();
      lamps = [];

      const groundMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_city_greybox_ground',
          color: 0x5a5d60,
          roughness: 0.9,
          metalness: 0.0,
        }),
      );
      const buildingMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_city_greybox_building',
          color: 0x8d8b84,
          roughness: 0.78,
          metalness: 0.08,
        }),
      );
      windowMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_city_greybox_windows',
          color: 0x2c3644,
          emissive: 0xffd599,
          emissiveIntensity: 0.0,
          roughness: 0.25,
          metalness: 0.35,
        }),
      );

      const midPt = sampleTrack(track, track.lengthM * 0.5).position;
      const groundGeo = registry.trackGeometry(new THREE.PlaneGeometry(1600, 2200));
      groundGeo.rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.name = 'greybox_city_ground';
      ground.position.set(midPt.x, 31.2, midPt.z);
      ground.receiveShadow = true;
      root.add(ground);

      const rng = mulberry32(seed);
      const buildingCount = 64;
      const boxGeo = registry.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
      const buildings = new THREE.InstancedMesh(boxGeo, buildingMat, buildingCount);
      buildings.name = 'greybox_city_buildings_instanced';
      buildings.castShadow = false;
      buildings.receiveShadow = true;

      const windows = new THREE.InstancedMesh(boxGeo, windowMat, buildingCount);
      windows.name = 'greybox_city_windows_instanced';

      const dummy = new THREE.Object3D();
      const windowDummy = new THREE.Object3D();
      for (let i = 0; i < buildingCount; i += 1) {
        const s = (i / Math.max(1, buildingCount - 1)) * track.lengthM;
        const p = sampleTrack(track, s).position;
        const side = i % 2 === 0 ? -1 : 1;
        const lateralDist = 30 + rng() * 140;
        const width = 14 + rng() * 24;
        const depth = 14 + rng() * 26;
        const isWestSkyline = side === 1 && s > track.lengthM * 0.45;
        const height = isWestSkyline ? 95 + rng() * 115 : 18 + rng() * 34;

        const bx = p.x + side * lateralDist;
        const bz = p.z + (rng() - 0.5) * 30;
        dummy.position.set(bx, 31.2 + height * 0.5, bz);
        dummy.scale.set(width, height, depth);
        dummy.updateMatrix();
        buildings.setMatrixAt(i, dummy.matrix);

        windowDummy.position.set(bx, 31.2 + height * 0.55, bz);
        windowDummy.scale.set(width * 1.005, height * 0.62, depth * 1.005);
        windowDummy.updateMatrix();
        windows.setMatrixAt(i, windowDummy.matrix);

        if (i % 4 === 0) {
          lamps.push({
            position: { x: p.x + side * 22, y: 31.5, z: bz },
            radiusM: 20,
            colorHex: side === -1 ? 0xffaa55 : 0xdce8ff,
            intensity: 0.85,
          });
        }
      }
      buildings.instanceMatrix.needsUpdate = true;
      windows.instanceMatrix.needsUpdate = true;
      root.add(buildings);
      root.add(windows);
      tileCount = Math.max(1, Math.ceil(track.lengthM / 256) * 3);
    },
    updateLighting(params, _lamplightMap) {
      if (windowMat) {
        windowMat.emissiveIntensity = params.windowEmissive * 0.85;
      }
    },
    getStreetLamps() {
      return lamps;
    },
    getStats() {
      const { drawCalls, triangles } = countObjectStats(root);
      return {
        sourceKind: 'greybox_placeholder',
        seed: currentSeed,
        tileCount,
        drawCalls,
        triangles,
        cpuBackingBytes: 32 * 1024,
      };
    },
    dispose() {
      root.clear();
      root.removeFromParent();
      lamps = [];
      windowMat = null;
      tileCount = 0;
    },
  };
}

export function buildCorridorSamplePoints(
  track: PhysicalTrack,
  stepM = 128,
): LocalMetricPosition[] {
  const points: LocalMetricPosition[] = [];
  for (let s = 0; s <= track.lengthM; s += stepM) {
    points.push(sampleTrack(track, Math.min(track.lengthM, s)).position);
  }
  return points;
}
