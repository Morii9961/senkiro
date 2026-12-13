import type { LocalMetricPosition } from '@senkiro/contracts';
import type { CompiledCorridorChunk, SurfaceClass } from '@senkiro/data-tokyo-3d';
import * as THREE from 'three';
import {
  type CityFacadeMaterialHandle,
  type CityLightingUniformState,
  type CityRoofMaterialHandle,
  type CitySurfaceMaterialHandle,
  createCityCutoutMaterial,
  createCityFacadeMaterial,
  createCityLightingStateForPreset,
  createCityRoofMaterial,
  createCitySurfaceMaterial,
} from '../shaders/index.ts';
import {
  type CityChunkBudgetMetrics,
  type CorridorWorkingSetBudgetSummary,
  computeGeometryByteLength,
  computeInstancedMeshByteLength,
  selectCityChunkLodAndTexturePolicy,
  summarizeCorridorWorkingSetBudget,
} from './budget.ts';
import { type BuiltChunkBuildings, buildChunkBuildings } from './building-builder.ts';
import {
  createSharedCityTextureLibrary,
  type SharedCityTextureLibrary,
} from './procedural-textures.ts';
import { type BuiltChunkProps, buildChunkProps } from './props-builder.ts';
import { type BuiltChunkSurfaces, buildChunkSurfaces } from './surface-builder.ts';
import {
  type BuildingDistrictArchetype,
  CITY_MATERIAL_SLOTS,
  type CityLodLevel,
  type CityQualityTier,
  type StreetLampLightRecord,
} from './types.ts';

/**
 * Unified 256 m Procedural Tokyo City Chunk Assembler (`W2-S2` M3).
 *
 * Consumes `@senkiro/data-tokyo-3d` compiled chunks and produces ready-to-mount Three.js
 * `Group` instances positioned in tile-local coordinates (`chunk.centerLocal`) with:
 * - Shared linear-PBR `mat_city_*` material library & procedural texture sets.
 * - Single-call four-time-of-day solar lighting & height-encoded lamp map updates.
 * - Exact CPU/GPU `byteLength`, triangle, and draw-call telemetry for `W2-S3` / `W3-S2`.
 */

const ALL_SURFACES: readonly SurfaceClass[] = [
  'terrain',
  'road',
  'sidewalk',
  'curb',
  'rail_bed',
  'water',
  'plaza',
];

const ALL_ARCHETYPES: readonly BuildingDistrictArchetype[] = [
  'okubo_mixed',
  'kabukicho_commercial',
  'nishi_shinjuku_skyscraper',
  'station_complex',
  'urban_bridge',
];

export interface SharedCityMaterialLibrary {
  readonly qualityTier: CityQualityTier;
  readonly textureLibrary: SharedCityTextureLibrary;
  readonly surfaceMaterials: Readonly<Record<SurfaceClass, CitySurfaceMaterialHandle>>;
  readonly cutoutMaterial: CitySurfaceMaterialHandle;
  readonly facadeMaterials: Readonly<Record<BuildingDistrictArchetype, CityFacadeMaterialHandle>>;
  readonly roofMaterial: CityRoofMaterialHandle;
  readonly roofEquipmentMaterial: THREE.MeshStandardMaterial;
  readonly buildingSkirtMaterial: THREE.MeshStandardMaterial;
  readonly balconyDetailMaterial: THREE.MeshStandardMaterial;
  readonly treeTrunkMaterial: THREE.MeshStandardMaterial;
  readonly treeCanopyMaterial: THREE.MeshStandardMaterial;
  readonly streetLampPoleMaterial: THREE.MeshStandardMaterial;
  readonly streetLampHeadMaterial: THREE.MeshStandardMaterial;
  readonly railFenceMaterial: THREE.MeshStandardMaterial;
  updateLighting(state: CityLightingUniformState): void;
  setAerialRoofTexture(texture: THREE.Texture | null, blendStrength?: number): void;
  handleAerialRoofTextureError(): void;
  dispose(): void;
}

export interface CreateCityMaterialLibraryOptions {
  readonly qualityTier?: CityQualityTier;
  readonly maxAnisotropy?: number;
  readonly initialLighting?: CityLightingUniformState;
  readonly aerialRoofMap?: THREE.Texture | null;
}

/**
 * Creates all shared `mat_city_*` linear-PBR materials and procedural texture triplets once
 * for a scene/quality tier. Share across all 256 m chunks to minimize shader compiles & VRAM.
 */
