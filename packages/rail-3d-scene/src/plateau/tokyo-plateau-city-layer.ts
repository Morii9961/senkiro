import type { LocalMetricPosition, SpatialFrameSpec } from '@senkiro/contracts';
import {
  type EcefPosition,
  type GeoidSampler,
  TOKYO_CORRIDOR_FRAME,
  wgs84ToZone9,
  zone9ToLocal,
} from '@senkiro/rail-3d-core';
import { TilesRenderer } from '3d-tiles-renderer/three';
import { GLTFExtensionsPlugin } from '3d-tiles-renderer/three/plugins';
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

import { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { HeightEncodedLamplightMap } from '../lighting/lamplight-map.ts';
import type { LightingLookbookParams } from '../lighting/presets-and-exposure.ts';
import type { SolarEphemerisResult } from '../lighting/solar-ephemeris.ts';
import type { LightingPresetId, QualityTier } from '../types.ts';
import {
  applyPlateauCityShaderToMaterial,
  evaluatePlateauCityShaderStateForPreset,
  evaluatePlateauCityShaderStateFromSolar,
  type PlateauCityShaderState,
  type PlateauShaderMaterialBinding,
} from './city-shader.ts';
import {
  computeEcefToFloatingCorridorMatrix,
  computeTilePrecisionCorrectionOffset,
  evaluateFloatingOriginRebase,
  sampleTokyoCoreGeoidUndulationM,
  tagGsiDemOrthometricHeight,
  ZERO_RENDER_ORIGIN,
} from './coordinates.ts';
import {
  createPlateauCorsFetchAdapter,
  type FetchLike,
  type PlateauCorsFetchAdapter,
  PlateauCorsFetchPlugin,
  type PlateauCorsFetchStats,
} from './cors-fetch.ts';
import {
  extractStableBuildingSeed,
  inspectTilesetFormat,
  type RawTilesetJsonLike,
  type TilesetFormatDescriptor,
} from './format-adapter.ts';
import {
  classifyBoxAgainstHeroCutouts,
  createDefaultHeroCutoutVolumes,
  HeroCutoutManager,
  type HeroCutoutVolume,
  type LocalHeroCutoutBox,
} from './hero-cutout.ts';
import {
  getDefaultMacroTokyoLayers,
  getPlateauAttributionText,
  getPlateauLayersByWard,
  type HeroBoxId,
  type PlateauLayerEntry,
  type PlateauTilesetVersion,
  TOKYO_CORE_WARD_CODES,
  type TokyoWardCode,
} from './registry.ts';

export type TokyoPlateauScopePreset = 'shinjuku_window' | 'shibuya_window' | 'tokyo_core_7wards';

/**
 * Streaming view mode. `diorama` refines street-level detail around a hero box; `sandbox` is the
 * high-altitude 7-ward overview, where a street-level SSE target would request ~600 leaf tiles per
 * ward, overflow the LRU cache and have most loads refused (P3.5-3D-V2-W4 P0-2: near-empty city).
 */
export type PlateauStreamingViewMode = 'diorama' | 'sandbox';

/** Default half-width of the sandbox rail clearance around corridor centrelines (metres). */
export const SANDBOX_RAIL_CLEARANCE_M = 18;
/** A building whose footprint box, grown by this margin, is crossed by a corridor is cleared too. */
export const SANDBOX_RAIL_FOOTPRINT_MARGIN_M = 6;

/** Squared XZ distance from a point to a polyline (segments), in metres². */
function distanceSqToPolylineXZ(
  x: number,
  z: number,
  line: readonly { readonly x: number; readonly z: number }[],
): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.length; i += 1) {
    const a = line[i - 1];
    const b = line[i];
    if (!a || !b) {
      continue;
    }
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2)) : 0;
    const px = a.x + dx * t - x;
    const pz = a.z + dz * t - z;
    best = Math.min(best, px * px + pz * pz);
  }
  return best;
}

/**
 * Sandbox only: collapses (to zero-area triangles) every building of a LOD1 tile whose footprint
 * centroid lies within `clearanceM` of a corridor centreline, so station complexes built over the
 * tracks do not bury the rail ribbons and trains of the schematic sandbox. Buildings are grouped by
 * their per-vertex batch / feature id. Returns the number of buildings cleared.
 */
export function applySandboxRailClearance(
  scene: THREE.Object3D,
  polylines: readonly (readonly { readonly x: number; readonly z: number }[])[],
  clearanceM = SANDBOX_RAIL_CLEARANCE_M,
): number {
  if (polylines.length === 0 || clearanceM <= 0) {
    return 0;
  }
  scene.updateMatrixWorld(true);
  const tileBounds = new THREE.Box3().setFromObject(scene, true).expandByScalar(clearanceM);
  // A polyline is near when any of its segments' XZ boxes overlaps the tile (long straight chords
  // can cross a tile with both endpoints outside it).
  const nearLines = polylines.filter((line) =>
    line.some((a, k) => {
      const b = line[k + 1];
      if (!b) {
        return false;
      }
      return (
        Math.max(a.x, b.x) >= tileBounds.min.x &&
        Math.min(a.x, b.x) <= tileBounds.max.x &&
        Math.max(a.z, b.z) >= tileBounds.min.z &&
        Math.min(a.z, b.z) <= tileBounds.max.z
      );
    }),
  );
  if (nearLines.length === 0) {
    return 0;
  }
  const limit2 = clearanceM * clearanceM;
  // Corridor samples every ~6 m inside the tile, for the footprint-crossing test.
  const samples: { x: number; z: number }[] = [];
  for (const line of nearLines) {
    for (let i = 1; i < line.length; i += 1) {
      const a = line[i - 1];
      const b = line[i];
      if (!a || !b) {
        continue;
      }
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 6));
      for (let k = 0; k <= steps; k += 1) {
        const x = a.x + ((b.x - a.x) * k) / steps;
        const z = a.z + ((b.z - a.z) * k) / steps;
        if (
          x >= tileBounds.min.x &&
          x <= tileBounds.max.x &&
          z >= tileBounds.min.z &&
          z <= tileBounds.max.z
        ) {
          samples.push({ x, z });
        }
      }
    }
  }
  const margin = SANDBOX_RAIL_FOOTPRINT_MARGIN_M;
  let cleared = 0;
  const v = new THREE.Vector3();
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const geometry = mesh.isMesh ? mesh.geometry : null;
    const position = geometry?.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!geometry || !position) {
      return;
    }
    const idName = Object.keys(geometry.attributes).find((name) =>
      /batchid|feature_id/i.test(name),
    );
    const ids = idName ? (geometry.getAttribute(idName) as THREE.BufferAttribute) : null;
    if (!ids) {
      return;
    }
    const groups = new Map<
      number,
      {
        sx: number;
        sz: number;
        n: number;
        first: number;
        verts: number[];
        minX: number;
        maxX: number;
        minZ: number;
        maxZ: number;
      }
    >();
    for (let i = 0; i < position.count; i += 1) {
      const id = ids.getX(i);
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const g = groups.get(id);
      if (g) {
        g.sx += v.x;
        g.sz += v.z;
        g.n += 1;
        g.verts.push(i);
        g.minX = Math.min(g.minX, v.x);
        g.maxX = Math.max(g.maxX, v.x);
        g.minZ = Math.min(g.minZ, v.z);
        g.maxZ = Math.max(g.maxZ, v.z);
      } else {
        groups.set(id, {
          sx: v.x,
          sz: v.z,
          n: 1,
          first: i,
          verts: [i],
          minX: v.x,
          maxX: v.x,
          minZ: v.z,
          maxZ: v.z,
        });
      }
    }
    let changed = false;
    for (const g of groups.values()) {
      const cx = g.sx / g.n;
      const cz = g.sz / g.n;
      const crossed = samples.some(
        (p) =>
          p.x >= g.minX - margin &&
          p.x <= g.maxX + margin &&
          p.z >= g.minZ - margin &&
          p.z <= g.maxZ + margin,
      );
      if (crossed || nearLines.some((line) => distanceSqToPolylineXZ(cx, cz, line) <= limit2)) {
        const fx = position.getX(g.first);
        const fy = position.getY(g.first);
        const fz = position.getZ(g.first);
        for (const i of g.verts) {
          position.setXYZ(i, fx, fy, fz);
        }
        cleared += 1;
        changed = true;
      }
    }
    if (changed) {
      position.needsUpdate = true;
      geometry.computeBoundingSphere();
      geometry.computeBoundingBox();
    }
  });
  return cleared;
}

