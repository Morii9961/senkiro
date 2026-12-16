import {
  corridorHeroAssets,
  e235Assets,
  type RailHeroPlacement,
  type StationHeroPlacement,
} from '@senkiro/rail-3d-assets';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { SceneEngineEvent } from '../types.ts';

export type CorridorHeroKey = keyof typeof corridorHeroAssets;
export type E235AssetKey = keyof typeof e235Assets;

export interface DynamicManifestEntry {
  readonly domain: 'e235' | 'corridor_hero';
  readonly key: string;
  readonly id: string;
  readonly glbPath: string;
  readonly url: string;
  readonly bytes: number;
  readonly triangles: number;
  readonly requiredNodes: readonly string[];
  readonly materialSlots: readonly string[];
  readonly lodDistancesM: readonly [number, number];
}

export interface CorridorHeroPlacementRecord {
  readonly assetKey: CorridorHeroKey;
  readonly assetId: string;
  readonly glbPath: string;
  readonly matrix: THREE.Matrix4;
}

export interface CorridorHeroTemplateMap {
  readonly sourceKind: 'glb_draco' | 'partial_glb_fallback';
  readonly templates: ReadonlyMap<CorridorHeroKey, THREE.Object3D>;
  readonly loadedKeys: readonly CorridorHeroKey[];
  readonly failedKeys: readonly CorridorHeroKey[];
}

export interface CorridorHeroLoaderOptions {
  readonly baseUrl: string;
  readonly dracoDecoderPath?: string;
  readonly keys?: readonly CorridorHeroKey[];
  readonly onEvent?: (event: SceneEngineEvent) => void;
  /** Optional custom async loader for deterministic tests without browser network. */
  readonly loadGlbAsync?: (url: string, key: CorridorHeroKey) => Promise<THREE.Object3D>;
}

export interface CorridorHeroVisibilityStats {
  readonly visibleInstances: number;
  readonly totalInstances: number;
  readonly visibleDrawCalls: number;
  readonly totalDrawCalls: number;
  readonly estimatedVisibleTriangles: number;
  readonly updatedBuckets: number;
}

export interface MountedCorridorHeroes {
  readonly root: THREE.Group;
  readonly instancedMeshCount: number;
  readonly totalInstances: number;
  readonly mountedAssetKeys: readonly CorridorHeroKey[];
  readonly visibleInstances: number;
  updateVisibility(camera: THREE.Camera, force?: boolean): CorridorHeroVisibilityStats;
  dispose(): void;
}

function joinAssetUrl(baseUrl: string, glbPath: string): string {
  const trimmedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const trimmedPath = glbPath.startsWith('/') ? glbPath.slice(1) : glbPath;
  return `${trimmedBase}/${trimmedPath}`;
}

/**
 * Dynamically resolves all W1-S3 (`e235Assets`) and W1-S4 (`corridorHeroAssets`) manifest entries
 * without hardcoding geometry sizes, paths, or counts — automatically compatible with W1-S4 R1 upgrades.
 */
export function resolveDynamicAssetCatalog(baseUrl = ''): {
  readonly e235: readonly DynamicManifestEntry[];
  readonly corridorHero: readonly DynamicManifestEntry[];
  readonly totalDeclaredBytes: number;
  readonly totalDeclaredTriangles: number;
} {
  const e235: DynamicManifestEntry[] = (Object.keys(e235Assets) as E235AssetKey[]).map((key) => {
    const asset = e235Assets[key];
    return {
      domain: 'e235',
      key,
      id: asset.id,
      glbPath: asset.glbPath,
      url: baseUrl ? joinAssetUrl(baseUrl, asset.glbPath) : asset.glbPath,
      bytes: asset.bytes,
      triangles: asset.triangles,
      requiredNodes: asset.requiredNodes,
      materialSlots: asset.materialSlots,
      lodDistancesM: asset.lodDistancesM,
    };
  });

  const corridorHero: DynamicManifestEntry[] = (
    Object.keys(corridorHeroAssets) as CorridorHeroKey[]
  ).map((key) => {
    const asset = corridorHeroAssets[key];
    return {
      domain: 'corridor_hero',
      key,
      id: asset.id,
      glbPath: asset.glbPath,
      url: baseUrl ? joinAssetUrl(baseUrl, asset.glbPath) : asset.glbPath,
      bytes: asset.bytes,
      triangles: asset.triangles,
      requiredNodes: asset.requiredNodes,
      materialSlots: asset.materialSlots,
      lodDistancesM: asset.lodDistancesM,
    };
  });

  let totalDeclaredBytes = 0;
  let totalDeclaredTriangles = 0;
  for (const entry of [...e235, ...corridorHero]) {
    totalDeclaredBytes += entry.bytes;
    totalDeclaredTriangles += entry.triangles;
  }

  return { e235, corridorHero, totalDeclaredBytes, totalDeclaredTriangles };
}

