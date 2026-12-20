import type { SkId } from '@senkiro/contracts';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  SHINJUKU_TRACK_14_PLATFORM,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  TOKYO_HUB_FLY_TO_ANCHORS,
  TOKYO_HUB_IDS,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import { GpuResourceRegistry } from '../src/gpu/lifecycle.ts';
import type { ComposerBackendHandle } from '../src/postfx/v2-postfx-pipeline.ts';
import {
  type DecodedGsiDemGrid,
  gsiTileXYToLonLatBounds,
  lonLatToGsiTileXY,
} from '../src/terrain/gsi-dem-codec.ts';
import {
  createTokyoV2SceneEngine,
  formatSolarMinutesJst,
  type HeroDioramaLoader,
  type SharedFixtureProvider,
  solarMinutesJstToIso,
  V2_PRESET_SOLAR_MINUTES_JST,
} from '../src/v2-engine/index.ts';

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const yamanote = buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations);
const chuoRapid = buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations);
const shinkansenVista = buildCleanedCorridor(
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  segments,
  kantoStations,
);
const corridors = { yamanote, chuoRapid, shinkansenVista };

function makeFlatDemGrid(lon: number, lat: number, elevationTpM: number): DecodedGsiDemGrid {
  const coord = lonLatToGsiTileXY({ lon, lat }, 15);
  const width = 16;
  const height = 16;
  const elevationsTpM = new Float32Array(width * height).fill(elevationTpM);
  const naMask = new Uint8Array(width * height);
  return {
    coord,
    dataset: 'dem5a_png',
    width,
    height,
    elevationsTpM,
    naMask,
    validPixelCount: width * height,
    naPixelCount: 0,
    boundsDeg: gsiTileXYToLonLatBounds(coord),
  };
}

function makeFakeComposerBackend(): ComposerBackendHandle {
  const rt = new THREE.WebGLRenderTarget(64, 64);
  const mat = new THREE.MeshBasicMaterial();
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  return {
    passCount: 3,
    renderTargets: [rt],
    materials: [mat],
    textures: [tex],
    render: () => {},
    setSize: () => {},
    setBloomParams: () => {},
    dispose: () => {},
  };
}

describe('P3.5-3D-V2-W3-S1 · GpuResourceRegistry.untrackAndDisposeMaterial', () => {
  it('untracks and disposes an individual material without touching remaining materials', () => {
    const registry = new GpuResourceRegistry();
    const matA = registry.trackMaterial(new THREE.MeshStandardMaterial());
    const matB = registry.trackMaterial(new THREE.MeshBasicMaterial());
    const disposeSpyA = vi.spyOn(matA, 'dispose');
    const disposeSpyB = vi.spyOn(matB, 'dispose');

    expect(registry.getCounts().materials).toBe(2);
    registry.untrackAndDisposeMaterial(matA);
    expect(disposeSpyA).toHaveBeenCalledTimes(1);
    expect(disposeSpyB).not.toHaveBeenCalled();
    expect(registry.getCounts().materials).toBe(1);

    registry.disposeAll();
    expect(disposeSpyB).toHaveBeenCalledTimes(1);
    expect(registry.getCounts().materials).toBe(0);
  });
});

