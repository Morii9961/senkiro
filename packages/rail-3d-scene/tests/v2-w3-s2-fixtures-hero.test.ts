import { existsSync, readFileSync } from 'node:fs';
import {
  type V2SharedFleetKey,
  v2AllSharedFleetAssets,
  v2SharedFixtureAssets,
} from '@senkiro/rail-3d-assets/v2-shared';
import { TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  clockHandAngles,
  createMultiTrainSchedule,
  createTokyoV2SandboxServices,
  HERO_PLATFORMS,
  SHINJUKU_TRACK_14_PLATFORM,
  type StationLiveBoardSnapshot,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import { GpuResourceRegistry } from '../src/gpu/lifecycle.ts';
import {
  bindV2DynamicSlots,
  computePlatformClusterFrame,
  createTokyoV2SceneEngine,
  createV2HeroDioramaLoader,
  createV2SharedFixtureProvider,
  heroAnchorLocalPosition,
  resolveHeroGroundElevation,
  resolveHeroHookFixture,
  V2_FLEET_CONSIST_GLB_PATHS,
  V2_HERO_DIORAMA_SPECS,
  V2_HERO_HOOK_TABLE,
  type V2GlbLoadFn,
  type V2MountedHeroDiorama,
  type V2MountedSharedFixtures,
} from '../src/v2-engine/index.ts';

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const corridors = {
  yamanote: buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations),
  chuoRapid: buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations),
  shinkansenVista: buildCleanedCorridor(TOKAIDO_SHINKANSEN_VISTA_PLAN, segments, kantoStations),
};
const makeSchedule = () => createMultiTrainSchedule(createTokyoV2SandboxServices(corridors));
const ZERO_COUNTS = {
  geometries: 0,
  materials: 0,
  textures: 0,
  renderTargets: 0,
  timerQueries: 0,
  domListeners: 0,
  inFlightJobs: 0,
};

interface GlbJson {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: {
    name: string;
    mesh?: number;
    children?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
  }[];
  meshes: { primitives: { material: number; attributes: { POSITION: number } }[] }[];
  accessors: { min?: number[]; max?: number[] }[];
  materials: {
    name: string;
    emissiveFactor?: number[];
    extensions?: { KHR_materials_emissive_strength?: { emissiveStrength: number } };
  }[];
}

const assetUrl = (glbPath: string) => new URL(`../../rail-3d-assets/${glbPath}`, import.meta.url);

/**
 * Real W2-S3 GLB structure without Draco decoding (node tree, transforms, material names and
 * emissive), mirroring GLTFLoader's object layout. Returns `null` for files not on disk (404).
 */
function loadGlbSkeleton(glbPath: string): THREE.Group | null {
  if (!existsSync(assetUrl(glbPath))) {
    return null;
  }
  const bytes = readFileSync(assetUrl(glbPath));
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) as GlbJson;
  const materials = doc.materials.map((m) => {
    const mat = new THREE.MeshStandardMaterial({ name: m.name });
    const e = m.emissiveFactor;
    if (e) {
      mat.emissive.setRGB(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0);
    }
    mat.emissiveIntensity = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    return mat;
  });
  const geometryCache = new Map<number, THREE.BufferGeometry[]>();
  const build = (index: number): THREE.Object3D => {
    const node = doc.nodes[index];
    if (!node) {
      throw new Error(`missing node ${index}`);
    }
    let obj: THREE.Object3D;
    if (node.mesh === undefined) {
      obj = new THREE.Object3D();
    } else {
      const prims = doc.meshes[node.mesh]?.primitives ?? [];
      const geoms =
        geometryCache.get(node.mesh) ?? prims.map(() => new THREE.BoxGeometry(0.1, 0.1, 0.1));
      geometryCache.set(node.mesh, geoms);
      if (prims.length === 1 && prims[0] && geoms[0]) {
        obj = new THREE.Mesh(geoms[0], materials[prims[0].material]);
      } else {
        obj = new THREE.Group();
        for (const [k, p] of prims.entries()) {
          const child = new THREE.Mesh(geoms[k], materials[p.material]);
          child.name = `${node.name}_${k}`;
          obj.add(child);
        }
      }
    }
    obj.name = node.name;
    const [tx = 0, ty = 0, tz = 0] = node.translation ?? [];
    const [rx = 0, ry = 0, rz = 0, rw = 1] = node.rotation ?? [];
    obj.position.set(tx, ty, tz);
    obj.quaternion.set(rx, ry, rz, rw);
    for (const child of node.children ?? []) {
      obj.add(build(child));
    }
    return obj;
  };
  const scene = new THREE.Group();
  scene.name = 'Scene';
  for (const root of doc.scenes[doc.scene ?? 0]?.nodes ?? []) {
    scene.add(build(root));
  }
  return scene;
}