export function createSharedCityMaterialLibrary(
  options: CreateCityMaterialLibraryOptions = {},
): SharedCityMaterialLibrary {
  const qualityTier = options.qualityTier ?? 'default';
  const initialLighting =
    options.initialLighting ?? createCityLightingStateForPreset('noon', qualityTier);
  const textureLibrary = createSharedCityTextureLibrary(qualityTier, options.maxAnisotropy ?? 8);

  const surfaceMaterials = {} as Record<SurfaceClass, CitySurfaceMaterialHandle>;
  for (const s of ALL_SURFACES) {
    surfaceMaterials[s] = createCitySurfaceMaterial(s, textureLibrary, {
      qualityTier,
      initialLighting,
    });
  }
  const cutoutMaterial = createCityCutoutMaterial(textureLibrary, {
    qualityTier,
    initialLighting,
  });

  const facadeMaterials = {} as Record<BuildingDistrictArchetype, CityFacadeMaterialHandle>;
  for (const arch of ALL_ARCHETYPES) {
    facadeMaterials[arch] = createCityFacadeMaterial(arch, {
      qualityTier,
      initialLighting,
    });
  }

  const roofMaterial = createCityRoofMaterial(textureLibrary, {
    qualityTier,
    aerialRoofMap: options.aerialRoofMap ?? null,
  });

  const roofEquipmentMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.roofEquipment,
    color: 0x7e8389,
    roughness: 0.72,
    metalness: 0.24,
  });
  const buildingSkirtMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.buildingSkirt,
    color: 0x4b4e52,
    roughness: 0.9,
    metalness: 0.04,
  });
  const balconyDetailMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.balconyDetail,
    color: 0x86888b,
    roughness: 0.78,
    metalness: 0.14,
  });
  const treeTrunkMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.treeTrunk,
    color: 0x4a3f35,
    roughness: 0.92,
    metalness: 0.0,
  });
  const treeCanopyMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.treeCanopy,
    color: 0x364d32,
    roughness: 0.84,
    metalness: 0.0,
  });
  const streetLampPoleMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.streetLampPole,
    color: 0x4b525a,
    roughness: 0.42,
    metalness: 0.65,
  });
  const streetLampHeadMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.streetLampHead,
    color: 0xd8dce0,
    emissive: new THREE.Color(0xffcc88),
    emissiveIntensity: initialLighting.lampGroundGain * 1.8,
    roughness: 0.3,
    metalness: 0.2,
  });
  const railFenceMaterial = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.railFence,
    color: 0x5e646b,
    roughness: 0.65,
    metalness: 0.35,
  });

  return {
    qualityTier,
    textureLibrary,
    surfaceMaterials: Object.freeze(surfaceMaterials),
    cutoutMaterial,
    facadeMaterials: Object.freeze(facadeMaterials),
    roofMaterial,
    roofEquipmentMaterial,
    buildingSkirtMaterial,
    balconyDetailMaterial,
    treeTrunkMaterial,
    treeCanopyMaterial,
    streetLampPoleMaterial,
    streetLampHeadMaterial,
    railFenceMaterial,
    updateLighting(state: CityLightingUniformState) {
      for (const s of ALL_SURFACES) {
        surfaceMaterials[s].updateLighting(state);
      }
      cutoutMaterial.updateLighting(state);
      for (const arch of ALL_ARCHETYPES) {
        facadeMaterials[arch].updateLighting(state);
      }
      streetLampHeadMaterial.emissiveIntensity = Math.max(0, state.lampGroundGain * 1.85);
    },
    setAerialRoofTexture(texture: THREE.Texture | null, blendStrength?: number) {
      roofMaterial.setAerialMap(texture, blendStrength);
    },
    handleAerialRoofTextureError() {
      roofMaterial.handleAerialTextureError();
    },
    dispose() {
      for (const s of ALL_SURFACES) {
        surfaceMaterials[s].dispose();
      }
      cutoutMaterial.dispose();
      for (const arch of ALL_ARCHETYPES) {
        facadeMaterials[arch].dispose();
      }
      roofMaterial.dispose();
      roofEquipmentMaterial.dispose();
      buildingSkirtMaterial.dispose();
      balconyDetailMaterial.dispose();
      treeTrunkMaterial.dispose();
      treeCanopyMaterial.dispose();
      streetLampPoleMaterial.dispose();
      streetLampHeadMaterial.dispose();
      railFenceMaterial.dispose();
      textureLibrary.dispose();
    },
  };
}