export interface PlateauBudgetProfile {
  readonly errorTarget: number;
  readonly heroSurroundErrorTarget: number;
  readonly maxGpuMemoryBytes: number;
  readonly maxLoadedTiles: number;
  readonly maxViewDistanceM: number;
  readonly maxDepth: number;
  /** Coarser SSE target for the high-altitude sandbox overview (pixels). */
  readonly sandboxErrorTarget: number;
  /** Shared tile LRU cap in sandbox mode (all wards stream into one 3d-tiles-renderer cache). */
  readonly sandboxMaxLoadedTiles: number;
  /** Shared tile LRU / mounted-tile GPU byte budget in sandbox mode. */
  readonly sandboxMaxGpuMemoryBytes: number;
}

export const PLATEAU_QUALITY_BUDGETS: Readonly<Record<QualityTier, PlateauBudgetProfile>> =
  Object.freeze({
    compat: {
      errorTarget: 16,
      heroSurroundErrorTarget: 12,
      maxGpuMemoryBytes: 128 * 1024 * 1024,
      maxLoadedTiles: 96,
      maxViewDistanceM: 3500,
      maxDepth: 10,
      sandboxErrorTarget: 40,
      sandboxMaxLoadedTiles: 256,
      sandboxMaxGpuMemoryBytes: 192 * 1024 * 1024,
    },
    default: {
      errorTarget: 8,
      heroSurroundErrorTarget: 5,
      maxGpuMemoryBytes: 256 * 1024 * 1024,
      maxLoadedTiles: 192,
      maxViewDistanceM: 6500,
      maxDepth: 14,
      sandboxErrorTarget: 28,
      sandboxMaxLoadedTiles: 768,
      sandboxMaxGpuMemoryBytes: 512 * 1024 * 1024,
    },
    high: {
      errorTarget: 4,
      heroSurroundErrorTarget: 3,
      maxGpuMemoryBytes: 512 * 1024 * 1024,
      maxLoadedTiles: 320,
      maxViewDistanceM: 12000,
      maxDepth: 18,
      sandboxErrorTarget: 20,
      sandboxMaxLoadedTiles: 1024,
      sandboxMaxGpuMemoryBytes: 768 * 1024 * 1024,
    },
  });

export interface TokyoPlateauCityLayerOptions {
  readonly scopePreset?: TokyoPlateauScopePreset;
  readonly wardCodes?: readonly TokyoWardCode[];
  readonly layers?: readonly PlateauLayerEntry[];
  readonly preferTexturedBldg?: boolean;
  readonly includeBridges?: boolean;
  readonly qualityTier?: QualityTier;
  readonly maxGpuMemoryBytes?: number;
  readonly maxLoadedTiles?: number;
  readonly frame?: SpatialFrameSpec;
  readonly geoidSampler?: GeoidSampler;
  readonly registry?: GpuResourceRegistry;
  readonly fetchImpl?: FetchLike;
  readonly dracoDecoderPath?: string;
  readonly dracoLoader?: DRACOLoader | null;
  readonly heroCutouts?: readonly HeroCutoutVolume[];
  readonly initialLightingPreset?: LightingPresetId;
  /** Skip creating live network TilesRenderer instances until explicitly enabled or updated (default false). */
  readonly lazyInitializeRenderers?: boolean;
  /** Optional custom factory for unit testing without network I/O. */
  readonly tilesRendererFactory?: (url: string, layer: PlateauLayerEntry) => TilesRenderer;
  /**
   * Stream complete untextured PLATEAU 2025 LOD1 building tilesets for the high-altitude sandbox
   * overview (textured LOD2 stays for street-level dioramas). Default: `true` unless explicit
   * `layers` are supplied.
   */
  readonly sandboxLod1Overview?: boolean;
}

export interface PlateauStreamingStats {
  readonly configuredLayers: number;
  readonly activeLayers: number;
  readonly loadedTileCount: number;
  readonly estimatedBuildingCount: number;
  readonly cpuCulledHeroTileCount: number;
  readonly gpuBytesUsed: number;
  readonly gpuBudgetBytes: number;
  readonly evictedTileCount: number;
  readonly activeVersions: readonly PlateauTilesetVersion[];
  readonly dracoEnabled: boolean;
  readonly webpSupported: boolean;
  readonly renderOrigin: LocalMetricPosition;
  readonly corsFetchStats: PlateauCorsFetchStats;
}

