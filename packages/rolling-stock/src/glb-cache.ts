import type { SkId } from '@senkiro/contracts';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import { buildVehicleModel } from './builders/index.ts';
import type { LodLevel } from './types.ts';

export interface GlbHeaderInspection {
  readonly validMagic: boolean;
  readonly magicText: string;
  readonly version: number;
  readonly totalByteLength: number;
  readonly jsonChunkLength: number;
  readonly binChunkLength: number;
  readonly nodeCount: number;
  readonly meshCount: number;
  readonly materialCount: number;
  readonly accessorCount: number;
  readonly nodeNames: readonly string[];
}

interface GltfMaterialDef {
  name: string;
  pbrMetallicRoughness: {
    baseColorFactor: [number, number, number, number];
    metallicFactor: number;
    roughnessFactor: number;
  };
  emissiveFactor?: [number, number, number];
  doubleSided?: boolean;
}

interface GltfBufferViewDef {
  buffer: number;
  byteOffset: number;
  byteLength: number;
  target?: number;
}

interface GltfAccessorDef {
  bufferView: number;
  byteOffset: number;
  componentType: number;
  count: number;
  type: 'SCALAR' | 'VEC3';
  min?: [number, number, number];
  max?: [number, number, number];
}

interface GltfMeshPrimitive {
  attributes: { POSITION: number; NORMAL?: number };
  indices?: number;
  material: number;
}

interface GltfNodeDef {
  name?: string;
  mesh?: number;
  children?: number[];
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
}

interface GltfDocument {
  asset: { version: '2.0'; generator: string };
  scene: number;
  scenes: { nodes: number[] }[];
  nodes: GltfNodeDef[];
  meshes: { name?: string; primitives: GltfMeshPrimitive[] }[];
  materials: GltfMaterialDef[];
  buffers: { byteLength: number }[];
  bufferViews: GltfBufferViewDef[];
  accessors: GltfAccessorDef[];
}

const GLB_MAGIC = 0x46546c67;
const GLB_JSON_CHUNK = 0x4e4f534a;
const GLB_BIN_CHUNK = 0x004e4942;

export function inspectGlbBinary(glbBytes: Uint8Array): GlbHeaderInspection {
  if (glbBytes.byteLength < 20) {
    throw new Error(`Invalid GLB buffer: too short (${glbBytes.byteLength} bytes)`);
  }
  const view = new DataView(glbBytes.buffer, glbBytes.byteOffset, glbBytes.byteLength);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const totalByteLength = view.getUint32(8, true);

  const jsonChunkLength = view.getUint32(12, true);
  const jsonChunkType = view.getUint32(16, true);
  if (jsonChunkType !== GLB_JSON_CHUNK) {
    throw new Error(`Invalid GLB JSON chunk type: 0x${jsonChunkType.toString(16)}`);
  }

  const jsonBytes = glbBytes.subarray(20, 20 + jsonChunkLength);
  const jsonText = new TextDecoder().decode(jsonBytes);
  const gltfJson = JSON.parse(jsonText) as Partial<GltfDocument>;

  const binHeaderOffset = 20 + jsonChunkLength;
  const binChunkLength =
    binHeaderOffset + 8 <= glbBytes.byteLength ? view.getUint32(binHeaderOffset, true) : 0;

  return {
    validMagic: magic === GLB_MAGIC,
    magicText: String.fromCharCode(
      glbBytes[0] ?? 0,
      glbBytes[1] ?? 0,
      glbBytes[2] ?? 0,
      glbBytes[3] ?? 0,
    ),
    version,
    totalByteLength,
    jsonChunkLength,
    binChunkLength,
    nodeCount: gltfJson.nodes?.length ?? 0,
    meshCount: gltfJson.meshes?.length ?? 0,
    materialCount: gltfJson.materials?.length ?? 0,
    accessorCount: gltfJson.accessors?.length ?? 0,
    nodeNames: (gltfJson.nodes ?? []).map((node) => node.name ?? ''),
  };
}

function pad4(byteLength: number): number {
  return (byteLength + 3) & ~3;
}