export interface BuildProceduralCityChunkOptions {
  readonly lodLevel?: CityLodLevel;
  readonly qualityTier?: CityQualityTier;
  readonly materialLibrary?: SharedCityMaterialLibrary;
  /** Optional tile-local render origin offset from `@senkiro/rail-3d-core` `nextRenderOrigin`. */
  readonly renderOrigin?: LocalMetricPosition;
}

export interface ProceduralCityChunkAssembly {
  readonly chunkId: string;
  readonly group: THREE.Group;
  readonly surfaceGroup: THREE.Group;
  readonly buildingGroup: THREE.Group;
  readonly propsGroup: THREE.Group;
  readonly surfaces: BuiltChunkSurfaces;
  readonly buildings: BuiltChunkBuildings;
  readonly props: BuiltChunkProps;
  readonly streetLampLights: readonly StreetLampLightRecord[];
  readonly metrics: CityChunkBudgetMetrics;
  dispose(): void;
}

function resolvePropMaterial(
  kind: BuiltChunkProps['specs'][number]['kind'],
  lib: SharedCityMaterialLibrary,
): THREE.MeshStandardMaterial {
  switch (kind) {
    case 'tree_trunk':
      return lib.treeTrunkMaterial;
    case 'tree_canopy':
      return lib.treeCanopyMaterial;
    case 'street_lamp_pole':
      return lib.streetLampPoleMaterial;
    case 'street_lamp_head':
      return lib.streetLampHeadMaterial;
    case 'rail_fence':
      return lib.railFenceMaterial;
  }
}

/**
 * Builds a complete, tile-local 256 m procedural Tokyo city chunk `THREE.Group` with
 * exact `byteLength`, triangle, and draw-call budget metrics.
 */