const MATERIAL_TEXTURE_CHANNELS = [
  'map',
  'emissiveMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'alphaMap',
  'aoMap',
] as const;

function hasMaterialTexture(material: THREE.Material): boolean {
  const record = material as unknown as Record<string, unknown>;
  for (const channel of MATERIAL_TEXTURE_CHANNELS) {
    if (record[channel] !== null && record[channel] !== undefined) {
      return true;
    }
  }
  return false;
}

/**
 * Lazy-loads requested W1-S4 corridor-hero Draco GLB templates dynamically from `corridorHeroAssets`.
 * Any individual 404 or Draco failure emits `asset_load_degraded` and gracefully retains the
 * W2-S1 procedural hero proxy without failing the scene.
 */
export async function loadCorridorHeroTemplates(
  registry: GpuResourceRegistry,
  options: CorridorHeroLoaderOptions,
): Promise<CorridorHeroTemplateMap> {
  const requestedKeys: readonly CorridorHeroKey[] =
    options.keys ?? (Object.keys(corridorHeroAssets) as CorridorHeroKey[]);

  const templates = new Map<CorridorHeroKey, THREE.Object3D>();
  const loadedKeys: CorridorHeroKey[] = [];
  const failedKeys: CorridorHeroKey[] = [];
  const sharedMaterials = new Map<string, THREE.Material>();

  const deduplicateMaterial = (key: CorridorHeroKey, mat: THREE.Material): THREE.Material => {
    if (!mat.name) {
      return mat;
    }
    // Isolate materials carrying any baked texture channel per asset key so identically named
    // textured materials across GLBs (e.g. `column` vs `columnJy16`) never cross-contaminate.
    const dedupeKey = hasMaterialTexture(mat) ? `${key}:${mat.name}` : mat.name;
    const existing = sharedMaterials.get(dedupeKey);
    if (existing) {
      if (existing !== mat) {
        mat.dispose();
      }
      return existing;
    }
    sharedMaterials.set(dedupeKey, mat);
    return mat;
  };

  const deduplicateAndTrack = (root: THREE.Object3D, key: CorridorHeroKey) => {
    root.traverse((obj) => {
      const mesh = obj as Partial<THREE.Mesh>;
      if (!mesh.material) {
        return;
      }
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((mat) => deduplicateMaterial(key, mat));
      } else {
        mesh.material = deduplicateMaterial(key, mesh.material);
      }
    });
    registry.trackObject3D(root);
  };

  let gltfLoader: import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader | null = null;
  let dracoLoader: import('three/examples/jsm/loaders/DRACOLoader.js').DRACOLoader | null = null;

  try {
    if (!options.loadGlbAsync) {
      const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
      ]);
      dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath(options.dracoDecoderPath ?? '/draco/gltf/');
      gltfLoader = new GLTFLoader();
      gltfLoader.setDRACOLoader(dracoLoader);
    }

    await Promise.all(
      requestedKeys.map(async (key) => {
        const entry = corridorHeroAssets[key];
        const url = joinAssetUrl(options.baseUrl, entry.glbPath);
        try {
          let loaded: THREE.Object3D;
          if (options.loadGlbAsync) {
            loaded = await options.loadGlbAsync(url, key);
          } else if (gltfLoader) {
            const gltf = await gltfLoader.loadAsync(url);
            loaded = gltf.scene;
          } else {
            throw new Error('GLTF loader unavailable');
          }
          deduplicateAndTrack(loaded, key);
          templates.set(key, loaded);
          loadedKeys.push(key);
        } catch (err) {
          failedKeys.push(key);
          const message = err instanceof Error ? err.message : String(err);
          const statusMatch = /\b(404|500|502|503|403)\b/.exec(message);
          options.onEvent?.({
            type: 'asset_load_degraded',
            assetId: entry.id,
            reason: message,
            ...(statusMatch ? { statusCode: Number(statusMatch[1]) } : {}),
            fallbackApplied: 'procedural_hero_proxy_retained',
          });
        }
      }),
    );
  } finally {
    dracoLoader?.dispose();
  }

  return {
    sourceKind: failedKeys.length === 0 ? 'glb_draco' : 'partial_glb_fallback',
    templates,
    loadedKeys,
    failedKeys,
  };
}

