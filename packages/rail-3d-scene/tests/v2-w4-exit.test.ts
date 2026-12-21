import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import type { TilesRenderer } from '3d-tiles-renderer';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import { GpuResourceRegistry } from '../src/gpu/lifecycle.ts';
import {
  applySandboxRailClearance,
  createDefaultHeroCutoutVolumes,
  createPlateauCorsFetchAdapter,
  DEFAULT_HERO_CUTOUT_FEATHER_M,
  evaluateHeroCutoutVisibilityFactor,
  HeroCutoutManager,
  heroCutoutVolumeToLocalBox,
  PLATEAU_QUALITY_BUDGETS,
  TokyoPlateauCityLayer,
  zone9ToFloatingLocal,
} from '../src/plateau/index.ts';
import { V2_POSTFX_QUALITY_POLICIES } from '../src/postfx/index.ts';
import {
  buildShinjukuYardBackdrop,
  SHINJUKU_YARD_BACKDROP,
} from '../src/v2-engine/hero-diorama-loader.ts';
import {
  collectGroundContactFootprints,
  HERO_SIGN_PANEL_MIN_TRIANGLE_AREA_M2,
  splitLargeVerticalTriangles,
} from '../src/v2-engine/hero-pbr-upgrader.ts';
import {
  CORRIDOR_GUIDE_LIFT_M,
  CORRIDOR_GUIDE_MAX_CORNER_CUT_M,
  createTokyoV2SceneEngine,
  FOOTPRINT_GLOW_LIFT_M,
  smoothCorridorGuidePoints,
} from '../src/v2-engine/tokyo-v2-scene-engine.ts';

const ZERO_COUNTS = {
  geometries: 0,
  materials: 0,
  textures: 0,
  renderTargets: 0,
  timerQueries: 0,
  domListeners: 0,
  inFlightJobs: 0,
};

/** Minimal TilesRenderer double: just the knobs the city layer's budget code writes. */
function fakeTilesRenderer(): TilesRenderer {
  return {
    errorTarget: 0,
    maxDepth: 0,
    lruCache: { maxBytesSize: 0, minBytesSize: 0, maxSize: 0 },
    group: new THREE.Group(),
    registerPlugin() {},
    addEventListener() {},
    removeEventListener() {},
    dispose() {},
  } as unknown as TilesRenderer;
}

