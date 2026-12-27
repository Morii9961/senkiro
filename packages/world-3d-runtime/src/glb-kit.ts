import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import {
  GLTFLoader,
  type GLTFLoaderPlugin,
  type GLTFParser,
} from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type AssetLedger, fetchBinary } from './asset-ledger.ts';
import { WorldRuntimeError } from './errors.ts';

/** Pictures that several files carry a copy of, by name and size. */
export type ImagePool = Map<string, Promise<THREE.Texture | null>>;

export interface ModelSource {
  /**
   * Loads `path` (below the model base URL) and returns its scene root. Files loaded with the same
   * pool decode and upload each picture once.
   */
  load(path: string, pool?: ImagePool): Promise<THREE.Object3D>;
  dispose(): void;
}

/** Draco-compressed GLB loader with an explicit decoder path and no silent fallback. */
export function createGlbSource(options: {
  readonly baseUrl: string;
  /** Where the resource packs (`p4-*`) are read from when they are not below `baseUrl`. */
  readonly packBaseUrl?: string | undefined;
  readonly dracoDecoderUrl: string;
  readonly fetchFn: typeof fetch;
  readonly ledger: AssetLedger;
  /** Texture anisotropy of every map in the models; 1 when absent. */
  readonly anisotropy?: number;
}): ModelSource {
  const manager = new THREE.LoadingManager();
  manager.onError = (url) => options.ledger.failed('draco', url, null);
  const draco = new DRACOLoader(manager);
  draco.setDecoderPath(options.dracoDecoderUrl);
  draco.setWorkerLimit(4);
  draco.preload();
  const gltf = new GLTFLoader().setDRACOLoader(draco);
  let decoded = false;
  return {
    async load(path, pool) {
      const base = path.startsWith('p4-') ? options.packBaseUrl : undefined;
      const url = `${(base ?? options.baseUrl).replace(/\/+$/, '')}/${path}`;
      const bytes = await fetchBinary(url, options.fetchFn);
      const loader = pool
        ? new GLTFLoader().setDRACOLoader(draco).register((parser) => pooledTextures(parser, pool))
        : gltf;
      const { scene } = await loader.parseAsync(bytes, '');
      if (!decoded) {
        decoded = true;
        options.ledger.succeeded('draco');
      }
      sharpenAtGrazingAngles(scene, options.anisotropy ?? 1);
      return scene;
    },
    dispose() {
      draco.dispose();
    },
  };
}

interface GltfImages {
  readonly textures?: readonly { readonly source?: number; readonly extensions?: unknown }[];
  readonly images?: readonly { readonly name?: string; readonly bufferView?: number }[];
  readonly bufferViews?: readonly { readonly byteLength: number }[];
}

function pooledTextures(parser: GLTFParser, pool: ImagePool): GLTFLoaderPlugin {
  const { textures, images, bufferViews } = parser.json as GltfImages;
  return {
    name: 'senk-pooled-textures',
    loadTexture(index) {
      const { source, extensions } = textures?.[index] ?? {};
      const image = source === undefined ? undefined : images?.[source];
      const view = bufferViews?.[image?.bufferView ?? -1];
      if (source === undefined || extensions || !image?.name || !view) {
        return null;
      }
      const key = `${image.name}|${view.byteLength}`;
      const known = pool.get(key);
      if (known) {
        return known.then((t) => t?.clone() ?? null) as Promise<THREE.Texture>;
      }
      const first = parser.loadTextureImage(index, source, parser.textureLoader);
      pool.set(key, first);
      return first as Promise<THREE.Texture>;
    },
  };
}

/** Brushed steel and paving are mostly seen along their length, where plain mipmaps turn to mush. */
function sharpenAtGrazingAngles(root: THREE.Object3D, anisotropy: number): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) {
      return;
    }
    for (const material of [node.material].flat() as THREE.MeshStandardMaterial[]) {
      for (const map of [material.map, material.normalMap, material.roughnessMap]) {
        if (map) {
          map.anisotropy = anisotropy;
        }
      }
    }
  });
}