export function normalizeHeroPlacements(
  railPlacements: readonly RailHeroPlacement[],
  stationPlacements: readonly StationHeroPlacement[],
): CorridorHeroPlacementRecord[] {
  const out: CorridorHeroPlacementRecord[] = [];
  for (const p of railPlacements) {
    if (p.assetKey in corridorHeroAssets) {
      out.push({
        assetKey: p.assetKey as CorridorHeroKey,
        assetId: p.assetId,
        glbPath: p.glbPath,
        matrix: p.matrix,
      });
    }
  }
  for (const p of stationPlacements) {
    if (p.assetKey in corridorHeroAssets) {
      out.push({
        assetKey: p.assetKey as CorridorHeroKey,
        assetId: p.assetId,
        glbPath: p.glbPath,
        matrix: p.matrix,
      });
    }
  }
  return out;
}

interface HeroInstancedPart {
  readonly mesh: THREE.InstancedMesh;
  readonly sourceMatrices: Float32Array;
  readonly baseTriangles: number;
}

interface HeroAssetBucket {
  readonly assetKey: CorridorHeroKey;
  readonly instanceCount: number;
  readonly maxSurfaceDistM: number;
  readonly boundingRadiusM: number;
  readonly worldCenters: Float64Array;
  readonly parts: readonly HeroInstancedPart[];
  readonly prevIndices: Int32Array;
  readonly nextIndices: Int32Array;
  prevCount: number;
}

function countGeometryTriangles(geometry: THREE.BufferGeometry): number {
  const idx = geometry.index;
  if (idx) {
    return Math.floor(idx.count / 3);
  }
  const pos = geometry.attributes.position;
  return pos ? Math.floor(pos.count / 3) : 0;
}

/**
 * Mounts loaded `corridorHeroAssets` GLBs as batched `InstancedMesh` pools per sub-mesh,
 * strictly applying W2-S1 rigid placement matrices (det = +1) and respecting manifest contracts.
 * Supports zero-allocation per-frame visibility culling against `corridorHeroAssets.*.lodDistancesM`
 * and the active camera frustum so distant stations/portals/bridges are never submitted.
 */