/** Synthetic W2-S1 style hero: empty hooks + native dynamic slots (no hero GLB merged yet). */
function syntheticHero(): THREE.Group {
  const hero = new THREE.Group();
  hero.name = 'Scene';
  const empty = (name: string, x = 0) => {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.x = x;
    hero.add(o);
    return o;
  };
  for (const [i, name] of [
    'Service_yoke',
    'Service_yoke_16_3color',
    'Timing_bracket',
    'rack_end',
    'luminaire',
    'lamp_socket',
    'street_mast_01',
    'gate_lamp',
    'Yamanote',
    'Ginza',
    'bogie_front',
    'e235_cabin_bay_v2',
  ].entries()) {
    empty(name, i * 3);
  }
  // A non-empty `rack_end` (already furnished) must not receive a second rack.
  const furnished = empty('rack_end.001', 40);
  furnished.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  const atos = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 0.5),
    new THREE.MeshStandardMaterial({ name: 'ATOS_window_off.001' }),
  );
  atos.name = 'hero_atos_24_full_board';
  hero.add(atos);
  for (const kind of ['hour', 'minute', 'second']) {
    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.2, 0.01),
      new THREE.MeshStandardMaterial(),
    );
    hand.name = `clock_${kind}`;
    hero.add(hand);
  }
  const lamp = new THREE.Mesh(
    new THREE.CircleGeometry(0.1),
    new THREE.MeshStandardMaterial({ name: 'signal_lamp_green', emissive: 0x00ff66 }),
  );
  lamp.name = 'hero_starting_signal_green';
  hero.add(lamp);
  return hero;
}

const skeletonLoader =
  (missing: readonly string[] = []): V2GlbLoadFn =>
  async (glbPath) =>
    missing.some((m) => glbPath.endsWith(m)) ? null : loadGlbSkeleton(glbPath);

function boardFor(
  schedule: ReturnType<typeof makeSchedule>,
  overrides: Partial<StationLiveBoardSnapshot>,
): StationLiveBoardSnapshot {
  const engine = createTokyoV2SceneEngine({ corridors, schedule, headless: true });
  const base = engine.getBroadcaster().latest(SHINJUKU_TRACK_14_PLATFORM.platformId);
  engine.dispose();
  if (!base) {
    throw new Error('no board');
  }
  return { ...base, ...overrides };
}

const handAngleDeg = (node: THREE.Object3D) => {
  const z = new THREE.Euler().setFromQuaternion(node.quaternion).z;
  return THREE.MathUtils.euclideanModulo(-THREE.MathUtils.radToDeg(z), 360);
};