export function requireNode(root: THREE.Object3D, name: string, model: string): THREE.Object3D {
  const node = root.getObjectByName(name);
  if (!node) {
    throw new WorldRuntimeError('GLB_CONTRACT', `${model} has no node ${name}.`, name);
  }
  return node;
}

export interface MergedPart {
  readonly materialName: string;
  readonly material: THREE.Material;
  readonly geometry: THREE.BufferGeometry;
}

export interface MergeOptions {
  /** `false` leaves the node and everything below it out. */
  readonly include?: (node: THREE.Object3D) => boolean;
  /** Value of the `aPart` vertex attribute; 0 when absent. */
  readonly partIndex?: (node: THREE.Object3D) => number;
}

/** Work that can pause: every `yield` is a moment to let a frame through. */
export type Steps<T> = Generator<void, T>;

/** Vertices or indices between two pauses, about a millisecond of work. */
const STEP = 1 << 14;

export function finish<T>(steps: Steps<T>): T {
  for (;;) {
    const { done, value } = steps.next();
    if (done) {
      return value;
    }
  }
}

/** Works in slices of `sliceMs()` and leaves the thread to the picture in between. */
export async function inSlices<T>(steps: Steps<T>, sliceMs: () => number): Promise<T> {
  for (;;) {
    const until = performance.now() + sliceMs();
    do {
      const { done, value } = steps.next();
      if (done) {
        return value;
      }
    } while (performance.now() < until);
    await new Promise((resolve) => setTimeout(resolve));
  }
}

/** Bakes a subtree into one geometry per material, in the coordinates of `root`. */
export const mergeByMaterial = (root: THREE.Object3D, options: MergeOptions = {}): MergedPart[] =>
  finish(mergeSteps(root, options));