describe('P3.5-3D-V2-W4 P0-2 · sandbox streams the whole 7-ward PLATEAU city', () => {
  it('adds LOD1 overview layers and scopes textured LOD2 buildings/bridges to the diorama', () => {
    const layer = new TokyoPlateauCityLayer({ dracoLoader: null, lazyInitializeRenderers: true });
    const ids = layer.configuredLayers.map((l) => l.layerId);
    expect(ids.filter((id) => id === 'bldg_lod1')).toHaveLength(7);
    expect(ids.filter((id) => id === 'bldg_lod2')).toHaveLength(7);

    const explicit = new TokyoPlateauCityLayer({
      dracoLoader: null,
      lazyInitializeRenderers: true,
      layers: layer.configuredLayers.filter((l) => l.layerId === 'bldg_lod2').slice(0, 1),
    });
    expect(explicit.configuredLayers).toHaveLength(1);
    layer.dispose();
    explicit.dispose();
  });

  it('switches SSE target, shared LRU cap and byte budget between diorama and sandbox', () => {
    const renderers: TilesRenderer[] = [];
    const layer = new TokyoPlateauCityLayer({
      dracoLoader: null,
      lazyInitializeRenderers: true,
      qualityTier: 'default',
      tilesRendererFactory: () => {
        const r = fakeTilesRenderer();
        renderers.push(r);
        return r;
      },
    });
    const renderer = layer.activateLayer(layer.configuredLayers[0]?.catalogDatasetId ?? '');
    expect(renderer).not.toBeNull();
    const profile = PLATEAU_QUALITY_BUDGETS.default;
    expect(layer.currentViewMode).toBe('diorama');
    expect(renderer?.errorTarget).toBe(profile.errorTarget);
    expect(renderer?.lruCache.maxSize).toBe(profile.maxLoadedTiles);

    layer.setViewMode('sandbox');
    expect(renderer?.errorTarget).toBe(profile.sandboxErrorTarget);
    expect(profile.sandboxErrorTarget).toBeGreaterThan(profile.errorTarget);
    expect(renderer?.lruCache.maxSize).toBe(profile.sandboxMaxLoadedTiles);
    expect(renderer?.lruCache.maxBytesSize).toBe(profile.sandboxMaxGpuMemoryBytes);

    layer.setViewMode('diorama');
    expect(renderer?.errorTarget).toBe(profile.errorTarget);
    expect(renderer?.lruCache.maxBytesSize).toBe(profile.maxGpuMemoryBytes);
    layer.dispose();
  });

  it('seats mounted tiles on the schematic y = 0 sandbox base and restores TP height in the diorama', () => {
    const registry = new GpuResourceRegistry();
    const layer = new TokyoPlateauCityLayer({
      registry,
      dracoLoader: null,
      lazyInitializeRenderers: true,
    });
    const tile = new THREE.Group();
    const map = new THREE.DataTexture(new Uint8Array(16 * 16 * 4), 16, 16, THREE.RGBAFormat);
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(20, 40, 20),
      new THREE.MeshStandardMaterial({ map }),
    );
    building.position.set(300, 35 + 20, 400); // base at TP 35 m
    tile.add(building);
    layer.mountDecodedTileScene({
      tileKey: 'tp35',
      layerId: '13104_bldg_lod1',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: tile,
    });
    const minY = () => new THREE.Box3().setFromObject(tile, true).min.y;
    expect(minY()).toBeCloseTo(35, 3);

    layer.setViewMode('sandbox');
    expect(layer.seatSandboxTiles()).toBe(1);
    expect(minY()).toBeCloseTo(0, 3);
    expect(layer.sandboxSeatedTileCount).toBe(1);

    layer.setViewMode('diorama');
    expect(minY()).toBeCloseTo(35, 3);
    expect(layer.sandboxSeatedTileCount).toBe(0);

    layer.dispose();
    registry.disposeAll(); // externally owned registry, as in the W1-S1 zero-leak cycle test
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });

  it('clears LOD1 buildings over or beside the rails but keeps the rest of the block', () => {
    const tile = new THREE.Group();
    const ids: number[] = [];
    const positions: number[] = [];
    // Building 0: straddles the rail (x -40..40 across z = 0). Building 1: 200 m away.
    const addBox = (id: number, cx: number, cz: number, w: number, d: number) => {
      const box = new THREE.BoxGeometry(w, 20, d).translate(cx, 10, cz).toNonIndexed();
      const arr = box.getAttribute('position').array as Float32Array;
      positions.push(...arr);
      for (let i = 0; i < arr.length / 3; i += 1) {
        ids.push(id);
      }
    };
    addBox(0, 0, 60, 80, 140); // centroid 60 m from the rail, footprint crosses it
    addBox(1, 0, 250, 20, 20);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    geom.setAttribute('_batchid', new THREE.BufferAttribute(new Float32Array(ids), 1));
    tile.add(new THREE.Mesh(geom, new THREE.MeshBasicMaterial()));
    const rail = [
      { x: -500, z: 0 },
      { x: 500, z: 0 },
    ];
    expect(applySandboxRailClearance(tile, [rail])).toBe(1);
    const pos = geom.getAttribute('position') as THREE.BufferAttribute;
    const spreadOf = (id: number) => {
      const b = new THREE.Box3();
      for (let i = 0; i < pos.count; i += 1) {
        if (ids[i] === id) {
          b.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, i));
        }
      }
      return b.getSize(new THREE.Vector3()).length();
    };
    expect(spreadOf(0)).toBe(0); // collapsed: zero-area triangles
    expect(spreadOf(1)).toBeGreaterThan(20); // the distant building keeps its volume
  });

  it('does not count aborted tile requests as network failures (no false offline notice)', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    const aborting = createPlateauCorsFetchAdapter(() => Promise.reject(abort));
    await expect(aborting.fetch('https://assets.cms.plateau.reearth.io/a/data1.b3dm')).rejects.toBe(
      abort,
    );
    expect(aborting.getStats().failedRequests).toBe(0);

    const failing = createPlateauCorsFetchAdapter(() => Promise.reject(new TypeError('offline')));
    await expect(
      failing.fetch('https://assets.cms.plateau.reearth.io/a/data1.b3dm'),
    ).rejects.toThrow();
    expect(failing.getStats().failedRequests).toBe(1);
  });

  it('keeps the guide ribbon above the base and the lit footprint glow above the guide', () => {
    expect(CORRIDOR_GUIDE_LIFT_M).toBeGreaterThan(0.5);
    expect(FOOTPRINT_GLOW_LIFT_M).toBeGreaterThan(CORRIDOR_GUIDE_LIFT_M);
  });

  it('rounds corridor kinks gently without moving endpoints or straight chords', () => {
    const pts = [
      { x: 0, y: 0, z: 0 },
      { x: 1000, y: 0, z: 0 },
      { x: 1000, y: 0, z: 1000 },
    ];
    const smooth = smoothCorridorGuidePoints(pts);
    expect(smooth[0]).toEqual(pts[0]);
    expect(smooth.at(-1)).toEqual(pts[2]);
    expect(smooth.length).toBeGreaterThan(pts.length);
    // Every rounded point stays within the capped cut of the original corner
    for (const p of smooth) {
      const offChord = Math.min(Math.abs(p.z), Math.abs(p.x - 1000));
      expect(offChord).toBeLessThanOrEqual(CORRIDOR_GUIDE_MAX_CORNER_CUT_M + 1e-6);
    }
  });

  it('runs the sandbox on LOD1 overview with terrain hidden and the diorama on true elevation', () => {
    const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
    const engine = createTokyoV2SceneEngine({
      corridors: {
        yamanote: buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations),
        chuoRapid: buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations),
        shinkansenVista: buildCleanedCorridor(
          TOKAIDO_SHINKANSEN_VISTA_PLAN,
          segments,
          kantoStations,
        ),
      },
      headless: true,
      reducedMotion: true,
      initialWallTimeMs: 0,
    });
    engine.mount();
    expect(engine.getPlateauLayer().currentViewMode).toBe('sandbox');
    expect(engine.getTerrainLayer().root.visible).toBe(false);
    engine.setMode('diorama', { dioramaId: 'shinjuku' });
    expect(engine.getPlateauLayer().currentViewMode).toBe('diorama');
    expect(engine.getTerrainLayer().root.visible).toBe(true);
    engine.dispose();
  });
});