interface MountedTileRecord {
  readonly key: string;
  readonly layerId: string;
  readonly wardCode: TokyoWardCode;
  readonly formatVersion: PlateauTilesetVersion;
  readonly scene: THREE.Object3D;
  readonly geometries: readonly THREE.BufferGeometry[];
  readonly materials: readonly THREE.Material[];
  readonly textures: readonly THREE.Texture[];
  readonly bindings: readonly PlateauShaderMaterialBinding[];
  readonly gpuBytes: number;
  readonly estimatedBuildings: number;
  readonly localBounds: THREE.Box3;
  lastTouchedFrame: number;
  readonly externalOwnerDispose?: () => void;
}

/** Which streaming view mode a configured layer serves. */
type PlateauLayerViewScope = 'all' | PlateauStreamingViewMode;

interface LayerRuntimeEntry {
  readonly layer: PlateauLayerEntry;
  readonly viewScope: PlateauLayerViewScope;
  readonly localBounds: THREE.Box3;
  renderer: TilesRenderer | null;
  corsPlugin: PlateauCorsFetchPlugin | null;
  gltfPlugin: GLTFExtensionsPlugin | null;
  inspectedFormat: TilesetFormatDescriptor | null;
  active: boolean;
  onLoadTileset?: (event: { tileset: unknown; url: string }) => void;
  onLoadModel?: (event: { scene: THREE.Object3D; tile: unknown; url: string }) => void;
  onDisposeModel?: (event: { scene: THREE.Object3D; tile: unknown }) => void;
}

function resolveInitialLayers(options: TokyoPlateauCityLayerOptions): readonly PlateauLayerEntry[] {
  if (options.layers && options.layers.length > 0) {
    return options.layers;
  }
  const preset = options.scopePreset ?? 'tokyo_core_7wards';
  const wardCodes: readonly TokyoWardCode[] =
    options.wardCodes ??
    (preset === 'shinjuku_window'
      ? ['13104', '13113']
      : preset === 'shibuya_window'
        ? ['13113', '13103', '13104']
        : TOKYO_CORE_WARD_CODES);

  return getDefaultMacroTokyoLayers({
    wardCodes,
    ...(options.preferTexturedBldg !== undefined
      ? { preferTexturedBldg: options.preferTexturedBldg }
      : {}),
    ...(options.includeBridges !== undefined ? { includeBridges: options.includeBridges } : {}),
  });
}

function computeLayerLocalBounds(layer: PlateauLayerEntry, frame: SpatialFrameSpec): THREE.Box3 {
  const swZone = wgs84ToZone9({ lon: layer.bboxDeg.west, lat: layer.bboxDeg.south });
  const neZone = wgs84ToZone9({ lon: layer.bboxDeg.east, lat: layer.bboxDeg.north });
  const sw = zone9ToLocal(swZone, tagGsiDemOrthometricHeight(0), frame);
  const ne = zone9ToLocal(neZone, tagGsiDemOrthometricHeight(350), frame);
  return new THREE.Box3(
    new THREE.Vector3(Math.min(sw.x, ne.x), -40, Math.min(sw.z, ne.z)),
    new THREE.Vector3(Math.max(sw.x, ne.x), 420, Math.max(sw.z, ne.z)),
  );
}

function estimateObjectGpuBytes(
  geometries: readonly THREE.BufferGeometry[],
  textures: readonly THREE.Texture[],
): number {
  const seenBuffers = new Set<ArrayBufferLike>();
  let total = 0;
  for (const geom of geometries) {
    for (const attr of Object.values(geom.attributes)) {
      if (attr && ArrayBuffer.isView(attr.array) && !seenBuffers.has(attr.array.buffer)) {
        seenBuffers.add(attr.array.buffer);
        total += attr.array.buffer.byteLength;
      }
    }
    if (
      geom.index &&
      ArrayBuffer.isView(geom.index.array) &&
      !seenBuffers.has(geom.index.array.buffer)
    ) {
      seenBuffers.add(geom.index.array.buffer);
      total += geom.index.array.buffer.byteLength;
    }
  }
  for (const tex of textures) {
    const img = tex.image as { width?: number; height?: number } | undefined;
    const w = img?.width ?? 256;
    const h = img?.height ?? 256;
    total += Math.ceil(w * h * 4 * (tex.generateMipmaps ? 1.333 : 1));
  }
  return Math.max(1024, total);
}

function collectObjectResources(root: THREE.Object3D): {
  readonly geometries: THREE.BufferGeometry[];
  readonly materials: THREE.Material[];
  readonly textures: THREE.Texture[];
  readonly meshes: THREE.Mesh[];
} {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const meshes: THREE.Mesh[] = [];

  const textureKeys = [
    'map',
    'alphaMap',
    'aoMap',
    'bumpMap',
    'displacementMap',
    'emissiveMap',
    'envMap',
    'lightMap',
    'metalnessMap',
    'normalMap',
    'roughnessMap',
  ] as const;

  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh) {
      return;
    }
    meshes.push(mesh as THREE.Mesh);
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of matList) {
        materials.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const key of textureKeys) {
          const tex = rec[key];
          if (
            typeof tex === 'object' &&
            tex !== null &&
            'isTexture' in tex &&
            (tex as { isTexture?: unknown }).isTexture === true
          ) {
            textures.add(tex as THREE.Texture);
          }
        }
      }
    }
  });

  return {
    geometries: [...geometries],
    materials: [...materials],
    textures: [...textures],
    meshes,
  };
}

function detectWebpRuntimeSupport(): boolean {
  // Modern WebGL2 browsers & Three.js GLTFLoader EXT_texture_webp support WebP natively.
  if (typeof globalThis.createImageBitmap === 'function') {
    return true;
  }
  return typeof globalThis.document === 'undefined';
}

function estimateMeshBuildingCount(meshes: readonly THREE.Mesh[]): number {
  let count = 0;
  for (const mesh of meshes) {
    const geom = mesh.geometry;
    const featureAttr =
      geom.getAttribute('_FEATURE_ID_0') ??
      geom.getAttribute('_feature_id_0') ??
      geom.getAttribute('_BATCHID') ??
      geom.getAttribute('_batchid');
    if (featureAttr && featureAttr.count > 0) {
      const uniqueIds = new Set<number>();
      const step = Math.max(1, Math.floor(featureAttr.count / 128));
      for (let i = 0; i < featureAttr.count; i += step) {
        uniqueIds.add(Math.round(featureAttr.getX(i)));
      }
      count += Math.max(1, uniqueIds.size);
    } else {
      count += 1;
    }
  }
  return count;
}

