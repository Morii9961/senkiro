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
  solveE235Pose,
} from '@senkiro/rail-3d-core';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import e235Evidence from '../../../docs/3d-research/e235-dimensions.json';
import corridorEvidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import {
  createE235FallbackTemplates,
  createProceduralCityWorldAdapter,
  createProceduralRailCorridorAdapter,
  createRailSceneEngine,
  E235_CABIN_WINDOW_GLOW_HEX,
  E235_CABIN_WINDOW_NIGHT_EMISSIVE,
  E235ConsistRenderer,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  FORWARD_CAMERA_LOCAL_X,
  GpuResourceRegistry,
  HeightEncodedLamplightMap,
  LIGHTING_PRESETS,
  loadCorridorHeroTemplates,
  RailCameraRig,
  resolveDynamicAssetCatalog,
  SCENE_CAMERA_PRESETS,
  type SceneEngineEvent,
  STATION_CANOPY_FLUORESCENT_HEX,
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

  it('keeps forward camera unobstructed at K0–K4 with zero E235 nose self-occlusion or centerline portal wall and hides proxies on GLB mount', async () => {
    // 1. Forward camera sits strictly ahead of E235 lead bounding box max X (+10.00 m) & cab nose (+9.82 m)
    expect(FORWARD_CAMERA_LOCAL_X).toBeGreaterThan(e235Assets.leadLod0.boundingBoxM.max[0]);
    expect(FORWARD_CAMERA_LOCAL_X - 9.82).toBeGreaterThan(0.25); // strictly > forward near plane

    // 2. Raycast forward camera at K0, K1 (t=8s), K2, K3, K4 against real E235 + W2-S1 rail/station
    const fixture = createBufferedRealCorridorFixture();
    const registry = new GpuResourceRegistry();
    const scene = new THREE.Scene();
    const templates = createE235FallbackTemplates(registry);
    const consistRenderer = new E235ConsistRenderer(templates, registry);
    scene.add(consistRenderer.root);

    const railAdapter = createProceduralRailCorridorAdapter();
    railAdapter.build({
      track: fixture.track,
      departureStop: fixture.departureStop,
      arrivalStop: fixture.arrivalStop,
      registry,
    });
    scene.add(railAdapter.root);

    const rig = new RailCameraRig({ initialPreset: 'forward' });
    for (const cp of ['K0', 'K1', 'K2', 'K3', 'K4'] as const) {
      const sample = fixture.timeline.sample(fixture.timeline.checkpointTime(cp), false);
      const pose = solveE235Pose(fixture.track, fixture.consist, sample.arcSM);
      const snap = rig.update({
        pose,
        track: fixture.track,
        arrivalStop: fixture.arrivalStop,
        dtMs: 0,
        instant: true,
      });
      consistRenderer.applyPose(
        pose,
        new THREE.Vector3(snap.position.x, snap.position.y, snap.position.z),
      );
      scene.updateMatrixWorld(true);

      const origin = new THREE.Vector3(snap.position.x, snap.position.y, snap.position.z);
      const dir = new THREE.Vector3(
        snap.target.x - snap.position.x,
        snap.target.y - snap.position.y,
        snap.target.z - snap.position.z,
      ).normalize();

      // Zero self-occlusion against any E235 car mesh
      const trainHits = new THREE.Raycaster(origin, dir, 0.01, 40).intersectObject(
        consistRenderer.root,
        true,
      );
      expect(trainHits.filter((h) => h.object.visible)).toHaveLength(0);

      // Zero near-field (< 45 m) occlusion from catenary portal wall or any hero/station structure;
      // the -2.5 deg downward pitch ray may naturally meet the rising trackbed > 20 m ahead.
      const railHits = new THREE.Raycaster(origin, dir, 0.01, 45)
        .intersectObject(railAdapter.root, true)
        .filter((h) => h.object.visible);
      expect(
        railHits.filter(
          (h) =>
            h.object.name.startsWith('rail_hero_instanced_') ||
            h.object.name.includes('_instanced_'),
        ),
      ).toHaveLength(0);
      expect(railHits.filter((h) => h.distance < 20)).toHaveLength(0);
    }

    railAdapter.dispose();
    consistRenderer.dispose();
    registry.disposeAll();

    // 3. When real GLBs load in createRailSceneEngine, matching W2-S1 proxies hide while 404 proxies remain visible
    const engineRail = createProceduralRailCorridorAdapter();
    const engine = createRailSceneEngine({
      ...fixture,
      railAdapter: engineRail,
      headless: true,
    });
    engine.mount();
    await engine.loadGlbAssetsAsync({
      baseUrl: '/static/3d',
      loadE235: false,
      loadCorridorHeroes: true,
      loadHeroGlbAsync: async (_url, key) => {
        if (key === 'oguard') {
          throw new Error('HTTP 404 Not Found: oguard.glb');
        }
        const g = new THREE.Group();
        g.add(
          new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.5, 0.5),
            new THREE.MeshStandardMaterial({ name: `mat_glb_${key}` }),
          ),
        );
        return g;
      },
    });

    const portalProxy = engineRail.root.getObjectByName('rail_hero_instanced_portal');
    const oguardProxy = engineRail.root.getObjectByName('rail_hero_instanced_oguard');
    expect(portalProxy?.visible).toBe(false);
    expect(oguardProxy?.visible).toBe(true);
    engine.dispose();
  });

  it('activates cool-white station canopy fluorescent fill lights at night and blue_hour for Shinjuku Track 14 and Shin-Okubo Track 2 within exposure and draw call budgets', () => {
    const fixture = createBufferedRealCorridorFixture();
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      initialWallTimeMs: 0,
      initialQualityTier: 'default',
    });
    engine.mount();
    const hook = engine.getRegressionHook();

    // Check both Shinjuku Track 14 (K4 platform_side) and Shin-Okubo Track 2 (K0 forward)
    for (const [cp, cam] of [
      ['K4', 'platform_side'],
      ['K0', 'forward'],
    ] as const) {
      const nightStats = hook.applyDeterministicState({
        checkpointName: cp,
        lightingPreset: 'night',
        cameraPreset: cam,
        qualityTier: 'default',
      });
      expect(nightStats.canopyFillActiveCount).toBeGreaterThanOrEqual(2);
      expect(nightStats.canopyFillPeakIntensity).toBeGreaterThanOrEqual(60);
      expect(nightStats.exposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
      expect(nightStats.exposure).toBeLessThanOrEqual(EXPOSURE_MAX);
      expect(nightStats.drawCalls).toBeLessThanOrEqual(400);

      const blueStats = hook.applyDeterministicState({
        checkpointName: cp,
        lightingPreset: 'blue_hour',
        cameraPreset: cam,
        qualityTier: 'default',
      });
      expect(blueStats.canopyFillActiveCount).toBeGreaterThanOrEqual(2);
      expect(blueStats.canopyFillPeakIntensity).toBeGreaterThanOrEqual(35);
      expect(blueStats.exposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
      expect(blueStats.exposure).toBeLessThanOrEqual(EXPOSURE_MAX);

      const noonStats = hook.applyDeterministicState({
        checkpointName: cp,
        lightingPreset: 'noon',
        cameraPreset: cam,
        qualityTier: 'default',
      });
      expect(noonStats.canopyFillActiveCount).toBe(0);
      expect(noonStats.canopyFillPeakIntensity).toBe(0);
    }

    expect(STATION_CANOPY_FLUORESCENT_HEX).toBe(0xebf3ff);
    engine.dispose();
  });

  it('culls distant hero InstancedMesh instances by corridorHeroAssets.*.lodDistancesM and camera frustum to keep full-hero scenes <= 900,000 triangles', async () => {
    const fixture = createBufferedRealCorridorFixture();
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      initialWallTimeMs: 0,
      initialQualityTier: 'default',
    });
    engine.mount();

    // Build mock hero templates matching exact declared W1-S4 R1 triangle counts (e.g. canopy 17,156 tris)
    const loadRes = await engine.loadGlbAssetsAsync({
      baseUrl: '/static/3d',
      loadE235: false,
      loadCorridorHeroes: true,
      loadHeroGlbAsync: async (_url, key) => {
        const triCount = corridorHeroAssets[key].triangles;
        const positions = new Float32Array(triCount * 3 * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const g = new THREE.Group();
        g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: `mat_r1_mock_${key}` })));
        return g;
      },
    });
    expect(loadRes.heroFailedKeys).toHaveLength(0);
    expect(loadRes.heroInstanceCount).toBeGreaterThan(100);

    const hook = engine.getRegressionHook();
    for (const [checkpointName, cameraPreset] of [
      ['K0', 'k0_overview'],
      ['K0', 'forward'],
      ['K1', 'forward'],
      ['K2', 'side_window'],
      ['K3', 'forward'],
      ['K4', 'forward'],
      ['K4', 'platform_side'],
    ] as const) {
      const stats = hook.applyDeterministicState({
        checkpointName,
        lightingPreset: 'noon',
        cameraPreset,
        qualityTier: 'default',
      });
      expect(stats.drawCalls).toBeLessThanOrEqual(400);
      expect(stats.triangles).toBeLessThanOrEqual(900_000);
    }

    engine.dispose();
    expect(engine.getState().resourceCounts.geometries).toBe(0);
  });

  it('illuminates E235 exterior cabin windows softly at night/blue_hour while preserving noon look, exposure clamp, and side_window exterior glass hiding', () => {
    const fixture = createBufferedRealCorridorFixture();
    const registry = new GpuResourceRegistry();
    const templates = createE235FallbackTemplates(registry);
    const consistRenderer = new E235ConsistRenderer(templates, registry);

    const findExtGlassMat = (): THREE.MeshStandardMaterial | undefined => {
      for (const mesh of consistRenderer.getCar(11)?.exteriorGlassMeshes ?? []) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const found = mats.find(
          (m): m is THREE.MeshStandardMaterial =>
            m instanceof THREE.MeshStandardMaterial && m.name === 'mat_e235_glass_ext',
        );
        if (found) {
          return found;
        }
      }
      return undefined;
    };

    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      e235Templates: templates,
    });
    engine.mount();
    const hook = engine.getRegressionHook();

    // Noon: exterior glass has 0 interior glow
    const noonStats = hook.applyDeterministicState({
      checkpointName: 'K4',
      lightingPreset: 'noon',
      cameraPreset: 'platform_side',
    });
    const glassMat = findExtGlassMat();
    expect(glassMat).toBeDefined();
    expect(glassMat?.emissiveIntensity).toBe(0);
    expect(noonStats.exposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
    expect(noonStats.exposure).toBeLessThanOrEqual(EXPOSURE_MAX);

    // Blue hour & Night: warm-white cabin window glow active within exposure clamp
    const blueStats = hook.applyDeterministicState({
      checkpointName: 'K4',
      lightingPreset: 'blue_hour',
      cameraPreset: 'platform_side',
    });
    expect(glassMat?.emissive.getHex()).toBe(E235_CABIN_WINDOW_GLOW_HEX);
    expect(glassMat?.emissiveIntensity).toBeGreaterThan(0.15);
    expect(blueStats.exposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
    expect(blueStats.exposure).toBeLessThanOrEqual(EXPOSURE_MAX);

    const nightStats = hook.applyDeterministicState({
      checkpointName: 'K4',
      lightingPreset: 'night',
      cameraPreset: 'platform_side',
    });
    expect(glassMat?.emissive.getHex()).toBe(E235_CABIN_WINDOW_GLOW_HEX);
    expect(glassMat?.emissiveIntensity).toBeCloseTo(E235_CABIN_WINDOW_NIGHT_EMISSIVE, 4);
    expect(nightStats.exposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
    expect(nightStats.exposure).toBeLessThanOrEqual(EXPOSURE_MAX);

    // Switching to side_window MUST still hide Car 7 exterior glass
    hook.applyDeterministicState({
      checkpointName: 'K4',
      lightingPreset: 'night',
      cameraPreset: 'side_window',
    });
    expect(engine.getState().cabin.mounted).toBe(true);
    expect(engine.getState().cabin.exteriorGlassHidden).toBe(true);

    consistRenderer.dispose();
    engine.dispose();
    registry.disposeAll();
  });

  it('isolates textured materials per asset key while still sharing textureless materials across corridor hero GLBs', async () => {
    const registry = new GpuResourceRegistry();
    const jy16Texture = new THREE.DataTexture(new Uint8Array([16, 200, 16, 255]), 1, 1);
    jy16Texture.name = 'tex_column_jy16';
    const jy17Texture = new THREE.DataTexture(new Uint8Array([17, 17, 220, 255]), 1, 1);
    jy17Texture.name = 'tex_column_jy17';

    const result = await loadCorridorHeroTemplates(registry, {
      baseUrl: '/static/3d',
      keys: ['columnJy16', 'column'],
      loadGlbAsync: async (_url, key) => {
        if (key === 'column') {
          await Promise.resolve();
        }
        const root = new THREE.Group();
        const signMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.4, 1.2),
          new THREE.MeshStandardMaterial({
            name: 'mat_column_sign',
            map: key === 'columnJy16' ? jy16Texture : jy17Texture,
          }),
        );
        signMesh.name = 'sign_face';
        const poleMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 3.0, 0.3),
          new THREE.MeshStandardMaterial({
            name: 'mat_column_steel',
            color: 0xcfd6de,
          }),
        );
        poleMesh.name = 'pole_body';
        root.add(signMesh, poleMesh);
        return root;
      },
    });

    expect(result.failedKeys).toHaveLength(0);
    expect(result.loadedKeys).toEqual(expect.arrayContaining(['columnJy16', 'column']));

    const jy16Root = result.templates.get('columnJy16');
    const jy17Root = result.templates.get('column');
    expect(jy16Root).toBeDefined();
    expect(jy17Root).toBeDefined();

    const jy16Sign = jy16Root?.getObjectByName('sign_face') as THREE.Mesh;
    const jy17Sign = jy17Root?.getObjectByName('sign_face') as THREE.Mesh;
    const jy16Pole = jy16Root?.getObjectByName('pole_body') as THREE.Mesh;
    const jy17Pole = jy17Root?.getObjectByName('pole_body') as THREE.Mesh;

    const jy16SignMat = jy16Sign.material as THREE.MeshStandardMaterial;
    const jy17SignMat = jy17Sign.material as THREE.MeshStandardMaterial;
    expect(jy16SignMat).not.toBe(jy17SignMat);
    expect(jy16SignMat.map).toBe(jy16Texture);
    expect(jy17SignMat.map).toBe(jy17Texture);
    expect(jy16SignMat.map).not.toBe(jy17SignMat.map);

    expect(jy16Pole.material).toBe(jy17Pole.material);
    expect(registry.getCounts().materials).toBe(3);
    expect(registry.getCounts().textures).toBe(2);

    registry.disposeAll();
    expect(registry.getCounts()).toEqual({
      geometries: 0,
      materials: 0,
      textures: 0,
      renderTargets: 0,
      timerQueries: 0,
      domListeners: 0,
      inFlightJobs: 0,
    });
  });
});