describe('P3.5-3D-V2-W4 P1-5 · tight hero cutout lobes with a 6–8 m feather', () => {
  const insideFactor = (eastM: number, northM: number, ids: readonly string[]) => {
    const manager = new HeroCutoutManager(createDefaultHeroCutoutVolumes());
    for (const id of ids) {
      manager.setVolumeEnabled(id, true);
    }
    const local = zone9ToFloatingLocal(
      { eastM, northM },
      { heightKind: 'orthometric_tp', heightM: 30, geoidModelApplied: null },
    );
    return evaluateHeroCutoutVisibilityFactor(local, manager.getActiveLocalBoxes());
  };

  it('splits Shinjuku into a core and a Platform 14 lobe that follow the hero toggle', () => {
    const volumes = createDefaultHeroCutoutVolumes();
    const lobe = volumes.find((v) => v.id === 'shinjuku:platform14');
    expect(lobe?.parentId).toBe('shinjuku');
    expect(volumes.every((v) => v.featherM === DEFAULT_HERO_CUTOUT_FEATHER_M)).toBe(true);
    expect(DEFAULT_HERO_CUTOUT_FEATHER_M).toBeGreaterThanOrEqual(6);
    expect(DEFAULT_HERO_CUTOUT_FEATHER_M).toBeLessThanOrEqual(8);

    const manager = new HeroCutoutManager(volumes);
    manager.setVolumeEnabled('shinjuku', true);
    expect(manager.getActiveLocalBoxes().map((b) => b.id)).toEqual([
      'shinjuku',
      'shinjuku:platform14',
    ]);
    manager.setVolumeEnabled('shinjuku', false);
    expect(manager.getActiveLocalBoxes()).toHaveLength(0);
  });

  it('hides PLATEAU over the O-Guard and Platform 14 but no longer over the empty middle', () => {
    // O-Guard hero origin, Platform 14 (local x 14.9 / z 222), old 300 m box centre (moat)
    expect(insideFactor(-12078.538, -33985.805, ['shinjuku'])).toBe(0);
    expect(insideFactor(-12063.638, -34207.805, ['shinjuku'])).toBe(0);
    expect(insideFactor(-12150.0, -34100.0, ['shinjuku'])).toBe(1);
    const shinjukuCore = createDefaultHeroCutoutVolumes().find((v) => v.id === 'shinjuku');
    expect(shinjukuCore).toBeDefined();
    if (shinjukuCore) {
      const box = heroCutoutVolumeToLocalBox(shinjukuCore);
      expect(box.maxX - box.minX).toBeLessThan(300);
      expect(box.maxZ - box.minZ).toBeLessThan(300);
    }
  });
});

