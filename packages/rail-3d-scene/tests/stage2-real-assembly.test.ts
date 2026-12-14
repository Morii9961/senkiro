import { SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK } from '@senkiro/data-tokyo-3d';
import {
  corridorHeroAssets,
  e235Assets,
  extendTrackWithNorthBuffer,
  NORTH_STAGING_BUFFER_FROM_CP02_M,
} from '@senkiro/rail-3d-assets';
import {
  compileShinjukuCorridor,
  createRunTimeline,
  createShinjukuCorridorStops,
  readE235Dimensions,
} from '@senkiro/rail-3d-core';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import e235Evidence from '../../../docs/3d-research/e235-dimensions.json';
import corridorEvidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import {
  createProceduralCityWorldAdapter,
  createProceduralRailCorridorAdapter,
  createRailSceneEngine,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  HeightEncodedLamplightMap,
  LIGHTING_PRESETS,
  resolveDynamicAssetCatalog,
  SCENE_CAMERA_PRESETS,
  type SceneEngineEvent,
} from '../src/index.ts';

function createBufferedRealCorridorFixture() {
  const baseTrack = compileShinjukuCorridor(corridorEvidence).track;
  const northExtensionM = NORTH_STAGING_BUFFER_FROM_CP02_M - 50.1;
  const { track, arcShiftM } = extendTrackWithNorthBuffer(baseTrack, northExtensionM);
  const consist = readE235Dimensions(e235Evidence);

  // Departure lead coupler near CP-02 (50.1 + arcShiftM = 240 m > 220 m consist length)
  const departureSM = Math.max(240, Math.round(50.1 + arcShiftM));
  const arrivalSM = Math.min(track.lengthM - 2, Math.round(1220 + arcShiftM));
  const { departure, arrival } = createShinjukuCorridorStops(departureSM, arrivalSM);

  const timeline = createRunTimeline({
    knots: [
      { timeMs: 0, arcSM: departureSM, speedMps: 0 },
      { timeMs: 30_000, arcSM: Math.round((departureSM + arrivalSM) * 0.5), speedMps: 18 },
      { timeMs: 60_000, arcSM: arrivalSM, speedMps: 0 },
      { timeMs: 70_000, arcSM: arrivalSM, speedMps: 0 },
    ],
    doorWindows: [
      {
        openingMs: 61_000,
        openMs: 63_400,
        closingMs: 66_000,
        closedMs: 68_800,
      },
    ],
    checkpoints: {
      K0: 0,
      K1: 8_000,
      K2: 30_000,
      K3: 52_000,
      K4: 62_000,
    },
  });

  return { track, arcShiftM, consist, timeline, departureStop: departure, arrivalStop: arrival };
}