/**
 * Real Tokyo Core 7-ward PLATEAU 2025 3D Tiles streaming engine (`P3.5-3D-V2-W1-S1`).
 *
 * Features:
 * - Consumes verified 2025 URLs from `v2-tokyo-core-plateau.json` (zero deprecated legacy URLs).
 * - Strict simple-CORS GET (`mode: "cors"`, `credentials: "omit"`, no custom headers / Range).
 * - Dual-track 3D Tiles 1.0 (`.b3dm` + `CESIUM_RTC`) and 1.1 (`.glb` + `EXT_mesh_features` / `EXT_structural_metadata`)
 *   with `DRACOLoader` & `EXT_texture_webp` support.
 * - Macro 7-ward frustum/SSE streaming + Shinjuku/Shibuya 300 m Hero Cutout Volumes.
 * - Double-precision `EPSG:6677` floating-origin rebase + single geoid N subtraction guard.
 * - Shared GPU memory LRU ceiling + deterministic `GpuResourceRegistry` release (10x mount/dispose -> exact 0).
 */
export class TokyoPlateauCityLayer {
  readonly root: THREE.Group;
  readonly registry: GpuResourceRegistry;
  readonly heroCutouts: HeroCutoutManager;
  readonly corsFetchAdapter: PlateauCorsFetchAdapter;
  readonly frame: SpatialFrameSpec;
  readonly webpSupported: boolean;

  private readonly ownsRegistry: boolean;
  private readonly geoidSampler: GeoidSampler;
  private readonly layerEntries: LayerRuntimeEntry[];
  private readonly mountedTiles = new Map<string, MountedTileRecord>();
  /** Parent-space translation applied to seat each tile on the schematic sandbox base (y = 0). */
  private readonly sandboxSeatOffsets = new Map<string, THREE.Vector3>();
  private sandboxRailPolylines: readonly (readonly { readonly x: number; readonly z: number }[])[] =
    [];
  private sandboxRailClearedBuildings = 0;
  private readonly tilesRendererFactory?: (url: string, layer: PlateauLayerEntry) => TilesRenderer;
  private readonly lazyInitializeRenderers: boolean;
  private readonly sharedZeroLampTex: THREE.DataTexture;
  private readonly dracoLoader: DRACOLoader | null;
  private readonly ownsDracoLoader: boolean;
  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();

  private qualityTier: QualityTier;
  private viewMode: PlateauStreamingViewMode = 'diorama';
  private maxGpuMemoryBytes: number;
  private maxLoadedTiles: number;
  private renderOrigin: LocalMetricPosition = { ...ZERO_RENDER_ORIGIN };
  private shaderState: PlateauCityShaderState;
  private lastLamplightMap: HeightEncodedLamplightMap | null = null;
  private frameCounter = 0;
  private gpuBytesUsed = 0;
  private evictedTileCount = 0;
  private disposed = false;

  constructor(options: TokyoPlateauCityLayerOptions = {}) {
    this.root = new THREE.Group();
    this.root.name = 'senkiro_tokyo_plateau_2025_city_layer';

    this.frame = options.frame ?? TOKYO_CORRIDOR_FRAME;
    this.geoidSampler = options.geoidSampler ?? sampleTokyoCoreGeoidUndulationM;
    this.ownsRegistry = !options.registry;
    this.registry = options.registry ?? new GpuResourceRegistry();
    this.qualityTier = options.qualityTier ?? 'default';

    const profile = PLATEAU_QUALITY_BUDGETS[this.qualityTier];
    this.maxGpuMemoryBytes = options.maxGpuMemoryBytes ?? profile.maxGpuMemoryBytes;
    this.maxLoadedTiles = options.maxLoadedTiles ?? profile.maxLoadedTiles;
    this.lazyInitializeRenderers = options.lazyInitializeRenderers ?? false;
    if (options.tilesRendererFactory) {
      this.tilesRendererFactory = options.tilesRendererFactory;
    }

    this.corsFetchAdapter = createPlateauCorsFetchAdapter(options.fetchImpl);
    this.heroCutouts = new HeroCutoutManager(
      options.heroCutouts ?? createDefaultHeroCutoutVolumes(),
    );
    this.shaderState = evaluatePlateauCityShaderStateForPreset(
      options.initialLightingPreset ?? 'noon',
      this.qualityTier,
    );
    this.webpSupported = detectWebpRuntimeSupport();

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

    if (options.dracoLoader !== undefined) {
      this.dracoLoader = options.dracoLoader;
      this.ownsDracoLoader = false;
    } else {
      const loader = new DRACOLoader();
      if (options.dracoDecoderPath) {
        loader.setDecoderPath(options.dracoDecoderPath);
      }
      this.dracoLoader = loader;
      this.ownsDracoLoader = true;
    }

    const configured = resolveInitialLayers(options);
    const sandboxLod1 =
      (options.sandboxLod1Overview ?? true) && !(options.layers && options.layers.length > 0);
    const scoped: { layer: PlateauLayerEntry; viewScope: PlateauLayerViewScope }[] = [];
    for (const layer of configured) {
      // Textured LOD2 bridge tiles weigh ~95 MB each in the shared 3d-tiles LRU and starved every
      // building load (sandbox: near-empty city; diorama: ~23 textured tiles). The hero dioramas
      // model their own bridges (O-Guard), so the default 7-ward set streams buildings only.
      const isBuilding = layer.layerId.startsWith('bldg_');
      const isBridge = layer.layerId.startsWith('brid_');
      if (sandboxLod1 && isBridge) {
        continue;
      }
      scoped.push({ layer, viewScope: sandboxLod1 && isBuilding ? 'diorama' : 'all' });
    }
    if (sandboxLod1) {
      const wards = new Set(
        configured.filter((l) => l.layerId.startsWith('bldg_')).map((l) => l.wardCode),
      );
      for (const ward of wards) {
        const lod1 = getPlateauLayersByWard(ward).find((l) => l.layerId === 'bldg_lod1');
        if (lod1) {
          scoped.push({ layer: lod1, viewScope: 'sandbox' });
        } else {
          // No LOD1 published for this ward: let its diorama building layer serve the sandbox too.
          for (const item of scoped) {
            if (item.layer.wardCode === ward && item.viewScope === 'diorama') {
              item.viewScope = 'all';
            }
          }
        }
      }
    }
    this.layerEntries = scoped.map(({ layer, viewScope }) => ({
      layer,
      viewScope,
      localBounds: computeLayerLocalBounds(layer, this.frame),
      renderer: null,
      corsPlugin: null,
      gltfPlugin: null,
      inspectedFormat: null,
      active: false,
    }));
  }

