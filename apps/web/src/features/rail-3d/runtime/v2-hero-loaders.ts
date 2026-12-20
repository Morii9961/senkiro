/**
 * P3.5-3D-V2-W3-S2 · Lazy GLB runtime for the Tokyo V2 viewport: W2-S1 / W2-S2 hero dioramas,
 * W2-S3 shared platform fixtures and the E235-0 / E233-0 / N700S sandbox consists.
 *
 * Imported ONLY from `TokyoV2SandboxViewport.tsx` inside the lazy `rail-3d` chunk — never from the
 * entry shell. The eager `?url` glob keeps every GLB URL string inside this lazy chunk, and the
 * frozen hero paths (`v2-hero-shinjuku/shinjuku-hero.glb`, `v2-hero-shibuya/shibuya-hero.glb`) are
 * discovered automatically the moment W2-S1 / W2-S2 merge them: zero code changes.
 *
 * One `GLTFLoader` + `DRACOLoader` pair per runtime; `dispose()` releases the Draco worker pool.
 * Headless runs (unit tests, no WebGL renderer) stay inert: no fetches, proxies kept.
 */
import {
  createV2HeroDioramaLoader,
  createV2SharedFixtureProvider,
  type HeroDioramaLoader,
  loadV2FleetConsistTemplates,
  type SandboxFleetSeries,
  type SharedFixtureProvider,
  type V2GlbLoadFn,
} from '@senkiro/rail-3d-scene/v2-engine';
import * as THREE from 'three';
import dracoDecoderJsUrl from 'three/examples/jsm/libs/draco/gltf/draco_decoder.js?url';
import dracoDecoderWasmUrl from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWasmWrapperUrl from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url';

const DRACO_VIRTUAL_PREFIX = '/__senkiro_draco_v2__/';
/** Keep the decode pool small: fixtures are tiny and the main thread already runs the scene. */
const DRACO_WORKER_LIMIT = 2;

/** Eager URL map of every GLB under `packages/rail-3d-assets/assets/glb/` (lazy chunk only). */
const GLB_URLS = import.meta.glob<string>(
  '../../../../../../packages/rail-3d-assets/assets/glb/**/*.glb',
  { eager: true, query: '?url', import: 'default' },
);

/** Vite URL of a package-relative GLB path (`assets/glb/...`), or `null` when not in the graph. */
export function resolveV2GlbUrl(
  glbPath: string,
  urls: Readonly<Record<string, string>> = GLB_URLS,
): string | null {
  const normalized = glbPath.replace(/\\/g, '/').replace(/^\/+/, '');
  for (const [globKey, url] of Object.entries(urls)) {
    if (globKey.replace(/\\/g, '/').endsWith(`/${normalized}`)) {
      return url;
    }
  }
  return null;
}

export interface GltfLoaderLike {
  loadAsync(url: string): Promise<{ readonly scene: THREE.Object3D }>;
  /** Releases the Draco worker pool. */
  dispose(): void;
}

export type GltfLoaderFactory = () => Promise<GltfLoaderLike>;

function createDracoLoadingManager(): THREE.LoadingManager {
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

/** Default factory: three.js GLTFLoader + DRACOLoader, imported on first use. */
export const createDracoGltfLoader: GltfLoaderFactory = async () => {
  const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/loaders/DRACOLoader.js'),
  ]);
  const manager = createDracoLoadingManager();
  const draco = new DRACOLoader(manager);
  draco.setDecoderPath(DRACO_VIRTUAL_PREFIX);
  draco.setWorkerLimit(DRACO_WORKER_LIMIT);
  const gltf = new GLTFLoader(manager);
  gltf.setDRACOLoader(draco);
  return {
    loadAsync: (url) => gltf.loadAsync(url),
    dispose: () => draco.dispose(),
  };
};

export interface V2HeroRuntimeStats {
  readonly requested: number;
  readonly loaded: number;
  readonly missing: number;
  readonly failed: number;
  readonly decoderStarted: boolean;
  readonly disposed: boolean;
}