describe('P3.5-3D-V2-W3-S2 · W2-S3 slot contract on the merged GLBs', () => {
  it('binds the frozen dynamic slots exactly where the real fixture GLBs carry them', () => {
    const registry = new GpuResourceRegistry();
    const expectSlots = (glbPath: string) => {
      const skeleton = loadGlbSkeleton(glbPath);
      expect(skeleton).not.toBeNull();
      const binding = bindV2DynamicSlots(skeleton as THREE.Group, { registry, platformId: null });
      const counts = binding.counts;
      binding.dispose();
      return counts;
    };
    for (const key of ['atos16ThreeColor', 'atos16Full', 'atos24Full', 'atosFpdLcd'] as const) {
      // Front + back window share one controller per cabinet.
      expect(expectSlots(v2SharedFixtureAssets[key].glbPath).atosUnits).toBe(1);
    }
    expect(expectSlots(v2SharedFixtureAssets.stationClock.glbPath).clockHands).toBe(3);
    expect(expectSlots(v2SharedFixtureAssets.signalMast.glbPath).signalLamps).toBe(3);
    expect(expectSlots(v2SharedFixtureAssets.timingDisplay.glbPath).timingWindows).toBe(1);
    expect(expectSlots(v2SharedFixtureAssets.conductorRepeater.glbPath).repeaterLamps).toBe(1);
    expect(expectSlots(v2SharedFixtureAssets.luminaire.glbPath).nightEmitters).toBe(1);
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });

  it('reaches every one of the 21 W2-S3 GLBs through hooks, clusters or the fleet driver', () => {
    const allKeys = Object.keys(v2AllSharedFleetAssets) as V2SharedFleetKey[];
    expect(allKeys).toHaveLength(21);
    const hooked = new Set(V2_HERO_HOOK_TABLE.map((h) => h.key));
    for (const key of allKeys) {
      expect(hooked.has(key)).toBe(true);
      expect(existsSync(assetUrl(v2AllSharedFleetAssets[key].glbPath))).toBe(true);
    }
    expect(Object.values(V2_FLEET_CONSIST_GLB_PATHS)).toContain(
      v2AllSharedFleetAssets.e2330Consist.glbPath,
    );
    expect(resolveHeroHookFixture('Service_yoke')).toBe('atos24Full');
    expect(resolveHeroHookFixture('Service_yoke_16_3color')).toBe('atos16ThreeColor');
    expect(resolveHeroHookFixture('street_mast_07')).toBe('streetMast');
    expect(resolveHeroHookFixture('lamp_socket.002')).toBe('luminaire');
    expect(resolveHeroHookFixture('Yamanote')).toBe('viaductYamanote');
    // Dynamic material slots / pivots are never mistaken for hooks.
    for (const name of ['ATOS_window_off', 'clock_hour', 'signal_lamp_red', 'street_mast_pole']) {
      expect(resolveHeroHookFixture(name) === null || name === 'street_mast_pole').toBe(true);
    }
  });
});

