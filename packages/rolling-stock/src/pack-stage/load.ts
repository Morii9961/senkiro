import { type BufferGeometry, type Material, Mesh, type Object3D, Texture } from 'three';
import { DRACO_GLTF_CONFIG, DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { PackFailure, PackFile } from './types.ts';

export class PackLoadError extends Error {
  constructor(
    readonly reason: PackFailure,
    message: string,
  ) {
    super(message);
    this.name = 'PackLoadError';
  }
}

export interface FetchPackOptions {
  readonly signal: AbortSignal;
  readonly onProgress?: (loaded: number, total: number) => void;
  readonly fetch?: typeof fetch;
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string | null> {
  // Browsers offer this only on HTTPS and localhost; the length is checked in any case.
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return null;
  }
  const digest = new Uint8Array(await subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Downloads a pack file and makes sure it is the one the manifest describes. */
export async function fetchPackFile(
  file: PackFile,
  { signal, onProgress, fetch: request = globalThis.fetch }: FetchPackOptions,
): Promise<ArrayBuffer> {
  const failed = (reason: PackFailure, message: string) =>
    new PackLoadError(reason, `${message}: ${file.url}`);
  let response: Response;
  try {
    response = await request(file.url, { signal });
  } catch (error) {
    signal.throwIfAborted();
    throw failed('network', String(error));
  }
  // Single-page hosts answer unknown paths with their start page and status 200.
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    await response.body?.cancel();
    throw failed('missing', `HTTP ${response.status}`);
  }
  const bytes = new Uint8Array(file.bytes);
  let loaded = 0;
  onProgress?.(0, file.bytes);
  try {
    const reader = response.body?.getReader();
    for (;;) {
      const part = await reader?.read();
      if (!part || part.done) {
        break;
      }
      if (loaded + part.value.length > file.bytes) {
        await reader?.cancel();
        throw failed('checksum', `More than ${file.bytes} bytes`);
      }
      bytes.set(part.value, loaded);
      loaded += part.value.length;
      onProgress?.(loaded, file.bytes);
    }
  } catch (error) {
    signal.throwIfAborted();
    throw error instanceof PackLoadError ? error : failed('network', String(error));
  }
  if (loaded !== file.bytes) {
    throw failed('checksum', `${loaded} instead of ${file.bytes} bytes`);
  }
  const digest = await sha256Hex(bytes);
  signal.throwIfAborted();
  if (digest !== null && digest !== file.sha256) {
    throw failed('checksum', `SHA-256 is ${digest}`);
  }
  return bytes.buffer;
}

export interface ModelDecoder {
  decode(bytes: ArrayBuffer): Promise<Object3D>;
  dispose(): void;
}

export function createModelDecoder(): ModelDecoder {
  const draco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG).setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  return {
    decode: async (bytes) => (await loader.parseAsync(bytes, '')).scene,
    dispose: () => draco.dispose(),
  };
}

export function modelTextures(root: Object3D): Set<Texture> {
  const textures = new Set<Texture>();
  for (const material of modelMaterials(root)) {
    for (const value of Object.values(material)) {
      if (value instanceof Texture) {
        textures.add(value);
      }
    }
  }
  return textures;
}

function modelMaterials(root: Object3D): Set<Material> {
  const materials = new Set<Material>();
  root.traverse((node) => {
    if (node instanceof Mesh) {
      for (const material of [node.material].flat() as Material[]) {
        materials.add(material);
      }
    }
  });
  return materials;
}

/** Gives back everything a loaded car holds on the graphics card, decoded pictures included. */
export function releaseModel(root: Object3D): void {
  const geometries = new Set<BufferGeometry>();
  root.traverse((node) => {
    if (node instanceof Mesh) {
      geometries.add(node.geometry as BufferGeometry);
    }
  });
  for (const texture of modelTextures(root)) {
    texture.dispose();
    const picture: unknown = texture.source.data;
    if (typeof ImageBitmap !== 'undefined' && picture instanceof ImageBitmap) {
      picture.close();
    }
  }
  for (const material of modelMaterials(root)) {
    material.dispose();
  }
  for (const geometry of geometries) {
    geometry.dispose();
  }
  root.removeFromParent();
}

export function countTriangles(root: Object3D): number {
  let triangles = 0;
  root.traverse((node) => {
    if (node instanceof Mesh) {
      const geometry = node.geometry as BufferGeometry;
      triangles += (geometry.index?.count ?? geometry.getAttribute('position')?.count ?? 0) / 3;
    }
  });
  return Math.round(triangles);
}