  get configuredLayers(): readonly PlateauLayerEntry[] {
    return this.layerEntries.map((entry) => entry.layer);
  }

  get currentRenderOrigin(): LocalMetricPosition {
    return this.renderOrigin;
  }

  get currentQualityTier(): QualityTier {
    return this.qualityTier;
  }

  get currentViewMode(): PlateauStreamingViewMode {
    return this.viewMode;
  }

  /**
   * Switches between street-level diorama refinement and the whole-ward sandbox overview budget.
   */
  setViewMode(mode: PlateauStreamingViewMode): void {
    if (this.disposed || mode === this.viewMode) {
      return;
    }
    this.viewMode = mode;
    for (const entry of this.layerEntries) {
      if (entry.renderer) {
        this.applyRendererBudget(entry.renderer);
      }
    }
    if (mode !== 'sandbox') {
      this.unseatSandboxTiles();
    }
  }

  /**
   * Corridor centrelines (corridor-local metres) kept clear of sandbox LOD1 buildings; see
   * {@link applySandboxRailClearance}. Only applied to sandbox-scoped (LOD1) layers.
   */
  setSandboxRailCorridors(
    polylines: readonly (readonly { readonly x: number; readonly z: number }[])[],
  ): void {
    this.sandboxRailPolylines = polylines;
  }

  /** Buildings collapsed so far by the sandbox rail clearance. */
  get sandboxRailClearedBuildingCount(): number {
    return this.sandboxRailClearedBuildings;
  }

  /** Number of mounted tiles currently seated on the sandbox base plane. */
  get sandboxSeatedTileCount(): number {
    return this.sandboxSeatOffsets.size;
  }

  /**
   * Sandbox only: drops each mounted tile by its lowest world-space vertex so the 7-ward city sits
   * on the same schematic y = 0 base as the corridor ribbons, trains and footprint glow (whose
   * polylines carry no TP elevation). Diorama mode keeps the true TP elevation untouched.
   */
  seatSandboxTiles(maxTiles = 3): number {
    if (this.disposed || this.viewMode !== 'sandbox') {
      return 0;
    }
    let seated = 0;
    for (const record of this.mountedTiles.values()) {
      if (seated >= maxTiles) {
        break;
      }
      if (this.sandboxSeatOffsets.has(record.key)) {
        continue;
      }
      const parent = record.scene.parent;
      if (!parent) {
        continue; // not yet attached by its TilesRenderer: world bounds would still be ECEF
      }
      parent.updateWorldMatrix(true, false);
      record.scene.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(record.scene, true);
      if (bounds.isEmpty() || !Number.isFinite(bounds.min.y) || Math.abs(bounds.min.y) > 400) {
        continue;
      }
      const worldDelta = new THREE.Vector3(0, -bounds.min.y, 0);
      const toParent = new THREE.Matrix3().setFromMatrix4(
        new THREE.Matrix4().copy(parent.matrixWorld).invert(),
      );
      const localDelta = worldDelta.applyMatrix3(toParent);
      this.translateTileScene(record.scene, localDelta);
      this.sandboxSeatOffsets.set(record.key, localDelta);
      const scope = this.layerEntries.find(
        (e) => e.layer.catalogDatasetId === record.layerId,
      )?.viewScope;
      if (scope === 'sandbox' && this.sandboxRailPolylines.length > 0) {
        record.scene.updateMatrixWorld(true);
        this.sandboxRailClearedBuildings += applySandboxRailClearance(
          record.scene,
          this.sandboxRailPolylines,
        );
      }
      seated += 1;
    }
    return seated;
  }

  private unseatSandboxTiles(): void {
    for (const [key, delta] of this.sandboxSeatOffsets) {
      const record = this.mountedTiles.get(key);
      if (record) {
        this.translateTileScene(record.scene, delta.clone().negate());
      }
    }
    this.sandboxSeatOffsets.clear();
  }

  private translateTileScene(scene: THREE.Object3D, parentSpaceDelta: THREE.Vector3): void {
    if (scene.matrixAutoUpdate) {
      scene.position.add(parentSpaceDelta);
    } else {
      // 3d-tiles-renderer keeps the exact tile matrix with matrixAutoUpdate disabled.
      scene.matrix.premultiply(
        new THREE.Matrix4().makeTranslation(
          parentSpaceDelta.x,
          parentSpaceDelta.y,
          parentSpaceDelta.z,
        ),
      );
      scene.matrix.decompose(scene.position, scene.quaternion, scene.scale);
    }
    scene.matrixWorldNeedsUpdate = true;
  }

  private effectiveMaxLoadedTiles(): number {
    const profile = PLATEAU_QUALITY_BUDGETS[this.qualityTier];
    return this.viewMode === 'sandbox'
      ? Math.max(this.maxLoadedTiles, profile.sandboxMaxLoadedTiles)
      : this.maxLoadedTiles;
  }

  private effectiveMaxGpuMemoryBytes(): number {
    const profile = PLATEAU_QUALITY_BUDGETS[this.qualityTier];
    return this.viewMode === 'sandbox'
      ? Math.max(this.maxGpuMemoryBytes, profile.sandboxMaxGpuMemoryBytes)
      : this.maxGpuMemoryBytes;
  }

  private applyRendererBudget(renderer: TilesRenderer): void {
    const profile = PLATEAU_QUALITY_BUDGETS[this.qualityTier];
    const maxBytes = this.effectiveMaxGpuMemoryBytes();
    renderer.errorTarget = this.computeEffectiveErrorTarget();
    renderer.maxDepth = profile.maxDepth;
    renderer.lruCache.maxBytesSize = maxBytes;
    renderer.lruCache.minBytesSize = Math.floor(maxBytes * 0.75);
    renderer.lruCache.maxSize = this.effectiveMaxLoadedTiles();
  }

  get currentShaderState(): PlateauCityShaderState {
    return this.shaderState;
  }