describe('P3.5-3D-V2-W4 P0-3/P0-4/P1-5/P1-6 · hero geometry helpers', () => {
  it('splits signboard-sized vertical gasket faces into their own group and ignores trims', () => {
    const big = new THREE.PlaneGeometry(4, 6); // 24 m² vertical quad (XY plane)
    const trim = new THREE.BoxGeometry(0.1, 0.1, 3);
    const merged = new THREE.BufferGeometry();
    const posA = big.toNonIndexed().getAttribute('position').array as Float32Array;
    const posB = trim.toNonIndexed().getAttribute('position').array as Float32Array;
    merged.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([...posA, ...posB]), 3),
    );
    const split = splitLargeVerticalTriangles(merged);
    expect(split).not.toBeNull();
    expect(split?.groups).toHaveLength(2);
    expect(split?.groups[1]?.count).toBe(6);
    expect(HERO_SIGN_PANEL_MIN_TRIANGLE_AREA_M2).toBeGreaterThan(1);
    expect(splitLargeVerticalTriangles(trim)).toBeNull();
  });

  it('finds one contact footprint per object standing on the ground', () => {
    const root = new THREE.Group();
    const geom = new THREE.BufferGeometry();
    const a = new THREE.BoxGeometry(1, 2, 1).translate(0, 1, 0).toNonIndexed();
    const b = new THREE.BoxGeometry(1, 2, 1).translate(10, 1, 0).toNonIndexed();
    geom.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          ...(a.getAttribute('position').array as Float32Array),
          ...(b.getAttribute('position').array as Float32Array),
        ]),
        3,
      ),
    );
    const mesh = new THREE.Mesh(geom);
    root.add(mesh);
    const footprints = collectGroundContactFootprints(mesh, root);
    expect(footprints).toHaveLength(2);
    expect(footprints.every((f) => Math.abs(f.groundY) < 1e-6)).toBe(true);
  });

  it('builds the Platform 14 yard backdrop inside the platform lobe and releases it to zero', () => {
    const registry = new GpuResourceRegistry();
    const yard = buildShinjukuYardBackdrop(registry);
    expect(yard.instanceCount).toBeGreaterThan(20);
    const bounds = new THREE.Box3().setFromObject(yard.group);
    expect(bounds.min.z).toBeGreaterThanOrEqual(SHINJUKU_YARD_BACKDROP.zStart - 1);
    expect(bounds.max.z).toBeLessThanOrEqual(SHINJUKU_YARD_BACKDROP.zEnd + 1);
    yard.dispose();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });

  it('strengthens N8AO contact occlusion on the default and high tiers', () => {
    expect(V2_POSTFX_QUALITY_POLICIES.default.n8ao.aoRadius).toBeGreaterThanOrEqual(2);
    expect(V2_POSTFX_QUALITY_POLICIES.high.n8ao.intensity).toBeGreaterThan(2);
    expect(V2_POSTFX_QUALITY_POLICIES.compat.n8ao.enabled).toBe(false);
  });
});
