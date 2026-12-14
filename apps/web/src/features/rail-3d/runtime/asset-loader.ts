/**
 * Dynamic Vite `?url` loader for W1-S3 E235 and W1-S4 (incl. R1) corridor-hero Draco GLBs.
 *
 * Strictly imported inside the lazy `rail-3d` chunk — never statically bundled into the shell.
 * Resolves asset paths dynamically via `resolveDynamicAssetCatalog()` so future R1 GLB updates
 * take effect with zero code changes.
 */
import { e235Assets } from '@senkiro/rail-3d-assets';
import {
  type CorridorHeroKey,
  type E235TemplateSet,
  type LazyGlbLoadOptions,
  resolveDynamicAssetCatalog,
} from '@senkiro/rail-3d-scene';
import * as THREE from 'three';
import dracoDecoderJsUrl from 'three/examples/jsm/libs/draco/gltf/draco_decoder.js?url';
import dracoDecoderWasmUrl from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWasmWrapperUrl from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url';

const DRACO_VIRTUAL_PREFIX = '/__senkiro_draco__/';

/**
 * Eager URL map (strictly inside this lazy `rail-3d` chunk) of every GLB under
 * `packages/rail-3d-assets/assets/glb/`. Using `eager: true` with `query: '?url'` keeps
 * all 24 URL strings inside the lazy chunk instead of bloating the entry chunk's Vite
 * preload table (`__vite__mapDeps`).
 */
const GLB_URLS = import.meta.glob<string>(
  '../../../../../../packages/rail-3d-assets/assets/glb/**/*.glb',
  { eager: true, query: '?url', import: 'default' },
);

function resolveGlbUrlSync(glbPath: string): string {
  const normalized = glbPath.replace(/\\/g, '/').replace(/^\/+/, '');
  for (const [globKey, url] of Object.entries(GLB_URLS)) {
    if (globKey.replace(/\\/g, '/').endsWith(`/${normalized}`)) {
      return url;
    }
  }
  throw new Error(`HTTP 404 Not Found: ${glbPath}`);
}

function createManagedLoadingManager(): THREE.LoadingManager {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (url.endsWith('draco_wasm_wrapper.js')) {
      return dracoWasmWrapperUrl;
    }
    if (url.endsWith('draco_decoder.wasm')) {
      return dracoDecoderWasmUrl;
    }
    if (url.endsWith('draco_decoder.js')) {
      return dracoDecoderJsUrl;
    }
    return url;
  });
  return manager;
}

function deduplicateMaterials(
  obj: THREE.Object3D,
  sharedMaterials: Map<string, THREE.Material>,
): void {
  obj.traverse((child) => {
    const mesh = child as Partial<THREE.Mesh>;
    if (!mesh.material) {
      return;
    }
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => {
        const existing = m.name ? sharedMaterials.get(m.name) : undefined;
        if (existing) {
          m.dispose();
          return existing;
        }
        if (m.name) {
          sharedMaterials.set(m.name, m);
        }
        return m;
      });
    } else {
      const m = mesh.material;
      const existing = m.name ? sharedMaterials.get(m.name) : undefined;
      if (existing) {
        m.dispose();
        mesh.material = existing;
      } else if (m.name) {
        sharedMaterials.set(m.name, m);
      }
    }
  });
}

export interface CorridorGlbLoadOptions extends LazyGlbLoadOptions {
  /** Releases the underlying Draco WASM worker pool after loading completes or on unmount. */
  disposeLoader(): void;
}

/**
 * Creates `LazyGlbLoadOptions` backed by Vite's dynamic asset graph + Three.js Draco decoder.
 * Any missing/404 GLB throws cleanly so `engine.loadGlbAssetsAsync` emits `asset_load_degraded`
 * and keeps parametric E235 / procedural hero proxies active.
 */