export function buildProceduralCityChunk(
  chunk: CompiledCorridorChunk,
  options: BuildProceduralCityChunkOptions = {},
): ProceduralCityChunkAssembly {
  const lodLevel = options.lodLevel ?? 0;
  const ownsMaterialLib = !options.materialLibrary;
  const materialLib =
    options.materialLibrary ??
    createSharedCityMaterialLibrary({ qualityTier: options.qualityTier ?? 'default' });

  const surfaces = buildChunkSurfaces(chunk);
  const buildings = buildChunkBuildings(chunk, lodLevel);
  const props = buildChunkProps(chunk, lodLevel);

  const originX = options.renderOrigin?.x ?? 0;
  const originZ = options.renderOrigin?.z ?? 0;

  const group = new THREE.Group();
  group.name = `city_chunk_${chunk.chunkId}`;
  // Tile-local placement keeps GPU Float32 coordinates centered around [-128, +128] m
  group.position.set(chunk.centerLocal.x - originX, 0, chunk.centerLocal.z - originZ);

  const surfaceGroup = new THREE.Group();
  surfaceGroup.name = `city_surfaces_${chunk.chunkId}`;
  const buildingGroup = new THREE.Group();
  buildingGroup.name = `city_buildings_${chunk.chunkId}`;
  const propsGroup = new THREE.Group();
  propsGroup.name = `city_props_${chunk.chunkId}`;

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedInstancedMeshes: THREE.InstancedMesh[] = [];

  let geometryByteLength = 0;
  let instanceBufferByteLength = 0;
  let surfaceDrawCalls = 0;
  let cutoutDrawCalls = 0;
  let buildingDrawCalls = 0;
  let propDrawCalls = 0;

  // 1. Co-triangulated ground surface buckets (1 mesh per present SurfaceClass, zero overlap)
  for (const bucket of surfaces.buckets) {
    const mesh = new THREE.Mesh(
      bucket.geometry,
      materialLib.surfaceMaterials[bucket.surface].material,
    );
    mesh.name = `${bucket.materialSlot}_${chunk.chunkId}`;
    mesh.receiveShadow = true;
    surfaceGroup.add(mesh);
    ownedGeometries.push(bucket.geometry);
    geometryByteLength += computeGeometryByteLength(bucket.geometry);
    surfaceDrawCalls++;
  }

  // 2. Recessed underpass cutout shells (Daiichi-Okubo / Shinjuku O-Guard)
  if (surfaces.cutoutShell) {
    const cutoutMesh = new THREE.Mesh(
      surfaces.cutoutShell.geometry,
      materialLib.cutoutMaterial.material,
    );
    cutoutMesh.name = `${surfaces.cutoutShell.materialSlot}_${chunk.chunkId}`;
    cutoutMesh.receiveShadow = true;
    surfaceGroup.add(cutoutMesh);
    ownedGeometries.push(surfaces.cutoutShell.geometry);
    geometryByteLength += computeGeometryByteLength(surfaces.cutoutShell.geometry);
    cutoutDrawCalls++;
  }

  // 3. District-differentiated building facades + roofs + skirts + equipment + LOD0 details
  for (const batch of buildings.facadeBatches) {
    const mesh = new THREE.Mesh(
      batch.geometry,
      materialLib.facadeMaterials[batch.archetype].material,
    );
    mesh.name = `${batch.materialSlot}_${chunk.chunkId}`;
    mesh.castShadow = lodLevel === 0;
    mesh.receiveShadow = true;
    buildingGroup.add(mesh);
    ownedGeometries.push(batch.geometry);
    geometryByteLength += computeGeometryByteLength(batch.geometry);
    buildingDrawCalls++;
  }

  if (buildings.roofPart) {
    const roofMesh = new THREE.Mesh(buildings.roofPart.geometry, materialLib.roofMaterial.material);
    roofMesh.name = `${buildings.roofPart.materialSlot}_${chunk.chunkId}`;
    roofMesh.receiveShadow = true;
    buildingGroup.add(roofMesh);
    ownedGeometries.push(buildings.roofPart.geometry);
    geometryByteLength += computeGeometryByteLength(buildings.roofPart.geometry);
    buildingDrawCalls++;
  }

  if (buildings.skirtPart) {
    const skirtMesh = new THREE.Mesh(
      buildings.skirtPart.geometry,
      materialLib.buildingSkirtMaterial,
    );
    skirtMesh.name = `${buildings.skirtPart.materialSlot}_${chunk.chunkId}`;
    skirtMesh.receiveShadow = true;
    buildingGroup.add(skirtMesh);
    ownedGeometries.push(buildings.skirtPart.geometry);
    geometryByteLength += computeGeometryByteLength(buildings.skirtPart.geometry);
    buildingDrawCalls++;
  }

  if (buildings.roofEquipmentPart) {
    const equipMesh = new THREE.Mesh(
      buildings.roofEquipmentPart.geometry,
      materialLib.roofEquipmentMaterial,
    );
    equipMesh.name = `${buildings.roofEquipmentPart.materialSlot}_${chunk.chunkId}`;
    equipMesh.castShadow = lodLevel === 0;
    equipMesh.receiveShadow = true;
    buildingGroup.add(equipMesh);
    ownedGeometries.push(buildings.roofEquipmentPart.geometry);
    geometryByteLength += computeGeometryByteLength(buildings.roofEquipmentPart.geometry);
    buildingDrawCalls++;
  }

  if (buildings.detailPart) {
    const detailMesh = new THREE.Mesh(
      buildings.detailPart.geometry,
      materialLib.balconyDetailMaterial,
    );
    detailMesh.name = `${buildings.detailPart.materialSlot}_${chunk.chunkId}`;
    detailMesh.receiveShadow = true;
    buildingGroup.add(detailMesh);
    ownedGeometries.push(buildings.detailPart.geometry);
    geometryByteLength += computeGeometryByteLength(buildings.detailPart.geometry);
    buildingDrawCalls++;
  }

  // 4. Clearance-verified instanced trees, street lamps, and corridor fences
  for (const spec of props.specs) {
    const mat = resolvePropMaterial(spec.kind, materialLib);
    const instanced = new THREE.InstancedMesh(spec.geometry, mat, spec.matrices.length);
    instanced.name = `${spec.materialSlot}_${chunk.chunkId}`;
    for (let i = 0; i < spec.matrices.length; i++) {
      const m = spec.matrices[i];
      if (m) {
        instanced.setMatrixAt(i, m);
      }
    }
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    propsGroup.add(instanced);

    ownedGeometries.push(spec.geometry);
    ownedInstancedMeshes.push(instanced);
    const mem = computeInstancedMeshByteLength(instanced);
    geometryByteLength += mem.geometryBytes;
    instanceBufferByteLength += mem.instanceBufferBytes;
    propDrawCalls++;
  }

  group.add(surfaceGroup, buildingGroup, propsGroup);

  const metrics: CityChunkBudgetMetrics = {
    chunkId: chunk.chunkId,
    lodLevel,
    qualityTier: materialLib.qualityTier,
    triangles: {
      surface: surfaces.totalSurfaceTriangles,
      cutouts: surfaces.totalCutoutTriangles,
      facades: buildings.facadeTriangles,
      roofs: buildings.roofTriangles,
      skirts: buildings.skirtTriangles,
      roofEquipment: buildings.equipmentTriangles,
      lod0Details: buildings.detailTriangles,
      instancedPropsRendered: props.totalRenderedTriangles,
      total:
        surfaces.totalSurfaceTriangles +
        surfaces.totalCutoutTriangles +
        buildings.totalTriangles +
        props.totalRenderedTriangles,
    },
    drawCalls: {
      surface: surfaceDrawCalls,
      cutouts: cutoutDrawCalls,
      buildings: buildingDrawCalls,
      instancedProps: propDrawCalls,
      total: surfaceDrawCalls + cutoutDrawCalls + buildingDrawCalls + propDrawCalls,
    },
    geometryByteLength,
    instanceBufferByteLength,
    totalChunkByteLength: geometryByteLength + instanceBufferByteLength,
    buildingCount: buildings.classifications.length,
    propInstanceCount: props.totalInstanceCount,
  };

  return {
    chunkId: chunk.chunkId,
    group,
    surfaceGroup,
    buildingGroup,
    propsGroup,
    surfaces,
    buildings,
    props,
    streetLampLights: props.streetLampLights,
    metrics,
    dispose() {
      for (const inst of ownedInstancedMeshes) {
        inst.dispose();
      }
      for (const geo of ownedGeometries) {
        geo.dispose();
      }
      if (ownsMaterialLib) {
        materialLib.dispose();
      }
    },
  };
}

