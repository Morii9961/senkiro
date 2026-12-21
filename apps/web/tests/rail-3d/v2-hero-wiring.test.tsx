import { v2AllSharedFleetAssets } from '@senkiro/rail-3d-assets/v2-shared';
import {
  type HeroDioramaLoader,
  type SharedFixtureProvider,
  V2_FLEET_CONSIST_GLB_PATHS,
  V2_HERO_DIORAMA_SPECS,
} from '@senkiro/rail-3d-scene/v2-engine';
import { cleanup, render, waitFor } from '@testing-library/react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRail3dStore } from '../../src/features/rail-3d/rail-3d-store.ts';
import * as heroLoaders from '../../src/features/rail-3d/runtime/v2-hero-loaders.ts';
import {
  createDracoGltfLoader,
  createV2HeroRuntime,
  type GltfLoaderLike,
  resolveV2GlbUrl,
  type V2HeroRuntime,
} from '../../src/features/rail-3d/runtime/v2-hero-loaders.ts';
import { TokyoV2SandboxViewport } from '../../src/features/rail-3d/TokyoV2SandboxViewport.tsx';

vi.mock('../../src/features/rail-3d/runtime/v2-sandbox-runtime.ts', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../src/features/rail-3d/runtime/v2-sandbox-runtime.ts')
    >();
  return {
    ...actual,
    readLocalTokyoRiddenSegments: vi.fn(async () => ({
      rides: [],
      source: 'unavailable' as const,
      persistenceMode: null,
    })),
  };
});

/** Synthetic consist with `car_1 … car_N` (counts match the sandbox services). */
function consist(carCount: number, pitch: number): THREE.Group {
  const root = new THREE.Group();
  for (let k = 0; k < carCount; k += 1) {
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(pitch - 0.5, 3.8, 2.9),
      new THREE.MeshStandardMaterial(),
    );
    car.name = `car_${k + 1}`;
    car.position.x = ((carCount - 1) / 2 - k) * pitch;
    root.add(car);
  }
  return root;
}

const CONSIST_BY_PATH: Readonly<Record<string, () => THREE.Group>> = {
  [V2_FLEET_CONSIST_GLB_PATHS['E235-0']]: () => consist(11, 20),
  [V2_FLEET_CONSIST_GLB_PATHS['E233-0']]: () => consist(10, 20),
  [V2_FLEET_CONSIST_GLB_PATHS.N700S]: () => consist(16, 25),
};

function fakeUrls(paths: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    paths.map((p) => [`../../../../../../packages/rail-3d-assets/${p}`, `/assets/${p}`]),
  );
}