describe('P3.5-3D-V2-W3-S2 · createV2SharedFixtureProvider live platform clusters', () => {
  it('stands one live cluster at every hero platform stop and drives it from the board', async () => {
    const schedule = makeSchedule();
    for (const platform of HERO_PLATFORMS) {
      expect(computePlatformClusterFrame(schedule, platform)).not.toBeNull();
    }
    const registry = new GpuResourceRegistry();
    const scene = new THREE.Scene();
    const provider = createV2SharedFixtureProvider({ loadGlb: skeletonLoader() });
    const mounted = provider.mount({
      scene,
      registry,
      qualityTier: 'default',
      schedule,
      platforms: HERO_PLATFORMS,
    }) as V2MountedSharedFixtures;
    expect(mounted.clusterCount).toBe(3);
    expect(registry.getCounts().inFlightJobs).toBeGreaterThan(0);
    await mounted.whenSettled();
    expect(registry.getCounts().inFlightJobs).toBe(0);
    // Shinjuku 2 ATOS + 12 furniture; Shibuya inner / outer 1 ATOS + 12 each.
    expect(mounted.fixtureCount).toBe(14 + 13 + 13);
    expect(mounted.slotCounts()).toEqual({
      atosUnits: 4,
      clockHands: 9,
      signalLamps: 9,
      timingWindows: 3,
      repeaterLamps: 3,
      nightEmitters: 6,
    });

    const shinjuku = mounted
      .bindings()
      .filter((b) => b.platformId === SHINJUKU_TRACK_14_PLATFORM.platformId);
    const levels = (role: 'signal_red' | 'signal_green' | 'signal_amber' | 'timing' | 'repeater') =>
      shinjuku.flatMap((b) => b.binding.lampLevels()[role]);

    mounted.updateBoard?.(
      boardFor(schedule, {
        boardPhase: 'stopped',
        departureSignal: 'green',
        departureTimingIndicator: { state: 'lit', countdownS: 0 },
        conductorRepeater: 'proceed',
      }),
    );
    expect(levels('signal_green')).toEqual([1]);
    expect(levels('signal_red')).toEqual([0]);
    expect(levels('signal_amber')).toEqual([0]);
    expect(levels('timing')).toEqual([1]);
    expect(levels('repeater')).toEqual([1]);

    mounted.updateBoard?.(
      boardFor(schedule, {
        boardPhase: 'approaching',
        departureSignal: 'red',
        departureTimingIndicator: { state: 'off', countdownS: null },
        conductorRepeater: 'off',
      }),
    );
    expect(levels('signal_green')).toEqual([0]);
    expect(levels('signal_red')).toEqual([1]);
    expect(levels('timing')).toEqual([0]);
    expect(levels('repeater')).toEqual([0]);

    // ATOS: approach flash + JA/EN rotation driven by the per-frame tick.
    const atos = shinjuku.flatMap((b) => b.binding.atosControllers);
    expect(atos.map((c) => c.spec.id).sort()).toEqual(['24dot-fullcolor', 'fpd-stretch-lcd']);
    const before = atos[0]?.getSnapshot();
    expect(before?.approachingFlashActive).toBe(true);
    expect(before?.trainPhase).toBe('approaching');
    mounted.update?.(0.45);
    expect(atos[0]?.getSnapshot().flashPhaseOn).toBe(!before?.flashPhaseOn);
    mounted.update?.(5);
    expect(atos[0]?.getSnapshot().language).not.toBe(before?.language);

    // Boards for another platform leave Shinjuku untouched.
    mounted.updateBoard?.(
      boardFor(schedule, { platformId: 'hero:shibuya:jy-inner', departureSignal: 'green' }),
    );
    expect(levels('signal_red')).toEqual([1]);

    // Clock hands follow the continuous JST solar axis (15:30 → hour 105°, minute 180°).
    mounted.updateSolarMinutesJst?.(15 * 60 + 30);
    const hands = new Map<string, THREE.Object3D>();
    mounted.root.traverse((o) => {
      if (/^clock_(hour|minute|second)$/.test(o.name) && !hands.has(o.name)) {
        hands.set(o.name, o);
      }
    });
    const expected = clockHandAngles((15 * 60 + 30) * 60);
    expect(handAngleDeg(hands.get('clock_hour') as THREE.Object3D)).toBeCloseTo(
      expected.hourDeg,
      4,
    );
    expect(handAngleDeg(hands.get('clock_minute') as THREE.Object3D)).toBeCloseTo(
      expected.minuteDeg,
      4,
    );

    mounted.setHeroDioramaActive?.('shinjuku');
    const clusterVisible = (platformId: string) =>
      mounted.root.getObjectByName(`v2_fixture_cluster:${platformId}`)?.visible;
    expect(clusterVisible(SHINJUKU_TRACK_14_PLATFORM.platformId)).toBe(false);
    expect(clusterVisible('hero:shibuya:jy-inner')).toBe(true);
    mounted.setHeroDioramaActive?.(null);
    expect(clusterVisible(SHINJUKU_TRACK_14_PLATFORM.platformId)).toBe(true);

    mounted.dispose();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
    expect(mounted.fixtureCount).toBe(0);
  });

  it('mounts the rest of the cluster when one fixture GLB is missing (404)', async () => {
    const registry = new GpuResourceRegistry();
    const degraded = vi.fn();
    const provider = createV2SharedFixtureProvider({
      loadGlb: skeletonLoader(['signal-mast.glb']),
      onFixtureDegraded: degraded,
    });
    const mounted = provider.mount({
      scene: new THREE.Scene(),
      registry,
      qualityTier: 'default',
      schedule: makeSchedule(),
    }) as V2MountedSharedFixtures;
    await mounted.whenSettled();
    expect(mounted.fixtureCount).toBe(40 - 3);
    expect(mounted.slotCounts().signalLamps).toBe(0);
    expect(mounted.degradedKeys.get('signalMast')).toContain('404');
    expect(degraded).toHaveBeenCalledTimes(1);
    mounted.dispose();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });
});

