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

export interface MountedCorridorHeroes {
  readonly root: THREE.Group;
  readonly instancedMeshCount: number;
  readonly totalInstances: number;
  readonly mountedAssetKeys: readonly CorridorHeroKey[];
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

  const deduplicateAndTrack = (root: THREE.Object3D) => {
    root.traverse((obj) => {
      const mesh = obj as Partial<THREE.Mesh>;
      if (!mesh.material) {
        return;
      }
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((mat) => {
          const existing = mat.name ? sharedMaterials.get(mat.name) : undefined;
          if (existing) {
            mat.dispose();
            return existing;
          }
          if (mat.name) {
            sharedMaterials.set(mat.name, mat);
          }
          return mat;
        });
      } else {
        const mat = mesh.material;
        const existing = mat.name ? sharedMaterials.get(mat.name) : undefined;
        if (existing) {
          mat.dispose();
          mesh.material = existing;
        } else if (mat.name) {
          sharedMaterials.set(mat.name, mat);
        }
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
          deduplicateAndTrack(loaded);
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

/**
 * Mounts loaded `corridorHeroAssets` GLBs as batched `InstancedMesh` pools per sub-mesh,
 * strictly applying W2-S1 rigid placement matrices (det = +1) and respecting manifest contracts.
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
  const mountedAssetKeys: CorridorHeroKey[] = [];
  let totalInstances = 0;

  const subMatrix = new THREE.Matrix4();
  const finalMatrix = new THREE.Matrix4();

  for (const [assetKey, list] of grouped) {
    const template = templateMap.templates.get(assetKey);
    if (!template || list.length === 0) {
      continue;
    }
    template.updateMatrixWorld(true);
    mountedAssetKeys.push(assetKey);
    totalInstances += list.length;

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

      for (let i = 0; i < list.length; i += 1) {
        const rec = list[i];
        if (!rec) {
          continue;
        }
        finalMatrix.multiplyMatrices(rec.matrix, subMatrix);
        inst.setMatrixAt(i, finalMatrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      root.add(inst);
      ownedInstanced.push(inst);
      registry.trackGeometry(mesh.geometry);
    });
  }

  return {
    root,
    instancedMeshCount: ownedInstanced.length,
    totalInstances,
    mountedAssetKeys,
    dispose() {
      for (const inst of ownedInstanced) {
        inst.dispose();
      }
      root.clear();
      root.removeFromParent();
    },
  };
}