export interface V2HeroRuntime {
  readonly inert: boolean;
  readonly loadGlb: V2GlbLoadFn;
  readonly heroDioramaLoader: HeroDioramaLoader;
  /** `null` when inert (headless): the engine keeps its built-in schematic fixtures. */
  readonly sharedFixtureProvider: SharedFixtureProvider | null;
  isGlbAvailable(glbPath: string): boolean;
  /** Load the sandbox consist templates; every series resolves to `null` when inert/missing. */
  loadFleetTemplates(
    signal: AbortSignal,
  ): Promise<Readonly<Record<SandboxFleetSeries, THREE.Object3D | null>>>;
  getStats(): V2HeroRuntimeStats;
  /** Abort pending loads and release the Draco worker pool. Idempotent. */
  dispose(): void;
}

export interface V2HeroRuntimeOptions {
  /** Headless engine (no renderer): make the runtime inert. */
  readonly headless?: boolean;
  readonly loaderFactory?: GltfLoaderFactory;
  readonly glbUrls?: Readonly<Record<string, string>>;
}

const EMPTY_FLEET: Readonly<Record<SandboxFleetSeries, THREE.Object3D | null>> = Object.freeze({
  'E235-0': null,
  'E233-0': null,
  N700S: null,
});

function disposeDetachedScene(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    mesh.geometry?.dispose();
    const materials = mesh.material
      ? Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]
      : [];
    for (const material of materials) {
      material.dispose();
    }
  });
}

/** Build the V2 GLB runtime handed to `createTokyoV2SceneEngine` / its setters. */
export function createV2HeroRuntime(options: V2HeroRuntimeOptions = {}): V2HeroRuntime {
  const inert = options.headless === true;
  const urls = options.glbUrls ?? GLB_URLS;
  const factory = options.loaderFactory ?? createDracoGltfLoader;
  const lifetime = new AbortController();
  let loaderPromise: Promise<GltfLoaderLike> | null = null;
  let disposed = false;
  let requested = 0;
  let loaded = 0;
  let missing = 0;
  let failed = 0;

  const isGlbAvailable = (glbPath: string): boolean =>
    !inert && resolveV2GlbUrl(glbPath, urls) !== null;

  const getLoader = (): Promise<GltfLoaderLike> => {
    if (disposed) {
      return Promise.reject(new Error('V2 GLB runtime disposed'));
    }
    loaderPromise ??= factory().then((loader) => {
      if (disposed) {
        loader.dispose();
        throw new Error('V2 GLB runtime disposed');
      }
      return loader;
    });
    return loaderPromise;
  };

  const loadGlb: V2GlbLoadFn = async (glbPath, signal) => {
    if (inert || disposed || signal.aborted || lifetime.signal.aborted) {
      return null;
    }
    const url = resolveV2GlbUrl(glbPath, urls);
    requested += 1;
    if (url === null) {
      missing += 1;
      return null;
    }
    try {
      const loader = await getLoader();
      const gltf = await loader.loadAsync(url);
      if (disposed || signal.aborted || lifetime.signal.aborted) {
        disposeDetachedScene(gltf.scene);
        return null;
      }
      loaded += 1;
      return gltf.scene;
    } catch (error) {
      failed += 1;
      throw error;
    }
  };

  const heroDioramaLoader = createV2HeroDioramaLoader({ loadGlb, isGlbAvailable });
  const sharedFixtureProvider = inert ? null : createV2SharedFixtureProvider({ loadGlb });

  return {
    inert,
    loadGlb,
    heroDioramaLoader,
    sharedFixtureProvider,
    isGlbAvailable,
    loadFleetTemplates(signal) {
      if (inert || disposed) {
        return Promise.resolve(EMPTY_FLEET);
      }
      return loadV2FleetConsistTemplates(loadGlb, signal);
    },
    getStats: () => ({
      requested,
      loaded,
      missing,
      failed,
      decoderStarted: loaderPromise !== null,
      disposed,
    }),
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      lifetime.abort();
      const pending = loaderPromise;
      loaderPromise = null;
      if (pending) {
        void pending.then(
          (loader) => loader.dispose(),
          () => {},
        );
      }
    },
  };
}