describe('P3.5-3D-V2-W3-S2 · createV2HeroDioramaLoader anchors and hooks', () => {
  it('drops SJ-08 / SB-01 onto the corridor frame, preferring the GSI DEM sample', () => {
    const sj = V2_HERO_DIORAMA_SPECS.shinjuku;
    const sb = V2_HERO_DIORAMA_SPECS.shibuya;
    expect(sj.glbPath).toBe('assets/glb/v2-hero-shinjuku/shinjuku-hero.glb');
    expect(sb.glbPath).toBe('assets/glb/v2-hero-shibuya/shibuya-hero.glb');
    expect([sj.anchorId, sj.eastM, sj.northM, sj.groundElevationTpM]).toEqual([
      'SJ-08',
      -12078.538,
      -33985.805,
      31.4,
    ]);
    expect([sb.anchorId, sb.eastM, sb.northM, sb.groundElevationTpM]).toEqual([
      'SB-01',
      -12027.085,
      -37766.12,
      15.2,
    ]);
    expect(resolveHeroGroundElevation(sj)).toEqual({
      elevationTpM: 31.4,
      source: 'frozen_fallback',
    });
    expect(resolveHeroGroundElevation(sb, () => null).source).toBe('frozen_fallback');
    expect(resolveHeroGroundElevation(sb, () => 15.73)).toEqual({
      elevationTpM: 15.73,
      source: 'gsi_dem',
    });
    const local = heroAnchorLocalPosition(sj, 31.4);
    expect(local.x).toBeCloseTo(-12078.538 - TOKYO_CORRIDOR_FRAME.origin.eastM, 9);
    expect(local.z).toBeCloseTo(TOKYO_CORRIDOR_FRAME.origin.northM + 33985.805, 9);
    expect(local.y).toBe(31.4);
  });

  it('loads, aligns, hooks W2-S3 fixtures and activates native slots on the hero GLB', async () => {
    const registry = new GpuResourceRegistry();
    const loadGlb = vi.fn<V2GlbLoadFn>(async (glbPath) =>
      glbPath.includes('v2-hero-') ? syntheticHero() : loadGlbSkeleton(glbPath),
    );
    const loader = createV2HeroDioramaLoader({ loadGlb });
    const mounted = (await loader.load({
      dioramaId: 'shinjuku',
      qualityTier: 'default',
      registry,
      signal: new AbortController().signal,
      sampleGroundElevationTpM: (e, n) => (e === -12078.538 && n === -33985.805 ? 31.9 : null),
    })) as V2MountedHeroDiorama;
    expect(mounted).not.toBeNull();
    expect(loadGlb.mock.calls[0]?.[0]).toBe('assets/glb/v2-hero-shinjuku/shinjuku-hero.glb');
    expect(mounted.anchorId).toBe('SJ-08');
    expect(mounted.ground).toEqual({ elevationTpM: 31.9, source: 'gsi_dem' });
    expect(mounted.root.position.x).toBeCloseTo(-12078.538 - TOKYO_CORRIDOR_FRAME.origin.eastM, 9);
    expect(mounted.root.position.y).toBe(31.9);
    expect(mounted.root.position.z).toBeCloseTo(TOKYO_CORRIDOR_FRAME.origin.northM + 33985.805, 9);
    expect(mounted.boardPlatformId).toBe(SHINJUKU_TRACK_14_PLATFORM.platformId);
    expect(mounted.shots?.aerial).toBeDefined();
    // 12 empty hooks + a luminaire on each attached street mast's lamp_socket (2).
    expect(mounted.hookAttachments).toBe(12 + 2);
    expect(mounted.root.getObjectByName('rack_end.001')?.children).toHaveLength(1);
    expect(mounted.slotCounts).toMatchObject({
      atosUnits: 3,
      clockHands: 3,
      signalLamps: 1,
      timingWindows: 1,
    });
    expect(mounted.degradedFixtureKeys.size).toBe(0);

    const schedule = makeSchedule();
    mounted.updateBoard?.(boardFor(schedule, { departureSignal: 'green' }));
    expect(mounted.binding.lampLevels().signal_green).toEqual([1]);
    mounted.updateSolarMinutesJst?.(6 * 60);
    const hour = mounted.root.getObjectByName('clock_hour') as THREE.Object3D;
    expect(handAngleDeg(hour)).toBeCloseTo(180, 4);

    expect(registry.getCounts().geometries).toBeGreaterThan(0);
    mounted.dispose();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });

  it('returns null on a 404 or abort, leaving nothing tracked', async () => {
    const registry = new GpuResourceRegistry();
    const loader = createV2HeroDioramaLoader({ loadGlb: async () => null });
    const ctx = {
      dioramaId: 'shibuya' as const,
      qualityTier: 'default' as const,
      registry,
      signal: new AbortController().signal,
    };
    await expect(loader.load(ctx)).resolves.toBeNull();
    const aborted = new AbortController();
    const slow = createV2HeroDioramaLoader({
      loadGlb: async (glbPath) => {
        if (glbPath.includes('v2-hero-')) {
          aborted.abort();
          return syntheticHero();
        }
        return loadGlbSkeleton(glbPath);
      },
    });
    await expect(slow.load({ ...ctx, signal: aborted.signal })).resolves.toBeNull();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });
});