function vec3Bounds(data: Float32Array): {
  min: [number, number, number];
  max: [number, number, number];
} {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += 3) {
    const x = data[i] ?? 0;
    const y = data[i + 1] ?? 0;
    const z = data[i + 2] ?? 0;
    if (x < min[0]) {
      min[0] = x;
    }
    if (y < min[1]) {
      min[1] = y;
    }
    if (z < min[2]) {
      min[2] = z;
    }
    if (x > max[0]) {
      max[0] = x;
    }
    if (y > max[1]) {
      max[1] = y;
    }
    if (z > max[2]) {
      max[2] = z;
    }
  }
  return { min, max };
}

/**
 * Deterministic, zero-DOM Khronos glTF 2.0 binary (.glb) serializer.
 */
export function serializeObject3DToGlb(root: Object3D): Uint8Array {
  root.updateMatrixWorld(true);

  const materials: GltfMaterialDef[] = [];
  const materialIndexMap = new Map<MeshStandardMaterial, number>();
  const bufferViews: GltfBufferViewDef[] = [];
  const accessors: GltfAccessorDef[] = [];
  const meshes: GltfDocument['meshes'] = [];
  const nodes: GltfNodeDef[] = [];
  const binChunks: Uint8Array[] = [];
  let binOffset = 0;

  const appendBin = (bytes: Uint8Array, target?: number): number => {
    const alignedLen = pad4(bytes.byteLength);
    const padded = new Uint8Array(alignedLen);
    padded.set(bytes);
    binChunks.push(padded);
    const viewIdx = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset: binOffset,
      byteLength: bytes.byteLength,
      ...(target !== undefined ? { target } : {}),
    });
    binOffset += alignedLen;
    return viewIdx;
  };

  const getMaterialIndex = (mat: MeshStandardMaterial): number => {
    const existing = materialIndexMap.get(mat);
    if (existing !== undefined) {
      return existing;
    }
    const idx = materials.length;
    const color = new Color(mat.color);
    const emissive = new Color(mat.emissive);
    const def: GltfMaterialDef = {
      name: mat.name || `Material_${idx}`,
      pbrMetallicRoughness: {
        baseColorFactor: [color.r, color.g, color.b, mat.opacity],
        metallicFactor: mat.metalness,
        roughnessFactor: mat.roughness,
      },
      ...(emissive.r > 0 || emissive.g > 0 || emissive.b > 0
        ? {
            emissiveFactor: [
              emissive.r * mat.emissiveIntensity,
              emissive.g * mat.emissiveIntensity,
              emissive.b * mat.emissiveIntensity,
            ] as [number, number, number],
          }
        : {}),
    };
    materials.push(def);
    materialIndexMap.set(mat, idx);
    return idx;
  };

  const visitNode = (obj: Object3D): number => {
    const nodeIdx = nodes.length;
    const def: GltfNodeDef = {
      name: obj.name || `Node_${nodeIdx}`,
    };
    if (obj.position.x !== 0 || obj.position.y !== 0 || obj.position.z !== 0) {
      def.translation = [obj.position.x, obj.position.y, obj.position.z];
    }
    if (
      obj.quaternion.x !== 0 ||
      obj.quaternion.y !== 0 ||
      obj.quaternion.z !== 0 ||
      obj.quaternion.w !== 1
    ) {
      def.rotation = [obj.quaternion.x, obj.quaternion.y, obj.quaternion.z, obj.quaternion.w];
    }
    if (obj.scale.x !== 1 || obj.scale.y !== 1 || obj.scale.z !== 1) {
      def.scale = [obj.scale.x, obj.scale.y, obj.scale.z];
    }
    nodes.push(def);

    if (obj instanceof Mesh && obj.geometry instanceof BufferGeometry) {
      const posAttr = obj.geometry.getAttribute('position');
      if (posAttr) {
        const posCopy = new Float32Array(posAttr.array.length);
        for (let i = 0; i < posAttr.array.length; i += 1) {
          posCopy[i] = Number(posAttr.array[i] ?? 0);
        }
        const posView = appendBin(new Uint8Array(posCopy.buffer), 34962);
        const bounds = vec3Bounds(posCopy);
        const posAcc = accessors.length;
        accessors.push({
          bufferView: posView,
          byteOffset: 0,
          componentType: 5126,
          count: posAttr.count,
          type: 'VEC3',
          min: bounds.min,
          max: bounds.max,
        });

        const attributes: GltfMeshPrimitive['attributes'] = { POSITION: posAcc };
        const normAttr = obj.geometry.getAttribute('normal');
        if (normAttr) {
          const normCopy = new Float32Array(normAttr.array.length);
          for (let i = 0; i < normAttr.array.length; i += 1) {
            normCopy[i] = Number(normAttr.array[i] ?? 0);
          }
          const normView = appendBin(new Uint8Array(normCopy.buffer), 34962);
          const normAcc = accessors.length;
          accessors.push({
            bufferView: normView,
            byteOffset: 0,
            componentType: 5126,
            count: normAttr.count,
            type: 'VEC3',
          });
          attributes.NORMAL = normAcc;
        }

        let indicesAcc: number | undefined;
        const indexAttr = obj.geometry.getIndex();
        if (indexAttr) {
          const idxCopy = new Uint32Array(indexAttr.count);
          for (let i = 0; i < indexAttr.count; i += 1) {
            idxCopy[i] = indexAttr.getX(i);
          }
          const idxView = appendBin(new Uint8Array(idxCopy.buffer), 34963);
          indicesAcc = accessors.length;
          accessors.push({
            bufferView: idxView,
            byteOffset: 0,
            componentType: 5125,
            count: indexAttr.count,
            type: 'SCALAR',
          });
        }

        const mat =
          obj.material instanceof MeshStandardMaterial
            ? obj.material
            : new MeshStandardMaterial({ color: '#cccccc' });
        const matIdx = getMaterialIndex(mat);
        const meshIdx = meshes.length;
        meshes.push({
          name: obj.name || `Mesh_${meshIdx}`,
          primitives: [
            {
              attributes,
              ...(indicesAcc !== undefined ? { indices: indicesAcc } : {}),
              material: matIdx,
            },
          ],
        });
        def.mesh = meshIdx;
      }
    }

    const childIndices: number[] = [];
    for (const child of obj.children) {
      childIndices.push(visitNode(child));
    }
    if (childIndices.length > 0) {
      def.children = childIndices;
    }
    return nodeIdx;
  };

  const rootIdx = visitNode(root);
  const doc: GltfDocument = {
    asset: { version: '2.0', generator: 'SENKIRO RollingStock GLB v1' },
    scene: 0,
    scenes: [{ nodes: [rootIdx] }],
    nodes,
    meshes,
    materials,
    buffers: [{ byteLength: binOffset }],
    bufferViews,
    accessors,
  };

  const jsonRaw = new TextEncoder().encode(JSON.stringify(doc));
  const jsonLength = pad4(jsonRaw.byteLength);
  const jsonPadded = new Uint8Array(jsonLength);
  jsonPadded.fill(0x20);
  jsonPadded.set(jsonRaw);

  const totalLength = 12 + 8 + jsonLength + 8 + binOffset;
  const output = new Uint8Array(totalLength);
  const view = new DataView(output.buffer);

  // GLB Header
  view.setUint32(0, GLB_MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);

  // JSON chunk
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, GLB_JSON_CHUNK, true);
  output.set(jsonPadded, 20);

  // BIN chunk
  const binHeaderOffset = 20 + jsonLength;
  view.setUint32(binHeaderOffset, binOffset, true);
  view.setUint32(binHeaderOffset + 4, GLB_BIN_CHUNK, true);
  let cursor = binHeaderOffset + 8;
  for (const chunk of binChunks) {
    output.set(chunk, cursor);
    cursor += chunk.byteLength;
  }

  return output;
}