describe('P3.5-3D-V2-W3-S1 · V2 Tokyo 3D master scene assembly engine', () => {
  it('returns exact 0 GPU/DOM/job counts across 10x create/mount/step/dispose cycles', () => {
    for (let cycle = 0; cycle < 10; cycle += 1) {
      const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
      const fakeCanvas = {
        addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
          const set = listeners.get(type) ?? new Set();
          set.add(listener);
          listeners.set(type, set);
        },
        removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
          listeners.get(type)?.delete(listener);
        },
      };

      const engine = createTokyoV2SceneEngine({
        corridors,
        headless: true,
        reducedMotion: true,
        initialWallTimeMs: cycle * 1000,
        postFxOptions: { composerFactory: makeFakeComposerBackend },
      });

      const caps = engine.mount(fakeCanvas as unknown as HTMLCanvasElement);
      expect(caps.webgl2Supported).toBe(true);

      const snap = engine.step(cycle * 1000 + 32);
      expect(snap.mounted).toBe(true);
      expect(snap.trainCount).toBe(29);
      expect(snap.resourceCounts.geometries).toBeGreaterThan(0);
      expect(snap.resourceCounts.materials).toBeGreaterThan(0);
      expect(snap.resourceCounts.domListeners).toBeGreaterThan(0);
      expect(snap.postFx?.activeMode).toBe('postfx_hdr');

      engine.dispose();

      const after = engine.getState();
      expect(after.disposed).toBe(true);
      expect(after.resourceCounts).toEqual({
        geometries: 0,
        materials: 0,
        textures: 0,
        renderTargets: 0,
        timerQueries: 0,
        domListeners: 0,
        inFlightJobs: 0,
      });
      for (const set of listeners.values()) {
        expect(set.size).toBe(0);
      }
    }
  });

  it('switches cleanly between sandbox & diorama modes, flies across all 8 hubs, and clamps camera above GSI DEM', () => {
    const engine = createTokyoV2SceneEngine({
      corridors,
      headless: true,
      reducedMotion: true,
      initialWallTimeMs: 0,
    });
    engine.mount();

    // Mount a real 42.5 m TP flat DEM around Shinjuku and verify anti-penetration clamping
    const shinjuku = TOKYO_HUB_FLY_TO_ANCHORS.shinjuku;
    engine
      .getTerrainLayer()
      .mountDecodedDem5aGrid(makeFlatDemGrid(shinjuku.lon, shinjuku.lat, 42.5));

    for (const hub of TOKYO_HUB_IDS) {
      engine.flyToHub(hub);
      const state = engine.step(100);
      expect(state.mode).toBe('sandbox');
      expect(state.activeHub).toBe(hub);
      expect(state.camera.mode).toBe('sandbox_orbit');
    }

    // Fly back to Shinjuku at low altitude so GSI DEM terrain anti-penetration engages
    engine.flyToHub('shinjuku', { distanceM: 30, tiltDeg: 12 });
    const shinjukuSnap = engine.step(200);
    expect(engine.getCameraRig().groundSamples).toBeGreaterThan(0);
    expect(shinjukuSnap.camera.position.y).toBeGreaterThanOrEqual(42.5 + 1.5 - 1e-4);

    // Switch to Shinjuku diorama mode (unlocked free camera)
    engine.setMode('diorama', { dioramaId: 'shinjuku', shot: 'platform' });
    const dioramaSnap = engine.step(300);
    expect(dioramaSnap.mode).toBe('diorama');
    expect(dioramaSnap.activeDiorama).toBe('shinjuku');
    expect(dioramaSnap.camera.mode).toBe('diorama_free');
    expect(dioramaSnap.camera.control).toBe('look');
    expect(dioramaSnap.heroAssetState).toBe('plateau_base_only');
    expect(dioramaSnap.activePlatformBoard?.platformId).toBe(SHINJUKU_TRACK_14_PLATFORM.platformId);
    expect(dioramaSnap.activePlatformBoard?.scheduleMode).toBe('frequency_simulation');
    expect(dioramaSnap.activePlatformBoard?.doorSyncAllowed).toBe(false);

    // Switch diorama shot & back to sandbox
    engine.setDioramaShot('aerial');
    expect(engine.step(400).camera.shot).toBe('aerial');
    engine.setMode('sandbox', { hub: 'tokyo' });
    expect(engine.step(500).mode).toBe('sandbox');

    engine.dispose();
  });

  it('drives continuous 00:00–24:00 solar axis across sky, PLATEAU shader, selective bloom & footprint night glow', () => {
    expect(formatSolarMinutesJst(0)).toBe('00:00');
    expect(formatSolarMinutesJst(720)).toBe('12:00');
    expect(formatSolarMinutesJst(1440)).toBe('24:00');
    expect(solarMinutesJstToIso(1440)).toBe('2026-10-15T23:59:59+09:00');

    const firstLeg = yamanote.legs[0];
    expect(firstLeg).toBeDefined();
    const riddenSegment = firstLeg?.segmentId as SkId<'segment'>;
    const engine = createTokyoV2SceneEngine({
      corridors,
      headless: true,
      initialWallTimeMs: 0,
      initialLightingPreset: 'noon',
      initialFootprintRides: [
        { rideId: 'sk:ride:kanto:r1' as SkId<'ride'>, segmentId: riddenSegment },
      ],
      postFxOptions: { composerFactory: makeFakeComposerBackend },
    });
    engine.mount();

    const noonSnap = engine.step(16);
    expect(noonSnap.solarAltitudeDeg).toBeGreaterThan(35);
    expect(noonSnap.footprintLitCount).toBe(1);
    expect(noonSnap.postFx?.bloomThreshold).toBeGreaterThan(1.0);
    const noonGain = noonSnap.footprintNightGlowGain;
    const noonWindowEmissive = engine.getPlateauLayer().currentShaderState.windowEmissive;

    // Scrub continuously to 17:27 blue hour and 22:00 deep night
    engine.setSolarMinutesJst(V2_PRESET_SOLAR_MINUTES_JST.blue_hour);
    const blueSnap = engine.step(32);
    expect(blueSnap.solarAltitudeDeg).toBeLessThan(0);
    expect(blueSnap.footprintNightGlowGain).toBeGreaterThan(noonGain * 4);

    engine.setSolarMinutesJst(22 * 60);
    const nightSnap = engine.step(48);
    expect(nightSnap.solarAltitudeDeg).toBeLessThan(-15);
    expect(nightSnap.footprintNightGlowGain).toBeGreaterThan(2.5);
    expect(engine.getPlateauLayer().currentShaderState.windowEmissive).toBeGreaterThan(
      noonWindowEmissive,
    );
    expect(nightSnap.postFx?.bloomThreshold).toBeGreaterThan(1.0);

    // Toggle footprint visibility off & back on
    engine.setFootprintEnabled(false);
    expect(engine.getState().footprintEnabled).toBe(false);
    expect(engine.getFootprintLayer().root.visible).toBe(false);
    engine.setFootprintEnabled(true);
    expect(engine.getFootprintLayer().root.visible).toBe(true);

    // Follow a running train and release cleanly
    const followed = engine.followTrainById('yamanote-inner#0');
    expect(followed).toBe(true);
    const followSnap = engine.step(64);
    expect(followSnap.followingTrain?.trainId).toBe('yamanote-inner#0');
    engine.releaseTrainFollow();
    expect(engine.step(80).followingTrain).toBeNull();

    engine.dispose();
  });

  it('supports pluggable Wave 2 HeroDioramaLoader & SharedFixtureProvider slots and degrades cleanly on failure', async () => {
    const heroDisposed = vi.fn();
    const fixtureDisposed = vi.fn();
    const boardUpdates = vi.fn();

    const heroLoader: HeroDioramaLoader = {
      id: 'test-w2-shinjuku',
      supports: (id) => id === 'shinjuku',
      async load({ dioramaId }) {
        const group = new THREE.Group();
        group.name = `mock_hero_${dioramaId}`;
        return {
          dioramaId,
          root: group,
          label: '新宿 R1 英雄精模（测试槽位）',
          dispose: heroDisposed,
        };
      },
    };

    const fixtureProvider: SharedFixtureProvider = {
      id: 'test-w2-fixtures',
      mount() {
        const root = new THREE.Group();
        root.name = 'mock_shared_fixtures';
        return {
          root,
          fixtureCount: 5,
          updateBoard: boardUpdates,
          dispose: fixtureDisposed,
        };
      },
    };

    const engine = createTokyoV2SceneEngine({
      corridors,
      headless: true,
      reducedMotion: true,
      initialMode: 'diorama',
      initialDiorama: 'shinjuku',
      sharedFixtureProvider: fixtureProvider,
    });
    engine.mount();

    const shinjukuCutoutEnabled = () =>
      engine
        .getPlateauLayer()
        .heroCutouts.getVolumes()
        .find((v) => v.id === 'shinjuku')?.enabled;

    // Without HeroDioramaLoader, honest plateau_base_only and hero cutout stays OFF
    expect(engine.getState().heroAssetState).toBe('plateau_base_only');
    expect(engine.getState().sharedFixturesCount).toBe(5);
    expect(shinjukuCutoutEnabled()).toBe(false);

    // Plug in Wave 2 hero loader
    engine.setHeroDioramaLoader(heroLoader);
    await vi.waitFor(() => {
      expect(engine.getState().heroAssetState).toBe('mounted');
    });
    expect(engine.getState().heroAssetLabel).toContain('新宿 R1');
    expect(shinjukuCutoutEnabled()).toBe(true);

    // Switch to Shibuya (unsupported by test loader) -> cleanly unmounts Shinjuku & reverts cutout
    engine.setDiorama('shibuya');
    expect(heroDisposed).toHaveBeenCalledTimes(1);
    expect(engine.getState().heroAssetState).toBe('plateau_base_only');
    expect(shinjukuCutoutEnabled()).toBe(false);

    // Failing loader degrades honestly without throwing
    const degradedEvents: string[] = [];
    engine.onEvent((ev) => {
      if (ev.type === 'asset_load_degraded') {
        degradedEvents.push(ev.assetId);
      }
    });
    engine.setHeroDioramaLoader({
      id: 'failing-loader',
      supports: () => true,
      async load() {
        throw new Error('simulated 404');
      },
    });
    await vi.waitFor(() => {
      expect(engine.getState().heroAssetState).toBe('degraded');
    });
    expect(degradedEvents).toContain('hero-diorama:shibuya');

    engine.dispose();
    expect(fixtureDisposed).toHaveBeenCalledTimes(1);
  });

  it('handles WebGL2 unavailability and offline PLATEAU streaming failures without crashing', () => {
    const events: string[] = [];
    const engine = createTokyoV2SceneEngine({
      corridors,
      headless: true,
      glContextProbe: null,
      enableLiveNetworkStreaming: true,
      plateauOptions: {
        fetchImpl: () => Promise.reject(new Error('offline')),
      },
    });
    engine.onEvent((event) => events.push(event.type));
    const caps = engine.mount();
    expect(caps.webgl2Supported).toBe(false);
    expect(events).toContain('webgl2_unavailable');
    expect(engine.getState().degradedNoWebGL2).toBe(true);

    // Stepping after failed mount remains safe and non-throwing
    expect(() => engine.step(100)).not.toThrow();
    engine.dispose();
  });
});