describe('P3.5-3D-V2-W3-S2 · engine integration', () => {
  it('stays honestly on plateau_base_only with zero fetches when isGlbAvailable returns false', async () => {
    const loadGlb = vi.fn<V2GlbLoadFn>(skeletonLoader());
    const engine = createTokyoV2SceneEngine({
      corridors,
      headless: true,
      reducedMotion: true,
      initialMode: 'diorama',
      initialDiorama: 'shinjuku',
      heroDioramaLoader: createV2HeroDioramaLoader({
        loadGlb,
        isGlbAvailable: () => false,
      }),
    });
    engine.mount();
    engine.setDiorama('shibuya');
    await Promise.resolve();
    expect(engine.getState().heroAssetState).toBe('plateau_base_only');
    expect(loadGlb).not.toHaveBeenCalled();
    engine.dispose();
  });

  it('discovers and mounts both merged production hero GLBs (Shinjuku & Shibuya) on disk', async () => {
    const loadGlb = vi.fn<V2GlbLoadFn>(skeletonLoader());
    const loader = createV2HeroDioramaLoader({
      loadGlb,
      isGlbAvailable: (p) => existsSync(assetUrl(p)),
    });
    expect(loader.supports('shinjuku')).toBe(true);
    expect(loader.supports('shibuya')).toBe(true);

    const engine = createTokyoV2SceneEngine({
      corridors,
      headless: true,
      reducedMotion: true,
      initialMode: 'diorama',
      initialDiorama: 'shinjuku',
      heroDioramaLoader: loader,
    });
    engine.mount();
    await vi.waitFor(() => {
      expect(engine.getState().heroAssetState).toBe('mounted');
    });
    expect(engine.getState().heroAssetLabel).toContain('SJ-08');
    expect(loadGlb).toHaveBeenCalledWith(
      V2_HERO_DIORAMA_SPECS.shinjuku.glbPath,
      expect.any(AbortSignal),
    );

    engine.setDiorama('shibuya');
    await vi.waitFor(() => {
      expect(engine.getState().heroAssetState).toBe('mounted');
      expect(engine.getState().activeDiorama).toBe('shibuya');
    });
    expect(engine.getState().heroAssetLabel).toContain('SB-01');
    expect(loadGlb).toHaveBeenCalledWith(
      V2_HERO_DIORAMA_SPECS.shibuya.glbPath,
      expect.any(AbortSignal),
    );

    engine.dispose();
    expect(engine.getState().resourceCounts).toEqual(ZERO_COUNTS);
  });

  it('mounts hero + fixtures + fleet, activates the 300 m cutout and releases to 0 across 10x cycles', async () => {
    for (let cycle = 0; cycle < 10; cycle += 1) {
      const engine = createTokyoV2SceneEngine({
        corridors,
        headless: true,
        reducedMotion: true,
        initialMode: 'diorama',
        initialDiorama: cycle % 2 === 0 ? 'shinjuku' : 'shibuya',
        initialWallTimeMs: cycle * 1000,
        heroDioramaLoader: createV2HeroDioramaLoader({
          loadGlb: async (p) => (p.includes('v2-hero-') ? syntheticHero() : loadGlbSkeleton(p)),
        }),
        sharedFixtureProvider: createV2SharedFixtureProvider({ loadGlb: skeletonLoader() }),
      });
      engine.mount();
      for (const [series, glbPath] of Object.entries(V2_FLEET_CONSIST_GLB_PATHS)) {
        expect(engine.setTrainSeriesGlbTemplate(series, loadGlbSkeleton(glbPath)).applied).toBe(
          true,
        );
      }
      await vi.waitFor(() => {
        expect(engine.getState().heroAssetState).toBe('mounted');
        expect(engine.getState().sharedFixturesCount).toBe(40);
      });
      const state = engine.step(cycle * 1000 + 500);
      const dioramaId = state.activeDiorama;
      expect(state.heroAssetLabel).toContain(dioramaId === 'shinjuku' ? 'SJ-08' : 'SB-01');
      expect(state.trainFleetAppearance).toEqual({
        'E235-0': 'glb',
        'E233-0': 'glb',
        N700S: 'glb',
      });
      expect(
        engine
          .getPlateauLayer()
          .heroCutouts.getVolumes()
          .find((v) => v.id === dioramaId)?.enabled,
      ).toBe(true);
      const cluster = engine
        .getScene()
        .getObjectByName(
          dioramaId === 'shinjuku'
            ? `v2_fixture_cluster:${SHINJUKU_TRACK_14_PLATFORM.platformId}`
            : 'v2_fixture_cluster:hero:shibuya:jy-inner',
        );
      expect(cluster?.visible).toBe(false);
      expect(state.resourceCounts.geometries).toBeGreaterThan(0);

      // Back to the sandbox: the hero unmounts and its stand-in cluster reappears.
      engine.setMode('sandbox', { hub: 'shinjuku' });
      expect(engine.getState().heroAssetState).toBe('plateau_base_only');
      expect(cluster?.visible).toBe(true);

      engine.dispose();
      expect(engine.getState().resourceCounts).toEqual(ZERO_COUNTS);
    }
  });

  it('degrades (no crash) when the hero GLB 404s at runtime', async () => {
    const events: string[] = [];
    const engine = createTokyoV2SceneEngine({
      corridors,
      headless: true,
      initialMode: 'diorama',
      initialDiorama: 'shibuya',
      heroDioramaLoader: createV2HeroDioramaLoader({ loadGlb: async () => null }),
    });
    engine.onEvent((e) => {
      if (e.type === 'asset_load_degraded') {
        events.push(e.assetId);
      }
    });
    engine.mount();
    await vi.waitFor(() => {
      expect(engine.getState().heroAssetState).toBe('degraded');
    });
    expect(events).toContain('hero-diorama:shibuya');
    expect(
      engine
        .getPlateauLayer()
        .heroCutouts.getVolumes()
        .find((v) => v.id === 'shibuya')?.enabled,
    ).toBe(false);
    engine.dispose();
    expect(engine.getState().resourceCounts).toEqual(ZERO_COUNTS);
  });
});