export function* mergeSteps(root: THREE.Object3D, options: MergeOptions = {}): Steps<MergedPart[]> {
  root.updateWorldMatrix(true, true);
  const toRoot = root.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, { mesh: THREE.Mesh; part: number }[]>();
  const visit = (node: THREE.Object3D, inherited: number): void => {
    if (options.include && !options.include(node)) {
      return;
    }
    const part = options.partIndex?.(node) || inherited;
    if (node instanceof THREE.Mesh) {
      const material = node.material as THREE.Material;
      const bucket = buckets.get(material);
      if (bucket) {
        bucket.push({ mesh: node, part });
      } else {
        buckets.set(material, [{ mesh: node, part }]);
      }
    }
    for (const child of node.children) {
      visit(child, part);
    }
  };
  visit(root, 0);

  const m = new THREE.Matrix4();
  const n = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const merged: MergedPart[] = [];
  for (const [material, items] of buckets) {
    let vertices = 0;
    let indices = 0;
    for (const { mesh } of items) {
      vertices += mesh.geometry.getAttribute('position').count;
      indices += mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count;
    }
    const position = new Float32Array(vertices * 3);
    const normal = new Float32Array(vertices * 3);
    const uv = new Float32Array(vertices * 2);
    const part = new Float32Array(vertices);
    const index = new Uint32Array(indices);
    let vo = 0;
    let io = 0;
    for (const { mesh, part: partValue } of items) {
      const g = mesh.geometry;
      const gp = g.getAttribute('position');
      const gn = g.getAttribute('normal');
      const gt = g.getAttribute('uv');
      m.multiplyMatrices(toRoot, mesh.matrixWorld);
      n.getNormalMatrix(m);
      for (let i = 0; i < gp.count; i += 1) {
        if ((vo + i) % STEP === STEP - 1) {
          yield;
        }
        v.fromBufferAttribute(gp, i)
          .applyMatrix4(m)
          .toArray(position, (vo + i) * 3);
        if (gn) {
          v.fromBufferAttribute(gn, i).applyMatrix3(n).normalize();
          v.toArray(normal, (vo + i) * 3);
        }
        if (gt) {
          uv[(vo + i) * 2] = gt.getX(i);
          uv[(vo + i) * 2 + 1] = gt.getY(i);
        }
        part[vo + i] = partValue;
      }
      const flip = m.determinant() < 0;
      const count = g.index?.count ?? gp.count;
      for (let i = 0; i < count; i += 1) {
        if ((io + i) % (4 * STEP) === 4 * STEP - 1) {
          yield;
        }
        const k = flip ? i - (i % 3) + (2 - (i % 3)) : i;
        index[io + i] = vo + (g.index ? g.index.getX(k) : k);
      }
      vo += gp.count;
      io += count;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    yield;
    geometry.computeBoundingSphere();
    merged.push({ materialName: material.name, material, geometry });
  }
  return merged;
}

/**
 * Joins the parts whose material is nothing but a colour, a metalness and a roughness into one part:
 * those three go into vertex attributes (`color`, `aSurface`). A detailed model with thirty paints
 * then costs one draw. The material reads `aSurface` through `readSurfaceAttribute`.
 */
export function* mergePlainPaints(
  parts: readonly MergedPart[],
  name: string,
  keep: (materialName: string) => boolean,
): Steps<MergedPart[]> {
  const plain = parts.filter(({ material, materialName }) => {
    const m = material as THREE.MeshStandardMaterial & { isMeshPhysicalMaterial?: boolean };
    return (
      m.isMeshStandardMaterial &&
      !m.isMeshPhysicalMaterial &&
      !m.transparent &&
      !m.map &&
      !m.normalMap &&
      !m.roughnessMap &&
      !m.emissiveMap &&
      m.emissive.r + m.emissive.g + m.emissive.b === 0 &&
      !keep(materialName)
    );
  });
  if (plain.length < 2) {
    return [...parts];
  }
  for (const { geometry: g, material } of plain) {
    const m = material as THREE.MeshStandardMaterial;
    const n = g.getAttribute('position').count;
    const color = new Uint8Array(n * 3);
    const surface = new Uint8Array(n * 2);
    const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
    // The square root keeps dark paints apart in eight bits; the shader squares it again.
    const rgb = [m.color.r, m.color.g, m.color.b].map((v) => byte(Math.sqrt(v)));
    const ms = [byte(m.metalness), byte(m.roughness)];
    for (let i = 0; i < n; i += 1) {
      if (i % STEP === STEP - 1) {
        yield;
      }
      color.set(rgb, i * 3);
      surface.set(ms, i * 2);
    }
    g.setAttribute('aPaint', new THREE.BufferAttribute(color, 3, true));
    g.setAttribute('aSurface', new THREE.BufferAttribute(surface, 2, true));
  }
  yield;
  const geometry = mergeGeometries(plain.map((p) => p.geometry));
  if (!geometry) {
    return [...parts];
  }
  yield;
  geometry.computeBoundingSphere();
  for (const p of plain) {
    p.geometry.dispose();
  }
  const material = new THREE.MeshStandardMaterial({ name, side: THREE.DoubleSide });
  return [{ materialName: name, material, geometry }, ...parts.filter((p) => !plain.includes(p))];
}

/** Makes a material take colour, metalness and roughness from the attributes written above. */
export function readSurfaceAttribute(material: THREE.Material): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 aPaint;
attribute vec2 aSurface;
varying vec3 vSenkPaint;
varying vec2 vSenkSurface;`,
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSenkPaint = aPaint * aPaint;\nvSenkSurface = aSurface;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vSenkPaint;\nvarying vec2 vSenkSurface;',
      )
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vSenkPaint;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSenkSurface.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSenkSurface.x;');
  };
  material.customProgramCacheKey = () => `${previousKey}|senk-paint`;
}

/** Frees a loaded template once its parts have been baked; textures stay with their materials. */
export function disposeTemplateGeometry(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
    }
  });
}

/** Tracks the materials of baked parts together with the textures they use. */
export function trackParts(parts: readonly MergedPart[], registry: GpuResourceRegistry): void {
  for (const part of parts) {
    registry.trackObject3D(new THREE.Mesh(part.geometry, part.material));
  }
}

/** Gives back what `trackParts` tracked, once nothing draws the parts any more. */
export function freeParts(parts: readonly MergedPart[], registry: GpuResourceRegistry): void {
  for (const { geometry, material } of parts) {
    registry.untrackAndDisposeGeometry(geometry);
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) {
        registry.untrackAndDisposeTexture(value);
      }
    }
    registry.untrackAndDisposeMaterial(material);
  }
}