export interface CorridorCityWorkingSet {
  readonly rootGroup: THREE.Group;
  readonly materialLibrary: SharedCityMaterialLibrary;
  readonly chunks: readonly ProceduralCityChunkAssembly[];
  readonly streetLampLights: readonly StreetLampLightRecord[];
  readonly summary: CorridorWorkingSetBudgetSummary;
  updateLighting(state: CityLightingUniformState): void;
  dispose(): void;
}

/**
 * Assembles a multi-chunk working set (e.g., all 28 compiled Shin-Okubo -> Shinjuku chunks)
 * with automatic distance-based LOD selection and aggregated VRAM budget reporting.
 */
export function buildCorridorCityWorkingSet(
  chunks: readonly CompiledCorridorChunk[],
  cameraPositionLocal: LocalMetricPosition,
  options: {
    readonly qualityTier?: CityQualityTier;
    readonly forceLodLevel?: CityLodLevel;
    readonly renderOrigin?: LocalMetricPosition;
    readonly initialLighting?: CityLightingUniformState;
    readonly aerialRoofMap?: THREE.Texture | null;
  } = {},
): CorridorCityWorkingSet {
  const qualityTier = options.qualityTier ?? 'default';
  const materialLibrary = createSharedCityMaterialLibrary({
    qualityTier,
    ...(options.initialLighting ? { initialLighting: options.initialLighting } : {}),
    ...(options.aerialRoofMap !== undefined ? { aerialRoofMap: options.aerialRoofMap } : {}),
  });

  const rootGroup = new THREE.Group();
  rootGroup.name = 'senkiro_tokyo_city_working_set';

  const assembled: ProceduralCityChunkAssembly[] = [];
  const allLamps: StreetLampLightRecord[] = [];
  const metricsList: CityChunkBudgetMetrics[] = [];

  for (const chunk of chunks) {
    const dist = Math.hypot(
      chunk.centerLocal.x - cameraPositionLocal.x,
      chunk.centerLocal.z - cameraPositionLocal.z,
    );
    const approxScreenCov = Math.min(1, 256 / Math.max(64, dist));
    const policy = selectCityChunkLodAndTexturePolicy(dist, approxScreenCov, qualityTier);
    const lodLevel = options.forceLodLevel ?? policy.lodLevel;

    const built = buildProceduralCityChunk(chunk, {
      lodLevel,
      qualityTier,
      materialLibrary,
      ...(options.renderOrigin ? { renderOrigin: options.renderOrigin } : {}),
    });
    rootGroup.add(built.group);
    assembled.push(built);
    metricsList.push(built.metrics);
    for (const lamp of built.streetLampLights) {
      allLamps.push(lamp);
    }
  }

  const summary = summarizeCorridorWorkingSetBudget(metricsList, materialLibrary.textureLibrary);

  return {
    rootGroup,
    materialLibrary,
    chunks: assembled,
    streetLampLights: allLamps,
    summary,
    updateLighting(state: CityLightingUniformState) {
      materialLibrary.updateLighting(state);
    },
    dispose() {
      for (const c of assembled) {
        c.dispose();
      }
      materialLibrary.dispose();
    },
  };
}