export function createCorridorGlbLoadOptions(
  options: { readonly simulateMissingModel?: boolean } = {},
): CorridorGlbLoadOptions {
  const catalog = resolveDynamicAssetCatalog('');
  const heroPathByKey = new Map<CorridorHeroKey, string>();
  for (const entry of catalog.corridorHero) {
    heroPathByKey.set(entry.key as CorridorHeroKey, entry.glbPath);
  }

  let loaderDisposed = false;
  let sharedGltfLoaderPromise: Promise<{
    loadAsync: (url: string) => Promise<{ scene: THREE.Group; scenes: THREE.Group[] }>;
    dispose: () => void;
  }> | null = null;

  const getLoader = () => {
    if (loaderDisposed) {
      return Promise.reject(new Error('GLB loader disposed'));
    }
    if (!sharedGltfLoaderPromise) {
      sharedGltfLoaderPromise = Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
      ]).then(([{ GLTFLoader }, { DRACOLoader }]) => {
        const manager = createManagedLoadingManager();
        const dracoLoader = new DRACOLoader(manager);
        dracoLoader.setDecoderPath(DRACO_VIRTUAL_PREFIX);
        const gltfLoader = new GLTFLoader(manager);
        gltfLoader.setDRACOLoader(dracoLoader);
        if (loaderDisposed) {
          dracoLoader.dispose();
          throw new Error('GLB loader disposed');
        }
        return {
          loadAsync: (url: string) => gltfLoader.loadAsync(url),
          dispose: () => dracoLoader.dispose(),
        };
      });
    }
    return sharedGltfLoaderPromise;
  };

  const disposeLoader = () => {
    if (loaderDisposed) {
      return;
    }
    loaderDisposed = true;
    const pending = sharedGltfLoaderPromise;
    sharedGltfLoaderPromise = null;
    if (pending) {
      void pending.then(
        (loader) => {
          loader.dispose();
        },
        () => {},
      );
    }
  };

  return {
    baseUrl: '',
    dracoDecoderPath: DRACO_VIRTUAL_PREFIX,
    loadE235: true,
    loadCorridorHeroes: true,
    disposeLoader,
    loadE235TemplatesAsync: async (): Promise<E235TemplateSet> => {
      if (options.simulateMissingModel) {
        throw new Error('HTTP 404 Not Found: simulated missing e235-lead-lod0.glb');
      }
      const loader = await getLoader();
      const [lead0Url, lead1Url, mid0Url, mid1Url, lod2Url, cabinUrl] = [
        resolveGlbUrlSync(e235Assets.leadLod0.glbPath),
        resolveGlbUrlSync(e235Assets.leadLod1.glbPath),
        resolveGlbUrlSync(e235Assets.midLod0.glbPath),
        resolveGlbUrlSync(e235Assets.midLod1.glbPath),
        resolveGlbUrlSync(e235Assets.consistLod2.glbPath),
        resolveGlbUrlSync(e235Assets.cabinBay.glbPath),
      ];
      const [lead0, lead1, mid0, mid1, lod2, cabin] = await Promise.all([
        loader.loadAsync(lead0Url),
        loader.loadAsync(lead1Url),
        loader.loadAsync(mid0Url),
        loader.loadAsync(mid1Url),
        loader.loadAsync(lod2Url),
        loader.loadAsync(cabinUrl),
      ]);

      const sharedMaterials = new Map<string, THREE.Material>();
      const extractCar10Side = (scenes: THREE.Group[]): THREE.Object3D | null => {
        const scene1 = scenes[1];
        return scene1 ? (scene1.getObjectByName('side_car10') ?? null) : null;
      };
      const mid0Car10 = extractCar10Side(mid0.scenes);
      const mid1Car10 = extractCar10Side(mid1.scenes);

      for (const root of [
        lead0.scene,
        lead1.scene,
        mid0.scene,
        mid1.scene,
        lod2.scene,
        cabin.scene,
      ]) {
        deduplicateMaterials(root, sharedMaterials);
      }
      if (mid0Car10) {
        deduplicateMaterials(mid0Car10, sharedMaterials);
      }
      if (mid1Car10) {
        deduplicateMaterials(mid1Car10, sharedMaterials);
      }

      return {
        sourceKind: 'glb_draco',
        leadLod0: lead0.scene,
        leadLod1: lead1.scene,
        midLod0: mid0.scene,
        midLod0Car10Side: mid0Car10,
        midLod1: mid1.scene,
        midLod1Car10Side: mid1Car10,
        consistLod2: lod2.scene,
        cabinBay: cabin.scene,
      };
    },
    loadHeroGlbAsync: async (_url: string, key: CorridorHeroKey): Promise<THREE.Object3D> => {
      if (options.simulateMissingModel) {
        throw new Error(`HTTP 404 Not Found: simulated missing hero ${key}.glb`);
      }
      const glbPath = heroPathByKey.get(key);
      if (!glbPath) {
        throw new Error(`HTTP 404 Not Found: unknown hero key ${key}`);
      }
      const resolvedUrl = resolveGlbUrlSync(glbPath);
      const loader = await getLoader();
      const gltf = await loader.loadAsync(resolvedUrl);
      return gltf.scene;
    },
  };
}