/**
 * Reconstructs a Three.js Group from a `.glb` buffer created by `serializeObject3DToGlb`
 * without requiring browser fetch/URL APIs (works identically in Node tests and WebGL).
 */
export function parseGlbToGroup(glbBytes: Uint8Array): Group {
  const inspection = inspectGlbBinary(glbBytes);
  if (!inspection.validMagic || inspection.version !== 2) {
    throw new Error('Invalid glTF 2.0 binary header.');
  }
  const view = new DataView(glbBytes.buffer, glbBytes.byteOffset, glbBytes.byteLength);
  const jsonLen = view.getUint32(12, true);
  const doc = JSON.parse(
    new TextDecoder().decode(glbBytes.subarray(20, 20 + jsonLen)),
  ) as GltfDocument;
  const binStart = 20 + jsonLen + 8;

  const builtMaterials = doc.materials.map((matDef) => {
    const [r, g, b, a] = matDef.pbrMetallicRoughness.baseColorFactor;
    const mat = new MeshStandardMaterial({
      name: matDef.name,
      color: new Color(r, g, b),
      metalness: matDef.pbrMetallicRoughness.metallicFactor,
      roughness: matDef.pbrMetallicRoughness.roughnessFactor,
      opacity: a,
      transparent: a < 0.999,
    });
    if (matDef.emissiveFactor) {
      mat.emissive = new Color(
        matDef.emissiveFactor[0],
        matDef.emissiveFactor[1],
        matDef.emissiveFactor[2],
      );
      mat.emissiveIntensity = 1;
    }
    return mat;
  });

  const readAccessorBytes = (accIndex: number): Uint8Array => {
    const acc = doc.accessors[accIndex];
    if (!acc) {
      throw new Error(`Missing accessor ${accIndex}`);
    }
    const bv = doc.bufferViews[acc.bufferView];
    if (!bv) {
      throw new Error(`Missing bufferView ${acc.bufferView}`);
    }
    const start = binStart + bv.byteOffset + (acc.byteOffset ?? 0);
    return glbBytes.slice(start, start + bv.byteLength);
  };

  const buildNode = (nodeIdx: number): Object3D => {
    const def = doc.nodes[nodeIdx];
    if (!def) {
      return new Group();
    }
    let obj: Object3D;
    if (def.mesh !== undefined) {
      const meshDef = doc.meshes[def.mesh];
      const prim = meshDef?.primitives[0];
      if (prim) {
        const geometry = new BufferGeometry();
        const posBytes = readAccessorBytes(prim.attributes.POSITION);
        const posArray = new Float32Array(
          posBytes.buffer,
          posBytes.byteOffset,
          posBytes.byteLength / 4,
        );
        geometry.setAttribute('position', new BufferAttribute(posArray, 3));
        if (prim.attributes.NORMAL !== undefined) {
          const normBytes = readAccessorBytes(prim.attributes.NORMAL);
          const normArray = new Float32Array(
            normBytes.buffer,
            normBytes.byteOffset,
            normBytes.byteLength / 4,
          );
          geometry.setAttribute('normal', new BufferAttribute(normArray, 3));
        } else {
          geometry.computeVertexNormals();
        }
        if (prim.indices !== undefined) {
          const idxBytes = readAccessorBytes(prim.indices);
          const idxArray = new Uint32Array(
            idxBytes.buffer,
            idxBytes.byteOffset,
            idxBytes.byteLength / 4,
          );
          geometry.setIndex(new BufferAttribute(idxArray, 1));
        }
        const mat = builtMaterials[prim.material] ?? new MeshStandardMaterial({ color: '#cccccc' });
        obj = new Mesh(geometry, mat);
      } else {
        obj = new Group();
      }
    } else {
      obj = new Group();
    }
    obj.name = def.name ?? '';
    if (def.translation) {
      obj.position.set(def.translation[0], def.translation[1], def.translation[2]);
    }
    if (def.rotation) {
      obj.quaternion.set(def.rotation[0], def.rotation[1], def.rotation[2], def.rotation[3]);
    }
    if (def.scale) {
      obj.scale.set(def.scale[0], def.scale[1], def.scale[2]);
    }
    for (const childIdx of def.children ?? []) {
      obj.add(buildNode(childIdx));
    }
    return obj;
  };

  const rootScene = doc.scenes[doc.scene] ?? { nodes: [0] };
  const wrapper = new Group();
  wrapper.name = 'GlbLoadedScene';
  for (const rootNodeIdx of rootScene.nodes) {
    const built = buildNode(rootNodeIdx);
    if (rootScene.nodes.length === 1 && built instanceof Group) {
      return built;
    }
    wrapper.add(built);
  }
  return wrapper;
}