  getAttributionText(): string {
    const wards = [...new Set(this.layerEntries.map((entry) => entry.layer.wardCode))];
    return getPlateauAttributionText(wards);
  }

  setQualityTier(tier: QualityTier): void {
    if (this.disposed) {
      return;
    }
    this.qualityTier = tier;
    const profile = PLATEAU_QUALITY_BUDGETS[tier];
    this.maxGpuMemoryBytes = profile.maxGpuMemoryBytes;
    this.maxLoadedTiles = profile.maxLoadedTiles;

    for (const entry of this.layerEntries) {
      if (entry.renderer) {
        this.applyRendererBudget(entry.renderer);
      }
    }

    this.shaderState = {
      ...this.shaderState,
      qualityTier: tier,
      compatMode: tier === 'compat',
      lampGroundGain: tier === 'compat' ? 0 : this.shaderState.lampGroundGain,
    };
    this.syncShaderStateToMountedTiles();
    this.enforceGpuMemoryBudget();
  }

  enableHeroCutout(id: HeroBoxId | string, enabled: boolean): boolean {
    const changed = this.heroCutouts.setVolumeEnabled(id, enabled);
    if (changed) {
      this.applyHeroCutoutsToMountedTiles();
      this.syncShaderStateToMountedTiles();
      this.updateRendererErrorTargets();
    }
    return changed;
  }

  setHeroCutoutVolumes(volumes: readonly HeroCutoutVolume[]): void {
    for (const existing of this.heroCutouts.getVolumes()) {
      this.heroCutouts.removeVolume(existing.id);
    }
    for (const vol of volumes) {
      this.heroCutouts.upsertVolume(vol);
    }
    this.applyHeroCutoutsToMountedTiles();
    this.syncShaderStateToMountedTiles();
    this.updateRendererErrorTargets();
  }