function fakeLoader(): GltfLoaderLike & { readonly disposeSpy: ReturnType<typeof vi.fn> } {
  const disposeSpy = vi.fn();
  return {
    disposeSpy,
    loadAsync: vi.fn(async (url: string) => {
      const path = url.replace(/^\/assets\//, '');
      const make = CONSIST_BY_PATH[path];
      if (!make) {
        throw new Error(`HTTP 404 Not Found: ${url}`);
      }
      return { scene: make() };
    }),
    dispose: disposeSpy,
  };
}

describe('P3.5-3D-V2-W3-S2 · v2-hero-loaders runtime', () => {
  it('resolves every merged W2-S3 GLB and auto-discovers both merged hero GLBs through the lazy glob', () => {
    for (const asset of Object.values(v2AllSharedFleetAssets)) {
      expect(resolveV2GlbUrl(asset.glbPath), asset.glbPath).not.toBeNull();
    }
    expect(resolveV2GlbUrl(V2_FLEET_CONSIST_GLB_PATHS['E235-0'])).not.toBeNull();
    expect(resolveV2GlbUrl(V2_HERO_DIORAMA_SPECS.shinjuku.glbPath)).not.toBeNull();
    expect(resolveV2GlbUrl(V2_HERO_DIORAMA_SPECS.shibuya.glbPath)).not.toBeNull();
    const runtime = createV2HeroRuntime();
    expect(runtime.heroDioramaLoader.supports('shinjuku')).toBe(true);
    expect(runtime.heroDioramaLoader.supports('shibuya')).toBe(true);
    runtime.dispose();
  });

  it('honestly falls back to unsupported when glbUrls is empty and supports partial hero availability', () => {
    const emptyRuntime = createV2HeroRuntime({ glbUrls: {} });
    expect(emptyRuntime.heroDioramaLoader.supports('shinjuku')).toBe(false);
    expect(emptyRuntime.heroDioramaLoader.supports('shibuya')).toBe(false);
    emptyRuntime.dispose();

    const partialRuntime = createV2HeroRuntime({
      glbUrls: fakeUrls([V2_HERO_DIORAMA_SPECS.shinjuku.glbPath]),
    });
    expect(partialRuntime.heroDioramaLoader.supports('shinjuku')).toBe(true);
    expect(partialRuntime.heroDioramaLoader.supports('shibuya')).toBe(false);
    partialRuntime.dispose();
  });

  it('stays inert when headless: no loader, no fixtures, proxy fleet', async () => {
    const factory = vi.fn(async () => fakeLoader());
    const runtime = createV2HeroRuntime({ headless: true, loaderFactory: factory });
    expect(runtime.inert).toBe(true);
    expect(runtime.sharedFixtureProvider).toBeNull();
    expect(runtime.heroDioramaLoader.supports('shinjuku')).toBe(false);
    await expect(
      runtime.loadGlb(V2_FLEET_CONSIST_GLB_PATHS.N700S, new AbortController().signal),
    ).resolves.toBeNull();
    await expect(runtime.loadFleetTemplates(new AbortController().signal)).resolves.toEqual({
      'E235-0': null,
      'E233-0': null,
      N700S: null,
    });
    expect(factory).not.toHaveBeenCalled();
    runtime.dispose();
  });

  it('loads fleet templates through one Draco loader and releases the worker pool on dispose', async () => {
    const loader = fakeLoader();
    const factory = vi.fn(async () => loader);
    const runtime = createV2HeroRuntime({
      loaderFactory: factory,
      glbUrls: fakeUrls(Object.values(V2_FLEET_CONSIST_GLB_PATHS)),
    });
    const templates = await runtime.loadFleetTemplates(new AbortController().signal);
    expect(Object.values(templates).every((t) => t instanceof THREE.Object3D)).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(runtime.getStats()).toMatchObject({
      requested: 3,
      loaded: 3,
      missing: 0,
      failed: 0,
      decoderStarted: true,
    });
    await expect(
      runtime.loadGlb('assets/glb/v2-shared/not-there.glb', new AbortController().signal),
    ).resolves.toBeNull();
    expect(runtime.getStats().missing).toBe(1);

    runtime.dispose();
    runtime.dispose();
    await waitFor(() => expect(loader.disposeSpy).toHaveBeenCalledTimes(1));
    expect(runtime.getStats().disposed).toBe(true);
    await expect(
      runtime.loadGlb(V2_FLEET_CONSIST_GLB_PATHS.N700S, new AbortController().signal),
    ).resolves.toBeNull();
  });

  it('builds the default GLTF + Draco loader lazily and disposes it cleanly', async () => {
    const loader = await createDracoGltfLoader();
    expect(typeof loader.loadAsync).toBe('function');
    expect(() => loader.dispose()).not.toThrow();
  });
});

describe('P3.5-3D-V2-W3-S2 · TokyoV2SandboxViewport hero wiring', () => {
  beforeEach(() => {
    Reflect.set(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__', true);
    useRail3dStore.getState().reset();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
      (cb) => window.setTimeout(() => cb(performance.now()), 16) as unknown as number,
    );
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => window.clearTimeout(id));
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__');
    vi.restoreAllMocks();
  });

  const renderViewport = (view: 'sandbox' | 'diorama_shinjuku', lang: 'zh-CN' | 'en' = 'zh-CN') =>
    render(
      <TokyoV2SandboxViewport
        view={view}
        lang={lang}
        theme="light"
        onSwitchToCorridor={() => {}}
        onSwitchV2View={() => {}}
        onExitToAtlas={() => {}}
        onEnterShinjukuStation={() => {}}
        onOpenShinjukuFallback={() => {}}
      />,
    );

  it('creates an inert headless runtime, keeps proxies + plateau_base_only and disposes it on unmount', {
    timeout: 30_000,
  }, async () => {
    let created: V2HeroRuntime | null = null;
    const real = heroLoaders.createV2HeroRuntime;
    const spy = vi.spyOn(heroLoaders, 'createV2HeroRuntime').mockImplementation((options) => {
      created = real(options);
      vi.spyOn(created, 'dispose');
      return created;
    });
    const { unmount } = renderViewport('diorama_shinjuku');
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ headless: true }), { timeout: 20_000 });
    const viewport = document.querySelector('[data-rail-3d-viewport]') as HTMLElement;
    expect(viewport.getAttribute('data-hero-state')).toBe('plateau_base_only');
    expect(viewport.getAttribute('data-rail-3d-fleet')).toBe('proxy');
    expect(document.querySelector('[data-rail-3d-hero-notice="plateau_base_only"]')).not.toBeNull();
    unmount();
    expect((created as V2HeroRuntime | null)?.dispose).toHaveBeenCalledTimes(1);
  });

  it('swaps in GLB consists, live fixtures and a mounted hero with an honest anchored notice', {
    timeout: 30_000,
  }, async () => {
    const heroDispose = vi.fn();
    const fixturesDispose = vi.fn();
    const runtimeDispose = vi.fn();
    const heroDioramaLoader: HeroDioramaLoader = {
      id: 'test-hero',
      supports: (id) => id === 'shinjuku',
      load: async ({ dioramaId }) => ({
        dioramaId,
        root: new THREE.Group(),
        label: 'test hero',
        dispose: heroDispose,
      }),
    };
    const sharedFixtureProvider: SharedFixtureProvider = {
      id: 'test-fixtures',
      mount: () => ({ root: new THREE.Group(), fixtureCount: 7, dispose: fixturesDispose }),
    };
    vi.spyOn(heroLoaders, 'createV2HeroRuntime').mockImplementation(() => ({
      inert: false,
      loadGlb: async () => null,
      heroDioramaLoader,
      sharedFixtureProvider,
      isGlbAvailable: () => true,
      loadFleetTemplates: async () => ({
        'E235-0': consist(11, 20),
        'E233-0': consist(10, 20),
        N700S: consist(16, 25),
      }),
      getStats: () => ({
        requested: 0,
        loaded: 0,
        missing: 0,
        failed: 0,
        decoderStarted: false,
        disposed: false,
      }),
      dispose: runtimeDispose,
    }));

    const { unmount } = renderViewport('diorama_shinjuku', 'en');
    const viewport = () => document.querySelector('[data-rail-3d-viewport]') as HTMLElement;
    await waitFor(
      () => {
        expect(viewport().getAttribute('data-rail-3d-fleet')).toBe('glb');
        expect(viewport().getAttribute('data-hero-state')).toBe('mounted');
        expect(viewport().getAttribute('data-rail-3d-fixtures')).toBe('7');
      },
      { timeout: 20_000 },
    );
    const notice = document.querySelector('[data-rail-3d-hero-notice="mounted"]');
    expect(notice?.textContent).toContain('Shinjuku O-Guard, Omoide Yokocho & Track 14');
    expect(notice?.textContent).toContain('real PLATEAU 2025 city');
    expect(notice?.textContent).not.toMatch(/Wave 2|SJ-08|origin/);

    unmount();
    expect(heroDispose).toHaveBeenCalledTimes(1);
    expect(fixturesDispose).toHaveBeenCalledTimes(1);
    expect(runtimeDispose).toHaveBeenCalledTimes(1);
    expect(heroDispose.mock.invocationCallOrder[0]).toBeLessThan(
      runtimeDispose.mock.invocationCallOrder[0] ?? 0,
    );
  });
});