export interface GlbBinaryStore {
  get(key: string): Uint8Array | null;
  set(key: string, value: Uint8Array): void;
  delete(key: string): void;
  clear(): void;
}

export class MemoryGlbStore implements GlbBinaryStore {
  private readonly map = new Map<string, Uint8Array>();

  get(key: string): Uint8Array | null {
    return this.map.get(key) ?? null;
  }

  set(key: string, value: Uint8Array): void {
    this.map.set(key, value);
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }
}

export interface RollingStockCacheStats {
  readonly memoryHits: number;
  readonly persistedHits: number;
  readonly builds: number;
  readonly cachedKeys: readonly string[];
  readonly totalBytes: number;
}

export class RollingStockGlbCache {
  private readonly memory = new Map<string, Uint8Array>();
  private memoryHits = 0;
  private persistedHits = 0;
  private builds = 0;

  constructor(private readonly backingStore: GlbBinaryStore = new MemoryGlbStore()) {}

  static keyOf(seriesId: SkId<'vehicle'>, lod: LodLevel): string {
    return `${seriesId}@${lod}@v1`;
  }

  has(seriesId: SkId<'vehicle'>, lod: LodLevel): boolean {
    const key = RollingStockGlbCache.keyOf(seriesId, lod);
    return this.memory.has(key) || this.backingStore.get(key) !== null;
  }

