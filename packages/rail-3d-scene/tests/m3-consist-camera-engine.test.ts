import type { StoppingAnchor } from '@senkiro/contracts';
import {
  compileShinjukuCorridor,
  createRunTimeline,
  createShinjukuCorridorStops,
  readE235Dimensions,
  solveE235Pose,
} from '@senkiro/rail-3d-core';
import { describe, expect, it } from 'vitest';

import e235Evidence from '../../../docs/3d-research/e235-dimensions.json';
import corridorEvidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import {
  CAMERA_OPTICAL_SPECS,
  CabinBayController,
  computePercentiles,
  createE235FallbackTemplates,
  createRailSceneEngine,
  E235ConsistRenderer,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  GpuResourceRegistry,
  LIGHTING_PRESETS,
  type SceneEngineEvent,
} from '../src/index.ts';

function createCorridorFixture(unlockArrivalDoors = false) {
  const { track } = compileShinjukuCorridor(corridorEvidence);
  const consist = readE235Dimensions(e235Evidence);
  // Ensure leadCouplerSM >= consist.totalLengthM (220 m) so full 11-car consist sits on compiled track
  const departureSM = 230;
  const arrivalSM = Math.min(track.lengthM - 2, 1230);
  const baseStops = createShinjukuCorridorStops(departureSM, arrivalSM);
  const arrivalStop: StoppingAnchor = unlockArrivalDoors
    ? {
        ...baseStops.arrival,
        arrivalFidelity: 'surveyed',
        doorAlignmentStatus: 'aligned',
        doorSyncAllowed: true,
      }
    : baseStops.arrival;

  const timeline = createRunTimeline({
    knots: [
      { timeMs: 0, arcSM: departureSM, speedMps: 0 },
      { timeMs: 30_000, arcSM: 730, speedMps: 18 },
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

  return { track, consist, timeline, departureStop: baseStops.departure, arrivalStop };
}

describe('M3 · E235 consist assembly, cabin bay, fixed cameras, and deterministic engine', () => {
  it('enforces frozen E235 R1 contract: 11->1 formation, Car 10 side_car10 & -0.69 m D1 shift, pantographs, lamps, and doorSyncAllowed gate', () => {
    const { track, consist } = createCorridorFixture(false);
    const registry = new GpuResourceRegistry();
    const templates = createE235FallbackTemplates(registry);
    const renderer = new E235ConsistRenderer(templates, registry);

    expect(renderer.cars.map((c) => c.carNumber)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);

    // Car 10 special panel swap & LOD0 D1 four door leaves shifted by -0.69 m (7.41 -> 6.72)
    const car10 = renderer.getCar(10);
    const car9 = renderer.getCar(9);
    expect(car10?.sideCar10Visible).toBe(true);
    expect(car10?.sideStandardVisible).toBe(false);
    expect(car9?.sideCar10Visible).toBe(false);
    expect(car9?.sideStandardVisible).toBe(true);

    const car10L1a = car10?.doors.find(
      (d) => d.localSide === 'L' && d.doorIndex === 1 && d.leaf === 'a',
    );
    const car9L1a = car9?.doors.find(
      (d) => d.localSide === 'L' && d.doorIndex === 1 && d.leaf === 'a',
    );
    expect(car10L1a).toBeDefined();
    expect(car9L1a).toBeDefined();
    expect((car10L1a?.baseClosedX ?? 0) - (car9L1a?.baseClosedX ?? 0)).toBeCloseTo(-0.69, 4);

    // Pantographs: main on 3, 6, 9; reserve on 6 only
    for (const car of renderer.cars) {
      if (car.pantographMain) {
        expect(car.pantographMain.visible).toBe([3, 6, 9].includes(car.carNumber));
      }
      if (car.pantographReserve) {
        expect(car.pantographReserve.visible).toBe(car.carNumber === 6);
      }
    }

    // Headlamps on Car 11, taillamps on Car 1
    const car11 = renderer.getCar(11);
    const car1 = renderer.getCar(1);
    expect(car11?.headLamps.every((l) => l.visible)).toBe(true);
    expect(car11?.tailLamps.every((l) => !l.visible)).toBe(true);
    expect(car1?.yawOffsetRad).toBe(Math.PI);
    expect(car1?.headLamps.every((l) => !l.visible)).toBe(true);
    expect(car1?.tailLamps.every((l) => l.visible)).toBe(true);

    // Apply real solveE235Pose
    const pose = solveE235Pose(track, consist, 500);
    renderer.applyPose(pose);

    // D3D-1 strict gate: doorSyncAllowed === false MUST lock all doors closed
    const lockedRatio = renderer.applyDoors('left', 1.0, false);
    expect(lockedRatio).toBe(0);
    for (const car of renderer.cars) {
      for (const door of car.doors) {
        expect(door.node.position.x).toBeCloseTo(door.baseClosedX, 6);
      }
    }

    // When doorSyncAllowed === true, world 'left' opens Cars 11..2 local 'L' and Car 1 local 'R' (reversed π)
    const openRatio = renderer.applyDoors('left', 0.5, true);
    expect(openRatio).toBe(0.5);
    for (const door of car11?.doors ?? []) {
      const expected =
        door.localSide === 'L' ? door.baseClosedX + door.slideX * 0.5 : door.baseClosedX;
      expect(door.node.position.x).toBeCloseTo(expected, 6);
    }
    for (const door of car1?.doors ?? []) {
      const expected =
        door.localSide === 'R' ? door.baseClosedX + door.slideX * 0.5 : door.baseClosedX;
      expect(door.node.position.x).toBeCloseTo(expected, 6);
    }

    // Cabin bay controller checks
    const cabin = new CabinBayController(templates, renderer, 7);
    expect(cabin.isMounted).toBe(false);
    expect(cabin.getState().exteriorGlassHidden).toBe(false);

    cabin.mount();
    const mountedState = cabin.getState();
    expect(mountedState.mounted).toBe(true);
    expect(mountedState.exteriorGlassHidden).toBe(true);
    expect(mountedState.innerGlassDepthWrite).toBe(false);
    expect(mountedState.innerGlassDepthTest).toBe(true);
    expect(mountedState.innerGlassRenderOrder).toBe(10);
    expect(mountedState.innerGlassOpacity).toBeCloseTo(0.14, 4);

    cabin.unmount();
    expect(cabin.isMounted).toBe(false);
    expect(cabin.getState().exteriorGlassHidden).toBe(false);

    cabin.dispose();
    renderer.dispose();
    registry.disposeAll();
    expect(registry.getCounts().geometries).toBe(0);
  });

  it('preserves clock, arcSM, and city seed continuity across camera switches and toggles cabin bay on demand', () => {
    const fixture = createCorridorFixture(false);
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      initialWallTimeMs: 1000,
      initialCamera: 'forward',
      randomSeed: 777123,
    });
    engine.mount();

    // Advance 25 seconds into the run
    const s1 = engine.step(26_000);
    expect(s1.scriptTimeMs).toBe(25_000);
    expect(s1.arcSM).toBeGreaterThan(300);
    expect(s1.cabin.mounted).toBe(false);
    expect(s1.camera.fovDeg).toBe(CAMERA_OPTICAL_SPECS.forward.fovDeg);
    expect(s1.camera.nearM).toBe(CAMERA_OPTICAL_SPECS.forward.nearM);

    // Switch to side_window: clock, arcSM, and seed MUST remain unchanged; cabin mounts and hides exterior glass
    engine.setCamera('side_window', true);
    const s2 = engine.getState();
    expect(s2.scriptTimeMs).toBe(s1.scriptTimeMs);
    expect(s2.arcSM).toBe(s1.arcSM);
    expect(s2.randomSeed).toBe(777123);
    expect(s2.cabin.mounted).toBe(true);
    expect(s2.cabin.exteriorGlassHidden).toBe(true);
    expect(s2.cabin.innerGlassDepthWrite).toBe(false);
    expect(s2.cabin.innerGlassRenderOrder).toBe(10);
    expect(s2.camera.nearM).toBe(0.08);
    expect(s2.camera.fovDeg).toBe(54);

    // Toggle side window left -> right without disturbing clock
    const leftTargetZ = s2.camera.target.z;
    const leftTargetX = s2.camera.target.x;
    engine.setSideWindowSide('right', true);
    const s2Right = engine.getState();
    expect(s2Right.scriptTimeMs).toBe(s1.scriptTimeMs);
    expect(s2Right.camera.sideWindowSide).toBe('right');
    expect(
      Math.hypot(s2Right.camera.target.x - leftTargetX, s2Right.camera.target.z - leftTargetZ),
    ).toBeGreaterThan(5);

    // Switch to platform_side & k0_overview: cabin unmounts, clock stays continuous
    engine.setCamera('platform_side', true);
    const s3 = engine.getState();
    expect(s3.scriptTimeMs).toBe(s1.scriptTimeMs);
    expect(s3.cabin.mounted).toBe(false);
    expect(s3.cabin.exteriorGlassHidden).toBe(false);
    expect(s3.camera.fovDeg).toBe(45);

    engine.setCamera('k0_overview', true);
    const s4 = engine.getState();
    expect(s4.scriptTimeMs).toBe(s1.scriptTimeMs);
    expect(s4.cabin.mounted).toBe(false);

    // Verify D3D-1 door gate stays closed at arrival checkpoint K4 when schematic
    engine.seekCheckpoint(27_000, 'K4');
    const atK4 = engine.getState();
    expect(atK4.doorSyncAllowed).toBe(false);
    expect(atK4.doorFraction).toBe(0);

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

  it('supports deterministic W3-S2 regression hook across four lighting presets and keeps draw calls/triangles within budget', () => {
    const fixture = createCorridorFixture(false);
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      initialWallTimeMs: 0,
    });
    engine.mount();

    const hook = engine.getRegressionHook();
    for (const preset of LIGHTING_PRESETS) {
      const stats = hook.applyDeterministicState({
        checkpointName: 'K2',
        lightingPreset: preset,
        cameraPreset: 'side_window',
        sideWindowSide: 'left',
        qualityTier: 'default',
        randomSeed: 4242,
        width: 1920,
        height: 1080,
        dpr: 1,
      });

      expect(stats.deterministicLocked).toBe(true);
      expect(stats.resolution).toEqual({ width: 1920, height: 1080, dpr: 1 });
      expect(stats.drawCalls).toBeGreaterThan(0);
      expect(stats.drawCalls).toBeLessThanOrEqual(400);
      expect(stats.triangles).toBeGreaterThan(0);
      expect(stats.triangles).toBeLessThanOrEqual(1_000_000);
      expect(stats.exposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
      expect(stats.exposure).toBeLessThanOrEqual(EXPOSURE_MAX);
      expect(stats.cabinMounted).toBe(true);
      // GPU timer query unavailable in headless mode => MUST be explicitly null
      expect(stats.gpuTimerQueryMs).toBeNull();
    }

    // Disjoint timer query also forces gpuTimerQueryMs to null
    hook.recordGpuTimerSample(4.2, false);
    hook.recordGpuTimerSample(null, true);
    expect(hook.getTelemetry().gpuTimerQueryMs).toBeNull();
    expect(hook.getTelemetry().gpuTimerDisjoint).toBe(true);

    // Real empirical percentiles (not 1000/fps)
    const p = computePercentiles([10, 12, 14, 16, 20]);
    expect(p?.p50).toBe(14);
    expect(p?.p95).toBeCloseTo(19.2, 4);
    expect(p?.max).toBe(20);

    engine.dispose();
  });

  it('handles 10 full engine mount/dispose cycles with zero leaked GPU resources and degrades cleanly without WebGL2', () => {
    const fixture = createCorridorFixture(false);
    const engine = createRailSceneEngine({
      ...fixture,
      headless: true,
      initialWallTimeMs: 0,
    });

    for (let i = 0; i < 10; i += 1) {
      engine.mount();
      engine.setCamera(i % 2 === 0 ? 'side_window' : 'forward', true);
      engine.step(i * 1000);
      expect(engine.getState().resourceCounts.geometries).toBeGreaterThan(0);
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

    // Missing WebGL2 graceful fallback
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
    // Stepping while degraded must remain safe and never throw
    expect(() => noGlEngine.step(500)).not.toThrow();
    noGlEngine.dispose();
  }, 20_000);
});