describe('Stage 2 · Real W2-S1 + W2-S2 + E235 full-corridor assembly, lighting sync, GLB loader, and budgets', () => {
  it('mounts real W2-S1 rail and W2-S2 28-chunk city by default within <= 400 draw calls and <= 1,000,000 triangles across all cameras', () => {
    const fixture = createBufferedRealCorridorFixture();
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      initialWallTimeMs: 0,
      initialQualityTier: 'default',
    });

    engine.mount();
    const state = engine.getState();
    expect(state.railSourceKind).toBe('procedural_real');
    expect(state.citySourceKind).toBe('procedural_real');
    // W2-S1 exports 20 station/bridge lamps + W2-S2 exports StreetLampLightRecord[]
    expect(state.totalStreetLamps).toBeGreaterThan(20);

    const hook = engine.getRegressionHook();
    for (const cameraPreset of SCENE_CAMERA_PRESETS) {
      const stats = hook.applyDeterministicState({
        checkpointName:
          cameraPreset === 'platform_side' ? 'K4' : cameraPreset === 'k0_overview' ? 'K0' : 'K2',
        lightingPreset: 'blue_hour',
        cameraPreset,
        sideWindowSide: 'left',
        qualityTier: 'default',
        width: 1920,
        height: 1080,
        dpr: 1,
      });

      expect(stats.railSourceKind).toBe('procedural_real');
      expect(stats.citySourceKind).toBe('procedural_real');
      expect(stats.drawCalls).toBeGreaterThan(0);
      expect(stats.drawCalls).toBeLessThanOrEqual(400);
      expect(stats.triangles).toBeGreaterThan(200_000);
      expect(stats.triangles).toBeLessThanOrEqual(1_000_000);
      expect(stats.exposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
      expect(stats.exposure).toBeLessThanOrEqual(EXPOSURE_MAX);
    }

    // Explicit greybox fallback remains available
    const greyEngine = createRailSceneEngine({
      ...fixture,
      headless: true,
      worldMode: 'greybox_placeholder',
    });
    greyEngine.mount();
    expect(greyEngine.getState().railSourceKind).toBe('greybox_placeholder');
    expect(greyEngine.getState().citySourceKind).toBe('greybox_placeholder');
    greyEngine.dispose();

    engine.dispose();
    expect(engine.getState().resourceCounts).toEqual({
      geometries: 0,
      materials: 0,
      textures: 0,
      renderTargets: 0,
      timerQueries: 0,
      domListeners: 0,
      inFlightJobs: 0,
    });
  });

  it('merges W2-S1 (20) + W2-S2 street lamps into HeightEncodedLamplightMap and syncs four-period solar uniforms to W2-S2 materials', () => {
    const fixture = createBufferedRealCorridorFixture();
    const railAdapter = createProceduralRailCorridorAdapter();
    const cityAdapter = createProceduralCityWorldAdapter();

    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      railAdapter,
      cityAdapter,
      initialWallTimeMs: 0,
    });
    engine.mount();

    const railLamps = railAdapter.getStreetLamps();
    const cityLamps = cityAdapter.getStreetLamps();
    expect(railLamps.length).toBe(20);
    expect(cityLamps.length).toBeGreaterThan(0);
    expect(cityAdapter.getStats().tileCount).toBe(
      Object.keys(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data.chunksById).length,
    );
    expect(engine.getState().totalStreetLamps).toBe(railLamps.length + cityLamps.length);

    const workingSet = cityAdapter.getWorkingSet?.();
    expect(workingSet).not.toBeNull();

    // Check four-period synchronization from SceneLightingRig -> W2-S2 SharedCityMaterialLibrary
    const hook = engine.getRegressionHook();
    const expectedEmissive: Record<(typeof LIGHTING_PRESETS)[number], number> = {
      noon: 0.0,
      sunset: 0.18,
      blue_hour: 0.78,
      night: 1.0,
    };

    for (const preset of LIGHTING_PRESETS) {
      const stats = hook.applyDeterministicState({
        checkpointName: 'K2',
        lightingPreset: preset,
        cameraPreset: 'side_window',
        qualityTier: 'default',
      });
      const cityLighting = cityAdapter.getLastLightingState?.();
      expect(cityLighting).toBeDefined();
      expect(cityLighting?.sunAltitudeDeg).toBeCloseTo(stats.solar.altitudeDeg, 2);
      expect(cityLighting?.windowEmissive).toBeCloseTo(expectedEmissive[preset], 2);
      expect(cityLighting?.lampMap.texture).not.toBeNull();

      if (preset === 'night') {
        expect(cityLighting?.lampGroundGain).toBeCloseTo(1.0, 2);
        expect(
          workingSet?.materialLibrary.streetLampHeadMaterial.emissiveIntensity,
        ).toBeGreaterThan(1.5);
      } else if (preset === 'noon') {
        expect(cityLighting?.lampGroundGain).toBeCloseTo(0.0, 2);
        expect(workingSet?.materialLibrary.streetLampHeadMaterial.emissiveIntensity).toBeCloseTo(
          0,
          3,
        );
      }
    }

    // Quality tier `compat` must disable lamp ground map & gain in W2-S2 materials
    hook.applyDeterministicState({
      checkpointName: 'K2',
      lightingPreset: 'night',
      qualityTier: 'compat',
    });
    const compatLighting = cityAdapter.getLastLightingState?.();
    expect(compatLighting?.lampGroundGain).toBe(0);
    expect(compatLighting?.lampMap.texture).toBeNull();

    // Verify merged W2-S1 O-Guard road lamp (Y = 31.5 m) illuminates road but has ZERO bleed at rail deck (Y = 37.7 m)
    const oguardLamp = railLamps.find((l) => Math.abs(l.position.y - 31.5) < 0.1);
    expect(oguardLamp).toBeDefined();
    if (oguardLamp) {
      const testMap = new HeightEncodedLamplightMap({ resolution: 128, coverageM: 256 });
      testMap.updateForCenter(oguardLamp.position, [...railLamps, ...cityLamps], true);
      const roadSample = testMap.sampleAt(oguardLamp.position, 1.0);
      const railDeckSample = testMap.sampleAt(
        { x: oguardLamp.position.x, y: 37.7, z: oguardLamp.position.z },
        1.0,
      );
      expect(roadSample.heightMask).toBeGreaterThan(0.9);
      expect(roadSample.r).toBeGreaterThan(0.5);
      expect(railDeckSample.heightMask).toBe(0);
      expect(railDeckSample.r).toBe(0);
      testMap.dispose();
    }

    engine.dispose();
  });

  it('dynamically resolves e235Assets & corridorHeroAssets, lazily mounts hero GLBs, and degrades cleanly on 404', async () => {
    const catalog = resolveDynamicAssetCatalog('/static/3d');
    expect(catalog.e235).toHaveLength(Object.keys(e235Assets).length);
    expect(catalog.corridorHero).toHaveLength(Object.keys(corridorHeroAssets).length);
    expect(catalog.e235.every((e) => e.url.startsWith('/static/3d/assets/glb/e235/'))).toBe(true);
    expect(
      catalog.corridorHero.every((e) => e.url.startsWith('/static/3d/assets/glb/corridor-hero/')),
    ).toBe(true);

    const fixture = createBufferedRealCorridorFixture();
    const events: SceneEngineEvent[] = [];
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
    });
    engine.onEvent((ev) => events.push(ev));
    engine.mount();

    const loadRes = await engine.loadGlbAssetsAsync({
      baseUrl: '/static/3d',
      loadE235: true,
      loadCorridorHeroes: true,
      // Simulate E235 404 degradation while corridor hero GLBs partially load & partially 404
      loadE235TemplatesAsync: async () => {
        throw new Error('HTTP 404 Not Found: e235-lead-lod0.glb');
      },
      loadHeroGlbAsync: async (_url, key) => {
        if (key === 'oguard') {
          throw new Error('HTTP 404 Not Found: oguard.glb');
        }
        const g = new THREE.Group();
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1, 1, 1),
          new THREE.MeshStandardMaterial({ name: `mat_hero_${key}` }),
        );
        g.add(mesh);
        return g;
      },
    });

    expect(loadRes.e235SourceKind).toBe('parametric_fallback');
    expect(loadRes.heroFailedKeys).toContain('oguard');
    expect(loadRes.heroLoadedKeys.length).toBeGreaterThan(0);
    expect(loadRes.heroInstanceCount).toBeGreaterThan(0);

    const degradedEvents = events.filter((e) => e.type === 'asset_load_degraded');
    expect(degradedEvents.length).toBeGreaterThanOrEqual(2);
    expect(
      degradedEvents.some(
        (e) =>
          e.type === 'asset_load_degraded' && e.assetId === 'e235-suite' && e.statusCode === 404,
      ),
    ).toBe(true);
    expect(
      degradedEvents.some(
        (e) => e.type === 'asset_load_degraded' && e.assetId === 'oguard' && e.statusCode === 404,
      ),
    ).toBe(true);

    engine.dispose();
    expect(engine.getState().resourceCounts).toEqual({
      geometries: 0,
      materials: 0,
      textures: 0,
      renderTargets: 0,
      timerQueries: 0,
      domListeners: 0,
      inFlightJobs: 0,
    });
  });

  it('releases 100% of real W2-S1 + W2-S2 + E235 GPU resources across 10 consecutive mount/dispose cycles and degrades cleanly without WebGL2', () => {
    const fixture = createBufferedRealCorridorFixture();
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      initialWallTimeMs: 0,
    });

    for (let cycle = 0; cycle < 10; cycle += 1) {
      engine.mount();
      engine.setCamera(cycle % 2 === 0 ? 'side_window' : 'forward', true);
      engine.setLightingPreset(LIGHTING_PRESETS[cycle % LIGHTING_PRESETS.length] ?? 'noon');
      engine.step(cycle * 500);

      const live = engine.getState().resourceCounts;
      expect(live.geometries).toBeGreaterThan(0);
      expect(live.materials).toBeGreaterThan(0);
      expect(live.textures).toBeGreaterThan(0);

      engine.dispose();
      expect(engine.getState().resourceCounts).toEqual({
        geometries: 0,
        materials: 0,
        textures: 0,
        renderTargets: 0,
        timerQueries: 0,
        domListeners: 0,
        inFlightJobs: 0,
      });
    }

    // Missing WebGL2 graceful degradation
    const events: SceneEngineEvent[] = [];
    const noGlEngine = createRailSceneEngine({
      ...fixture,
      headless: false,
      glContextProbe: null,
      canvas: null,
    });
    noGlEngine.onEvent((ev) => events.push(ev));
    const caps = noGlEngine.mount();
    expect(caps.webgl2Supported).toBe(false);
    expect(noGlEngine.getState().degradedNoWebGL2).toBe(true);
    expect(events.some((e) => e.type === 'webgl2_unavailable')).toBe(true);
    expect(() => noGlEngine.step(1000)).not.toThrow();
    noGlEngine.dispose();
  }, 20_000);
});