  getOrBuildGlb(
    seriesId: SkId<'vehicle'>,
    lod: LodLevel,
  ): { bytes: Uint8Array; source: 'memory-hit' | 'store-hit' | 'generated' } {
    const key = RollingStockGlbCache.keyOf(seriesId, lod);
    const inMemory = this.memory.get(key);
    if (inMemory) {
      this.memoryHits += 1;
      return { bytes: inMemory, source: 'memory-hit' };
    }
    const stored = this.backingStore.get(key);
    if (stored) {
      this.persistedHits += 1;
      this.memory.set(key, stored);
      return { bytes: stored, source: 'store-hit' };
    }

    const built = buildVehicleModel(seriesId, lod);
    const bytes = serializeObject3DToGlb(built.group);
    disposeObject3DResources(built.group);
    this.builds += 1;
    this.memory.set(key, bytes);
    this.backingStore.set(key, bytes);
    return { bytes, source: 'generated' };
  }

  instantiateFromCache(
    seriesId: SkId<'vehicle'>,
    lod: LodLevel,
  ): { group: Group; source: 'memory-hit' | 'store-hit' | 'generated'; byteLength: number } {
    const { bytes, source } = this.getOrBuildGlb(seriesId, lod);
    return {
      group: parseGlbToGroup(bytes),
      source,
      byteLength: bytes.byteLength,
    };
  }

  evict(seriesId: SkId<'vehicle'>, lod?: LodLevel): void {
    const lods: readonly LodLevel[] = lod ? [lod] : ['high', 'medium', 'low'];
    for (const level of lods) {
      const key = RollingStockGlbCache.keyOf(seriesId, level);
      this.memory.delete(key);
      this.backingStore.delete(key);
    }
  }

  clear(): void {
    this.memory.clear();
    this.backingStore.clear();
  }

  getStats(): RollingStockCacheStats {
    let totalBytes = 0;
    for (const bytes of this.memory.values()) {
      totalBytes += bytes.byteLength;
    }
    return {
      memoryHits: this.memoryHits,
      persistedHits: this.persistedHits,
      builds: this.builds,
      cachedKeys: [...this.memory.keys()],
      totalBytes,
    };
  }
}

export function disposeObject3DResources(root: Object3D): {
  disposedGeometries: number;
  disposedMaterials: number;
  disposedTextures: number;
} {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<MeshStandardMaterial>();
  root.traverse((obj) => {
    if (obj instanceof Mesh) {
      if (obj.geometry instanceof BufferGeometry) {
        geometries.add(obj.geometry);
      }
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) {
        if (mat instanceof MeshStandardMaterial) {
          materials.add(mat);
        }
      }
    }
  });
  for (const geo of geometries) {
    geo.dispose();
  }
  let disposedTextures = 0;
  for (const mat of materials) {
    for (const key of [
      'map',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'emissiveMap',
    ] as const) {
      const tex = mat[key];
      if (tex) {
        tex.dispose();
        disposedTextures += 1;
      }
    }
    mat.dispose();
  }
  return {
    disposedGeometries: geometries.size,
    disposedMaterials: materials.size,
    disposedTextures,
  };
}

let sharedGlbCache: RollingStockGlbCache | null = null;

export function getSharedRollingStockGlbCache(): RollingStockGlbCache {
  if (!sharedGlbCache) {
    sharedGlbCache = new RollingStockGlbCache();
  }
  return sharedGlbCache;
}

export function resetSharedRollingStockGlbCache(): void {
  sharedGlbCache?.clear();
  sharedGlbCache = null;
}