export function mountCorridorHeroInstances(
  templateMap: CorridorHeroTemplateMap,
  placements: readonly CorridorHeroPlacementRecord[],
  registry: GpuResourceRegistry,
): MountedCorridorHeroes {
  const root = new THREE.Group();
  root.name = 'senkiro_corridor_hero_glb_instances';

  const grouped = new Map<CorridorHeroKey, CorridorHeroPlacementRecord[]>();
  for (const p of placements) {
    if (!templateMap.templates.has(p.assetKey)) {
      continue;
    }
    const list = grouped.get(p.assetKey) ?? [];
    list.push(p);
    grouped.set(p.assetKey, list);
  }

  const ownedInstanced: THREE.InstancedMesh[] = [];
  const buckets: HeroAssetBucket[] = [];
  const mountedAssetKeys: CorridorHeroKey[] = [];
  let totalInstances = 0;

  const subMatrix = new THREE.Matrix4();
  const finalMatrix = new THREE.Matrix4();
  const localCenter = new THREE.Vector3();
  const worldCenter = new THREE.Vector3();

  for (const [assetKey, list] of grouped) {
    const template = templateMap.templates.get(assetKey);
    if (!template || list.length === 0) {
      continue;
    }
    template.updateMatrixWorld(true);
    mountedAssetKeys.push(assetKey);
    totalInstances += list.length;

    const meta = corridorHeroAssets[assetKey];
    const [minX, minY, minZ] = meta.boundingBoxM.min;
    const [maxX, maxY, maxZ] = meta.boundingBoxM.max;
    localCenter.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    const boundingRadiusM = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.5;
    const maxSurfaceDistM = meta.lodDistancesM[1];

    const worldCenters = new Float64Array(list.length * 3);
    for (let i = 0; i < list.length; i += 1) {
      const rec = list[i];
      if (!rec) {
        continue;
      }
      worldCenter.copy(localCenter).applyMatrix4(rec.matrix);
      const base = i * 3;
      worldCenters[base] = worldCenter.x;
      worldCenters[base + 1] = worldCenter.y;
      worldCenters[base + 2] = worldCenter.z;
    }

    const parts: HeroInstancedPart[] = [];
    let partIdx = 0;
    template.traverse((obj) => {
      const mesh = obj as Partial<THREE.Mesh>;
      if (!mesh.isMesh || !mesh.geometry || !mesh.material) {
        return;
      }
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length);
      inst.name = `hero_glb_${assetKey}_${partIdx}`;
      partIdx += 1;
      subMatrix.copy(mesh.matrixWorld ?? new THREE.Matrix4());

      const sourceMatrices = new Float32Array(list.length * 16);
      for (let i = 0; i < list.length; i += 1) {
        const rec = list[i];
        if (!rec) {
          continue;
        }
        finalMatrix.multiplyMatrices(rec.matrix, subMatrix);
        finalMatrix.toArray(sourceMatrices, i * 16);
        inst.setMatrixAt(i, finalMatrix);
      }
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      // Per-instance frustum & LOD culling is managed by updateVisibility(), so disable
      // whole-pool bounding-sphere culling (which can go stale when instance subsets compact).
      inst.frustumCulled = false;
      inst.matrixAutoUpdate = false;
      inst.updateMatrix();
      inst.matrixWorld.copy(inst.matrix);
      root.add(inst);
      ownedInstanced.push(inst);
      registry.trackGeometry(mesh.geometry);
      parts.push({
        mesh: inst,
        sourceMatrices,
        baseTriangles: countGeometryTriangles(mesh.geometry),
      });
    });

    const prevIndices = new Int32Array(list.length);
    for (let i = 0; i < list.length; i += 1) {
      prevIndices[i] = i;
    }
    buckets.push({
      assetKey,
      instanceCount: list.length,
      maxSurfaceDistM,
      boundingRadiusM,
      worldCenters,
      parts,
      prevIndices,
      nextIndices: new Int32Array(list.length),
      prevCount: list.length,
    });
  }

  const projScreenMatrix = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const camWorldPos = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  let lastCamX = Number.NaN;
  let lastCamY = Number.NaN;
  let lastCamZ = Number.NaN;
  let lastFwdX = Number.NaN;
  let lastFwdY = Number.NaN;
  let lastFwdZ = Number.NaN;
  let currentVisibleInstances = totalInstances;
  let lastStats: CorridorHeroVisibilityStats = {
    visibleInstances: totalInstances,
    totalInstances,
    visibleDrawCalls: ownedInstanced.length,
    totalDrawCalls: ownedInstanced.length,
    estimatedVisibleTriangles: buckets.reduce(
      (sum, bucket) =>
        sum +
        bucket.parts.reduce((partSum, part) => partSum + part.baseTriangles, 0) *
          bucket.instanceCount,
      0,
    ),
    updatedBuckets: 0,
  };

  function updateVisibility(camera: THREE.Camera, force = false): CorridorHeroVisibilityStats {
    camera.updateMatrixWorld();
    camWorldPos.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(camForward);

    if (!force && Number.isFinite(lastCamX)) {
      const movedSq =
        (camWorldPos.x - lastCamX) ** 2 +
        (camWorldPos.y - lastCamY) ** 2 +
        (camWorldPos.z - lastCamZ) ** 2;
      const forwardDot =
        camForward.x * lastFwdX + camForward.y * lastFwdY + camForward.z * lastFwdZ;
      // Re-evaluate every >= 1.5 m movement or > ~2.5 deg camera turn (covered by +2.0 m safety pad).
      if (movedSq < 2.25 && forwardDot > 0.999) {
        return lastStats;
      }
    }

    lastCamX = camWorldPos.x;
    lastCamY = camWorldPos.y;
    lastCamZ = camWorldPos.z;
    lastFwdX = camForward.x;
    lastFwdY = camForward.y;
    lastFwdZ = camForward.z;

    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);
    const planes = frustum.planes;
    const p0 = planes[0] as THREE.Plane;
    const p1 = planes[1] as THREE.Plane;
    const p2 = planes[2] as THREE.Plane;
    const p3 = planes[3] as THREE.Plane;
    const p4 = planes[4] as THREE.Plane;
    const p5 = planes[5] as THREE.Plane;

    const camX = camWorldPos.x;
    const camY = camWorldPos.y;
    const camZ = camWorldPos.z;

    let visibleInstances = 0;
    let visibleDrawCalls = 0;
    let estimatedVisibleTriangles = 0;
    let updatedBuckets = 0;

    for (let b = 0; b < buckets.length; b += 1) {
      const bucket = buckets[b] as HeroAssetBucket;
      const maxDist = bucket.maxSurfaceDistM + bucket.boundingRadiusM + (force ? 0 : 2.0);
      const maxDistSq = maxDist * maxDist;
      // Slight frustum margin prevents popping on tall canopy eaves or wide catenary arches.
      const frustumNegRadius = -(bucket.boundingRadiusM * 1.15 + (force ? 1.0 : 2.5));
      const centers = bucket.worldCenters;
      const nextIndices = bucket.nextIndices;
      let nextCount = 0;

      for (let i = 0; i < bucket.instanceCount; i += 1) {
        const base = i * 3;
        const cx = centers[base] as number;
        const cy = centers[base + 1] as number;
        const cz = centers[base + 2] as number;
        const dx = cx - camX;
        const dy = cy - camY;
        const dz = cz - camZ;
        if (dx * dx + dy * dy + dz * dz > maxDistSq) {
          continue;
        }
        if (
          p0.normal.x * cx + p0.normal.y * cy + p0.normal.z * cz + p0.constant < frustumNegRadius ||
          p1.normal.x * cx + p1.normal.y * cy + p1.normal.z * cz + p1.constant < frustumNegRadius ||
          p2.normal.x * cx + p2.normal.y * cy + p2.normal.z * cz + p2.constant < frustumNegRadius ||
          p3.normal.x * cx + p3.normal.y * cy + p3.normal.z * cz + p3.constant < frustumNegRadius ||
          p4.normal.x * cx + p4.normal.y * cy + p4.normal.z * cz + p4.constant < frustumNegRadius ||
          p5.normal.x * cx + p5.normal.y * cy + p5.normal.z * cz + p5.constant < frustumNegRadius
        ) {
          continue;
        }
        nextIndices[nextCount] = i;
        nextCount += 1;
      }

      let changed = force || nextCount !== bucket.prevCount;
      if (!changed) {
        const prev = bucket.prevIndices;
        for (let k = 0; k < nextCount; k += 1) {
          if (nextIndices[k] !== prev[k]) {
            changed = true;
            break;
          }
        }
      }

      if (changed) {
        updatedBuckets += 1;
        bucket.prevCount = nextCount;
        for (let k = 0; k < nextCount; k += 1) {
          bucket.prevIndices[k] = nextIndices[k] as number;
        }

        for (let p = 0; p < bucket.parts.length; p += 1) {
          const part = bucket.parts[p] as HeroInstancedPart;
          const inst = part.mesh;
          if (nextCount === 0) {
            inst.count = 0;
            inst.visible = false;
            continue;
          }
          const dst = inst.instanceMatrix.array as Float32Array;
          const src = part.sourceMatrices;
          for (let k = 0; k < nextCount; k += 1) {
            const srcIdx = (nextIndices[k] as number) * 16;
            const dstIdx = k * 16;
            for (let m = 0; m < 16; m += 1) {
              dst[dstIdx + m] = src[srcIdx + m] as number;
            }
          }
          inst.count = nextCount;
          inst.visible = true;
          inst.instanceMatrix.clearUpdateRanges();
          inst.instanceMatrix.addUpdateRange(0, nextCount * 16);
          inst.instanceMatrix.needsUpdate = true;
        }
      }

      visibleInstances += nextCount;
      if (nextCount > 0) {
        visibleDrawCalls += bucket.parts.length;
        for (let p = 0; p < bucket.parts.length; p += 1) {
          estimatedVisibleTriangles +=
            (bucket.parts[p] as HeroInstancedPart).baseTriangles * nextCount;
        }
      }
    }

    currentVisibleInstances = visibleInstances;
    lastStats = {
      visibleInstances,
      totalInstances,
      visibleDrawCalls,
      totalDrawCalls: ownedInstanced.length,
      estimatedVisibleTriangles,
      updatedBuckets,
    };
    return lastStats;
  }

  return {
    root,
    instancedMeshCount: ownedInstanced.length,
    totalInstances,
    mountedAssetKeys,
    get visibleInstances() {
      return currentVisibleInstances;
    },
    updateVisibility,
    dispose() {
      for (const inst of ownedInstanced) {
        inst.dispose();
      }
      buckets.length = 0;
      root.clear();
      root.removeFromParent();
    },
  };
}