  /**
   * Updates unified four-period city shaders from real solar ephemeris and optional lamplight map.
   */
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
    if (options?.qualityTier && options.qualityTier !== this.qualityTier) {
      this.setQualityTier(options.qualityTier);
    }
    this.shaderState = evaluatePlateauCityShaderStateFromSolar(
      solar,
      this.qualityTier,
      options?.lookbookOverride,
    );
    if (options?.lamplightMap !== undefined) {
      this.lastLamplightMap = options.lamplightMap;
    }
    this.syncShaderStateToMountedTiles();
  }

  /**
   * Frame-boundary floating-origin rebase (`> 8000 m` threshold from `TOKYO_CORRIDOR_FRAME`).
   */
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

    const ecefMatrix = computeEcefToFloatingCorridorMatrix({
      frame: this.frame,
      geoidSampler: this.geoidSampler,
      renderOrigin: this.renderOrigin,
    });
    for (const entry of this.layerEntries) {
      if (entry.renderer) {
        entry.renderer.group.matrixAutoUpdate = false;
        entry.renderer.group.matrix.copy(ecefMatrix);
        entry.renderer.group.matrixWorldNeedsUpdate = true;
      }
    }
    for (const record of this.mountedTiles.values()) {
      if (record.scene.parent === this.root) {
        record.scene.position.x -= dx;
        record.scene.position.y -= dy;
        record.scene.position.z -= dz;
      }
      record.localBounds.translate(new THREE.Vector3(-dx, -dy, -dz));
    }
    this.applyHeroCutoutsToMountedTiles();
    this.syncShaderStateToMountedTiles();
    return true;
  }

  /**
   * Per-frame frustum + SSE streaming update across configured Tokyo Core 7-ward layers.
   */
  update(
    camera: THREE.Camera,
    viewport?: { readonly width: number; readonly height: number },
  ): void {
    if (this.disposed) {
      return;
    }
    this.frameCounter += 1;
    camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    const profile = PLATEAU_QUALITY_BUDGETS[this.qualityTier];
    const camPos = camera.position;
    const shift = new THREE.Vector3(
      -this.renderOrigin.x,
      -this.renderOrigin.y,
      -this.renderOrigin.z,
    );

    for (const entry of this.layerEntries) {
      const shiftedBounds = entry.localBounds.clone().translate(shift);
      const dist = shiftedBounds.distanceToPoint(camPos);
      const inScope = entry.viewScope === 'all' || entry.viewScope === this.viewMode;
      const inBudget =
        inScope &&
        dist <= profile.maxViewDistanceM &&
        (dist <= 500 || this.frustum.intersectsBox(shiftedBounds));

      entry.active = inBudget;
      if (inBudget && !this.lazyInitializeRenderers) {
        const renderer = this.ensureLayerRenderer(entry);
        renderer.setCamera(camera);
        if (viewport) {
          renderer.setResolution(camera, viewport.width, viewport.height);
        }
        renderer.errorTarget = this.computeEffectiveErrorTarget();
        renderer.update();
      } else if (entry.renderer) {
        entry.renderer.group.visible = false;
      }
    }

    this.enforceGpuMemoryBudget();
    this.seatSandboxTiles();
  }

  /**
   * Explicitly initializes a configured layer's `TilesRenderer` (useful for deterministic loading or tests).
   */
  activateLayer(catalogDatasetId: string): TilesRenderer | null {
    if (this.disposed) {
      return null;
    }
    const entry = this.layerEntries.find(
      (item) => item.layer.catalogDatasetId === catalogDatasetId,
    );
    if (!entry) {
      return null;
    }
    entry.active = true;
    return this.ensureLayerRenderer(entry);
  }

  /**
   * Mounts a decoded 3D tile scene into the city layer using the exact runtime pipeline:
   * optional Float64 ECEF curvature/RTC precision correction, four-period city shader upgrade,
   * hero cutout evaluation, `GpuResourceRegistry` tracking, and LRU memory enforcement.
   */
  mountDecodedTileScene(params: {
    readonly tileKey: string;
    readonly layerId: string;
    readonly wardCode: TokyoWardCode;
    readonly formatVersion: PlateauTilesetVersion;
    readonly scene: THREE.Object3D;
    readonly rtcCenterEcef?: EcefPosition | null;
    readonly attachToRoot?: boolean;
    readonly estimatedGpuBytes?: number;
    readonly externalOwnerDispose?: () => void;
  }): {
    readonly mounted: boolean;
    readonly cpuCulledByHeroBox: boolean;
    readonly gpuBytes: number;
    readonly estimatedBuildings: number;
  } {
    if (this.disposed) {
      return { mounted: false, cpuCulledByHeroBox: false, gpuBytes: 0, estimatedBuildings: 0 };
    }

    if (this.mountedTiles.has(params.tileKey)) {
      this.unmountTile(params.tileKey);
    }

    if (params.rtcCenterEcef) {
      const correction = computeTilePrecisionCorrectionOffset(params.rtcCenterEcef, {
        frame: this.frame,
        geoidSampler: this.geoidSampler,
        renderOrigin: this.renderOrigin,
      });
      params.scene.position.x += correction.deltaCorrectionM.x;
      params.scene.position.y += correction.deltaCorrectionM.y;
      params.scene.position.z += correction.deltaCorrectionM.z;
    }

    if (params.attachToRoot ?? true) {
      this.root.add(params.scene);
    }

    params.scene.updateMatrixWorld(true);
    const localBounds = new THREE.Box3().setFromObject(params.scene);
    const center = new THREE.Vector3();
    if (!localBounds.isEmpty()) {
      localBounds.getCenter(center);
    }

    const resources = collectObjectResources(params.scene);
    const bindings: PlateauShaderMaterialBinding[] = [];
    const heroUniforms = this.heroCutouts.buildUniformValues(this.renderOrigin, this.frame);

    const upgradedMaterials = new Set<THREE.Material>();
    for (const mesh of resources.meshes) {
      const seed = extractStableBuildingSeed(mesh, params.tileKey, { x: center.x, z: center.z });
      const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of matList) {
        if (upgradedMaterials.has(mat)) {
          continue;
        }
        upgradedMaterials.add(mat);
        if (mat instanceof THREE.MeshStandardMaterial) {
          const binding = applyPlateauCityShaderToMaterial(mat, {
            isBuilding: true,
            buildingSeed: seed,
            initialState: this.shaderState,
            sharedZeroLamplightTexture: this.sharedZeroLampTex,
          });
          binding.updateState(this.shaderState, {
            lamplightMap: this.lastLamplightMap,
            heroCutouts: heroUniforms,
          });
          bindings.push(binding);
        }
      }
    }

    for (const geom of resources.geometries) {
      this.registry.trackGeometry(geom);
    }
    for (const mat of resources.materials) {
      this.registry.trackMaterial(mat);
    }
    for (const tex of resources.textures) {
      this.registry.trackTexture(tex);
    }

    const gpuBytes =
      params.estimatedGpuBytes ?? estimateObjectGpuBytes(resources.geometries, resources.textures);
    const estimatedBuildings = estimateMeshBuildingCount(resources.meshes);

    const activeBoxes = this.heroCutouts.getActiveLocalBoxes(this.renderOrigin, this.frame);
    const classification = classifyBoxAgainstHeroCutouts(localBounds, activeBoxes);
    const cpuCulled = classification === 'inside';
    params.scene.visible = !cpuCulled;

    this.frameCounter += 1;
    const record: MountedTileRecord = {
      key: params.tileKey,
      layerId: params.layerId,
      wardCode: params.wardCode,
      formatVersion: params.formatVersion,
      scene: params.scene,
      geometries: resources.geometries,
      materials: resources.materials,
      textures: resources.textures,
      bindings,
      gpuBytes,
      estimatedBuildings,
      localBounds,
      lastTouchedFrame: this.frameCounter,
      ...(params.externalOwnerDispose ? { externalOwnerDispose: params.externalOwnerDispose } : {}),
    };

    this.mountedTiles.set(params.tileKey, record);
    this.gpuBytesUsed += gpuBytes;
    this.enforceGpuMemoryBudget(params.tileKey);

    return {
      mounted: this.mountedTiles.has(params.tileKey),
      cpuCulledByHeroBox: cpuCulled,
      gpuBytes,
      estimatedBuildings,
    };
  }

  touchTile(tileKey: string): boolean {
    const record = this.mountedTiles.get(tileKey);
    if (!record) {
      return false;
    }
    this.frameCounter += 1;
    record.lastTouchedFrame = this.frameCounter;
    return true;
  }

  unmountTile(tileKey: string): boolean {
    const record = this.mountedTiles.get(tileKey);
    if (!record) {
      return false;
    }
    this.mountedTiles.delete(tileKey);
    const seat = this.sandboxSeatOffsets.get(tileKey);
    if (seat) {
      this.translateTileScene(record.scene, seat.clone().negate());
      this.sandboxSeatOffsets.delete(tileKey);
    }
    this.gpuBytesUsed = Math.max(0, this.gpuBytesUsed - record.gpuBytes);

    if (record.scene.parent === this.root) {
      this.root.remove(record.scene);
    }
    for (const geom of record.geometries) {
      this.registry.untrackAndDisposeGeometry(geom);
    }
    for (const tex of record.textures) {
      if (tex !== this.sharedZeroLampTex) {
        this.registry.untrackAndDisposeTexture(tex);
      }
    }
    for (const mat of record.materials) {
      mat.dispose();
    }
    record.externalOwnerDispose?.();
    return true;
  }

  getInspectedTilesetFormat(catalogDatasetId: string): TilesetFormatDescriptor | null {
    return (
      this.layerEntries.find((entry) => entry.layer.catalogDatasetId === catalogDatasetId)
        ?.inspectedFormat ?? null
    );
  }

  getStats(): PlateauStreamingStats {
    let activeLayers = 0;
    const versions = new Set<PlateauTilesetVersion>();
    for (const entry of this.layerEntries) {
      if (entry.active) {
        activeLayers += 1;
      }
      versions.add(entry.inspectedFormat?.assetVersion ?? entry.layer.tilesetFormatVersion);
    }

    let estimatedBuildingCount = 0;
    let cpuCulledHeroTileCount = 0;
    for (const record of this.mountedTiles.values()) {
      estimatedBuildingCount += record.estimatedBuildings;
      if (!record.scene.visible) {
        cpuCulledHeroTileCount += 1;
      }
    }

    return {
      configuredLayers: this.layerEntries.length,
      activeLayers,
      loadedTileCount: this.mountedTiles.size,
      estimatedBuildingCount,
      cpuCulledHeroTileCount,
      gpuBytesUsed: this.gpuBytesUsed,
      gpuBudgetBytes: this.maxGpuMemoryBytes,
      evictedTileCount: this.evictedTileCount,
      activeVersions: [...versions],
      dracoEnabled: this.dracoLoader !== null,
      webpSupported: this.webpSupported,
      renderOrigin: { ...this.renderOrigin },
      corsFetchStats: this.corsFetchAdapter.getStats(),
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
    this.gpuBytesUsed = 0;

    for (const entry of this.layerEntries) {
      if (entry.renderer) {
        if (entry.onLoadTileset) {
          entry.renderer.removeEventListener('load-tileset', entry.onLoadTileset);
        }
        if (entry.onLoadModel) {
          entry.renderer.removeEventListener('load-model', entry.onLoadModel);
        }
        if (entry.onDisposeModel) {
          entry.renderer.removeEventListener('dispose-model', entry.onDisposeModel);
        }
        this.root.remove(entry.renderer.group);
        entry.renderer.dispose();
        entry.renderer = null;
      }
      entry.corsPlugin?.dispose();
      entry.corsPlugin = null;
      entry.gltfPlugin = null;
      entry.active = false;
    }

    if (this.ownsDracoLoader && this.dracoLoader) {
      this.dracoLoader.dispose();
    }

    this.registry.untrackAndDisposeTexture(this.sharedZeroLampTex);
    this.root.clear();

    if (this.ownsRegistry) {
      this.registry.disposeAll();
    }
  }

  private computeEffectiveErrorTarget(): number {
    const profile = PLATEAU_QUALITY_BUDGETS[this.qualityTier];
    if (this.viewMode === 'sandbox') {
      return profile.sandboxErrorTarget;
    }
    const hasActiveHero =
      this.heroCutouts.getActiveLocalBoxes(this.renderOrigin, this.frame).length > 0;
    return hasActiveHero ? profile.heroSurroundErrorTarget : profile.errorTarget;
  }

  private updateRendererErrorTargets(): void {
    const target = this.computeEffectiveErrorTarget();
    for (const entry of this.layerEntries) {
      if (entry.renderer) {
        entry.renderer.errorTarget = target;
      }
    }
  }

  private ensureLayerRenderer(entry: LayerRuntimeEntry): TilesRenderer {
    if (entry.renderer) {
      entry.renderer.group.visible = true;
      return entry.renderer;
    }

    const renderer = this.tilesRendererFactory
      ? this.tilesRendererFactory(entry.layer.url, entry.layer)
      : new TilesRenderer(entry.layer.url);

    this.applyRendererBudget(renderer);

    const corsPlugin = new PlateauCorsFetchPlugin(this.corsFetchAdapter);
    renderer.registerPlugin(corsPlugin);

    // autoDispose: false avoids upstream 3d-tiles-renderer@0.5.5 null ktxLoader.dispose() bug
    const gltfPlugin = new GLTFExtensionsPlugin({
      rtc: true,
      metadata: true,
      dracoLoader: this.dracoLoader,
      ktxLoader: null,
      autoDispose: false,
    });
    renderer.registerPlugin(gltfPlugin);

    const ecefMatrix = computeEcefToFloatingCorridorMatrix({
      frame: this.frame,
      geoidSampler: this.geoidSampler,
      renderOrigin: this.renderOrigin,
    });
    renderer.group.name = `plateau_tiles_${entry.layer.catalogDatasetId}`;
    renderer.group.matrixAutoUpdate = false;
    renderer.group.matrix.copy(ecefMatrix);
    renderer.group.matrixWorldNeedsUpdate = true;

    const onLoadTileset = (event: { tileset: unknown; url: string }) => {
      if (event.tileset && typeof event.tileset === 'object') {
        entry.inspectedFormat = inspectTilesetFormat(event.tileset as RawTilesetJsonLike);
      }
    };

    const onLoadModel = (event: { scene: THREE.Object3D; tile: unknown; url: string }) => {
      const tileKey = `${entry.layer.catalogDatasetId}:${event.url}`;
      const formatVersion = entry.inspectedFormat?.assetVersion ?? entry.layer.tilesetFormatVersion;
      this.mountDecodedTileScene({
        tileKey,
        layerId: entry.layer.catalogDatasetId,
        wardCode: entry.layer.wardCode,
        formatVersion,
        scene: event.scene,
        attachToRoot: false,
      });
    };

    const onDisposeModel = (event: { scene: THREE.Object3D; tile: unknown }) => {
      for (const [key, rec] of this.mountedTiles.entries()) {
        if (rec.scene === event.scene) {
          this.unmountTile(key);
          break;
        }
      }
    };

    renderer.addEventListener('load-tileset', onLoadTileset);
    renderer.addEventListener('load-model', onLoadModel);
    renderer.addEventListener('dispose-model', onDisposeModel);

    entry.renderer = renderer;
    entry.corsPlugin = corsPlugin;
    entry.gltfPlugin = gltfPlugin;
    entry.onLoadTileset = onLoadTileset;
    entry.onLoadModel = onLoadModel;
    entry.onDisposeModel = onDisposeModel;

    this.root.add(renderer.group);
    return renderer;
  }

  private applyHeroCutoutsToMountedTiles(): void {
    const activeBoxes: LocalHeroCutoutBox[] = this.heroCutouts.getActiveLocalBoxes(
      this.renderOrigin,
      this.frame,
    );
    for (const record of this.mountedTiles.values()) {
      const classification = classifyBoxAgainstHeroCutouts(record.localBounds, activeBoxes);
      record.scene.visible = classification !== 'inside';
    }
  }

  private syncShaderStateToMountedTiles(): void {
    const heroUniforms = this.heroCutouts.buildUniformValues(this.renderOrigin, this.frame);
    for (const record of this.mountedTiles.values()) {
      for (const binding of record.bindings) {
        binding.updateState(this.shaderState, {
          lamplightMap: this.lastLamplightMap,
          heroCutouts: heroUniforms,
        });
      }
    }
  }

  private enforceGpuMemoryBudget(protectedKey?: string): void {
    // The sandbox overview mounts mid-LOD tiles from all 7 wards at once; a single-ward diorama
    // cap here would evict most of the city right after the renderers stream it in.
    const mountedCap = this.effectiveMaxLoadedTiles();
    while (
      (this.gpuBytesUsed > this.effectiveMaxGpuMemoryBytes() ||
        this.mountedTiles.size > mountedCap) &&
      this.mountedTiles.size > 0
    ) {
      let oldest: MountedTileRecord | null = null;
      for (const candidate of this.mountedTiles.values()) {
        if (candidate.key === protectedKey && this.mountedTiles.size > 1) {
          continue;
        }
        if (!oldest || candidate.lastTouchedFrame < oldest.lastTouchedFrame) {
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
