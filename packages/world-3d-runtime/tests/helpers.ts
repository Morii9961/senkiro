import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { InProcessTileDecoder } from '@senkiro/city-3d-compiler/streaming';
import { getBuiltinCityPack } from '@senkiro/city-3d-core';
import {
  createNodeFsAssetReader,
  nodeSha256,
  WORLD_3D_ASSETS_DIR,
} from '@senkiro/world-3d-assets/node';
import {
  DualHeightLamplightMap,
  type GpuResourceRegistry,
  loadRealWorldPbrLibrary,
  PhysicalAtmosphereAndHdriRig,
  type RealWorldPbrLibrary,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import type { ModelSource } from '../src/glb-kit.ts';
import { parseRailAlignment, type RailAlignment } from '../src/rail-alignment.ts';
import { TRAIN_LINE_POINTS, type WorldLightingContext } from '../src/world-lighting.ts';
import { WorldScene } from '../src/world-scene.ts';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export const PACKS = here('../../city-3d-compiler/packs/');
export const GLB = here('../../rail-3d-assets/assets/glb/');
export const CITY = getBuiltinCityPack('tokyo-yamanote-west');
/** Cities, stations and trains kept outside Git. Tests that need them are skipped without them. */
export const PACKS_DIR = process.env.SENKIRO_PACKS_DIR ?? 'E:/Workteree/SENKIRO-packs';
export const packsInstalled = (...paths: readonly string[]): boolean =>
  paths.every((p) => existsSync(resolve(PACKS_DIR, p)));

export const rawAlignment = (id = 'tokyo-yamanote-west'): unknown =>
  JSON.parse(readFileSync(here(`../rail-alignments/${id}.json`), 'utf8'));
export const alignment = (): RailAlignment => parseRailAlignment(rawAlignment(), CITY);

/** `fetch` over the repository's own files; anything else is a real 404. */
export const diskFetch: typeof fetch = async (input) => {
  const path = decodeURIComponent(new URL(String(input)).pathname).replace(/^\/packs\//, '');
  try {
    const root = path.startsWith(`${CITY.cityId}/`) ? PACKS : PACKS_DIR;
    return new Response(await readFile(resolve(root, path)));
  } catch {
    return new Response('missing', { status: 404 });
  }
};
export const PACK_URL = 'http://disk.test/packs/tokyo-yamanote-west';
export const diskDecoder = () => new InProcessTileDecoder(diskFetch as never);

let library: Promise<RealWorldPbrLibrary> | null = null;
/** Real manifest, hashes and HDRIs; texel decoding is covered by the renderer's own tests. */
export function pbrLibrary(): Promise<RealWorldPbrLibrary> {
  library ??= loadRealWorldPbrLibrary({
    read: createNodeFsAssetReader(WORLD_3D_ASSETS_DIR),
    sha256: nodeSha256,
    decodeJpeg: async (_bytes, w, h) => new Uint8Array(w * h * 4).fill(128),
  });
  return library;
}

interface GltfJson {
  scenes: { nodes: number[] }[];
  nodes: {
    name: string;
    children?: number[];
    mesh?: number;
    translation?: [number, number, number];
    rotation?: [number, number, number, number];
    scale?: [number, number, number];
  }[];
  meshes: { primitives: { attributes: { POSITION: number }; material: number }[] }[];
  materials: { name: string }[];
  accessors: { min: number[]; max: number[] }[];
}

/**
 * The real node tree, transforms, bounds and material names of a GLB, with a box for every mesh:
 * Node has no worker for the Draco decoder. Geometry itself is checked in the browser.
 */
export class GlbSkeletonSource implements ModelSource {
  readonly loaded: string[] = [];
  readonly #hide: ReadonlySet<string>;

  constructor(options: { readonly without?: readonly string[] } = {}) {
    this.#hide = new Set(options.without ?? []);
  }

  async load(path: string): Promise<THREE.Object3D> {
    this.loaded.push(path);
    const bytes = await readFile(resolve(path.startsWith('p4-') ? PACKS_DIR : GLB, path));
    const length = bytes.readUInt32LE(12);
    const json = JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')) as GltfJson;
    const materials = json.materials.map((m) => new THREE.MeshStandardMaterial({ name: m.name }));
    const build = (i: number): THREE.Object3D => {
      const n = json.nodes[i] as GltfJson['nodes'][number];
      const object = new THREE.Group();
      object.name = this.#hide.has(n.name) ? `hidden-${n.name}` : n.name;
      object.position.set(...(n.translation ?? [0, 0, 0]));
      object.quaternion.set(...(n.rotation ?? [0, 0, 0, 1]));
      object.scale.set(...(n.scale ?? [1, 1, 1]));
      for (const p of n.mesh === undefined ? [] : (json.meshes[n.mesh]?.primitives ?? [])) {
        const a = json.accessors[p.attributes.POSITION] as GltfJson['accessors'][number];
        const [min, max] = [a.min, a.max].map((v) => new THREE.Vector3().fromArray(v)) as [
          THREE.Vector3,
          THREE.Vector3,
        ];
        const size = max.clone().sub(min);
        const g = new THREE.BoxGeometry(size.x, size.y, size.z);
        g.translate(...min.add(max).multiplyScalar(0.5).toArray());
        object.add(new THREE.Mesh(g, materials[p.material]));
      }
      for (const c of n.children ?? []) {
        object.add(build(c));
      }
      return object;
    };
    const root = new THREE.Group();
    for (const i of json.scenes[0]?.nodes ?? []) {
      root.add(build(i));
    }
    return root;
  }

  dispose(): void {}
}

/** Canvas that accepts every 2D call; what is drawn is checked in the browser. */
export function stubDocument(): { createElement: () => unknown } {
  const context = new Proxy({} as Record<string, unknown>, {
    get: (t, k) =>
      k in t
        ? t[k as string]
        : k === 'measureText'
          ? () => ({ width: 10 })
          : k === 'getImageData' || k === 'createImageData'
            ? (_x: number, _y: number, w: number, h: number) => ({
                data: new Uint8ClampedArray(w * h * 4),
              })
            : () => ({ addColorStop: () => undefined }),
    set: (t, k, v) => {
      t[k as string] = v;
      return true;
    },
  });
  return { createElement: () => ({ width: 1, height: 1, getContext: () => context }) };
}

export async function buildWorld(
  registry: GpuResourceRegistry,
  models: ModelSource = new GlbSkeletonSource(),
  nearM = 700,
  /** Name of the alignment; the city is the one it was made for. */
  corridor: string = CITY.cityId,
  reverse = false,
): Promise<{ world: WorldScene; free: () => void }> {
  const lib = await pbrLibrary();
  const rig = new PhysicalAtmosphereAndHdriRig({ library: lib, registry });
  const lamps = new DualHeightLamplightMap({ resolution: 64 }, registry);
  const cube = registry.trackTexture(new THREE.CubeTexture());
  const lighting: WorldLightingContext = {
    lamplight: lamps.uniforms,
    aerial: rig.aerialUniforms,
    giTint: { value: new THREE.Color(1, 1, 1) },
    stationCube: { value: cube },
    stationWeight: { value: 0 },
    night: { value: 0 },
    stationCentre: { value: new THREE.Vector3() },
    trainLine: { value: Array.from({ length: TRAIN_LINE_POINTS }, () => new THREE.Vector3()) },
  };
  const raw = rawAlignment(corridor);
  const config = getBuiltinCityPack((raw as { cityId: string }).cityId);
  const parsed = parseRailAlignment(raw, config);
  const world = await WorldScene.load({
    config,
    packUrl: `http://disk.test/packs/${config.cityId}`,
    alignment: reverse ? { ...parsed, tracks: [...parsed.tracks].reverse() } : parsed,
    library: lib,
    registry,
    models,
    decoder: diskDecoder(),
    fetchFn: diskFetch,
    lighting,
    rings: { nearM, midM: nearM, farM: nearM, hysteresis: 1.1 },
    anisotropy: 1,
  });
  return {
    world,
    free: () => {
      world.dispose();
      rig.dispose();
      lamps.dispose();
      registry.disposeAll();
    },
  };
}
