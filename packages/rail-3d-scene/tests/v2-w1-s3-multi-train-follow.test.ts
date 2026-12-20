import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  createMultiTrainSchedule,
  createTokyoV2SandboxServices,
  SHINJUKU_TRACK_14_PLATFORM,
  type StationLiveBoardSnapshot,
  sampleCorridor,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import {
  FreeCameraRig,
  MultiTrainSceneDriver,
  pickAndFollowTrain,
  pickTrainAt,
  StationBoardBroadcaster,
  sampleCorridorExtended,
} from '../src/sim/v2-camera-sim.ts';

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const yamanote = buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations);
const chuoRapid = buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations);
const shinkansenVista = buildCleanedCorridor(
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  segments,
  kantoStations,
);
const makeSchedule = () =>
  createMultiTrainSchedule(createTokyoV2SandboxServices({ yamanote, chuoRapid, shinkansenVista }));

function cameraAbove(anchor: { x: number; y: number; z: number }) {
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);
  camera.position.set(anchor.x, anchor.y + 120, anchor.z + 0.01);
  camera.lookAt(anchor.x, anchor.y, anchor.z);
  camera.updateMatrixWorld(true);
  return camera;
}

describe('V2-W1-S3 M2 · multi-consist scene driver', () => {
  it('instances every consist (E235 ×24, E233 ×4, N700S ×1) along the cleaned corridors', () => {
    const driver = new MultiTrainSceneDriver(makeSchedule());
    const states = driver.update(8 * 3600);
    expect(states).toHaveLength(29);
    expect(driver.trainIds).toHaveLength(29);
    expect(driver.root.children).toHaveLength(8);
    const outerBodies = driver.root.getObjectByName('yamanote-outer:bodies') as THREE.InstancedMesh;
    expect(outerBodies.count).toBe(12 * 11);
    // Every car body centre stays on (or extrapolated from) its corridor centreline.
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let i = 0; i < outerBodies.count; i++) {
      outerBodies.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      const state = states.find((s) => s.trainId === `yamanote-outer#${Math.floor(i / 11)}`);
      const centre = sampleCorridor(yamanote, state?.arcSM ?? 0);
      expect(Math.hypot(p.x - centre.x, p.z - centre.z)).toBeLessThan(115);
    }
    // Anchors carry heading along the direction of travel.
    for (const id of driver.trainIds) {
      const a = driver.getTrainAnchor(id);
      expect(a?.headingDeg).toBeGreaterThanOrEqual(0);
      expect(a?.headingDeg).toBeLessThan(360);
      expect(a?.state.scheduleMode).toBe('frequency_simulation');
    }
    driver.dispose();
  });

  it('extrapolates past open-line ends so terminal consists are not squashed', () => {
    const end = sampleCorridor(chuoRapid, chuoRapid.lengthM);
    const beyond = sampleCorridorExtended(chuoRapid, chuoRapid.lengthM + 50);
    expect(Math.hypot(beyond.x - end.x, beyond.z - end.z)).toBeCloseTo(50, 6);
  });

  it('picks a clicked train and follows it smoothly while it moves', () => {
    const driver = new MultiTrainSceneDriver(makeSchedule());
    driver.update(9 * 3600);
    const id = 'yamanote-inner#5';
    const anchor = driver.getTrainAnchor(id);
    expect(anchor).not.toBeNull();
    if (!anchor) {
      return;
    }
    const camera = cameraAbove(anchor);
    expect(pickTrainAt(driver, camera, 0, 0)?.trainId).toBe(id);
    expect(pickTrainAt(driver, camera, 2, 0)).toBeNull();

    const rig = new FreeCameraRig();
    expect(pickAndFollowTrain(rig, driver, camera, 0, 0)).toBe(id);
    expect(rig.followingId).toBe(id);
    let t = 9 * 3600;
    for (let i = 0; i < 240; i++) {
      t += 1 / 60;
      driver.update(t);
      rig.update(1 / 60);
    }
    const now = driver.getTrainAnchor(id);
    const snap = rig.snapshot();
    expect(Math.hypot(snap.target.x - (now?.x ?? 0), snap.target.z - (now?.z ?? 0))).toBeLessThan(
      1e-6,
    );
    // Free 360° orbit around the followed train.
    rig.rotateBy(180, 0);
    for (let i = 0; i < 120; i++) {
      t += 1 / 60;
      driver.update(t);
      rig.update(1 / 60);
    }
    expect(rig.followingId).toBe(id);
    // Disposing the driver ends the follow on the next frame.
    driver.dispose();
    rig.update(1 / 60);
    expect(rig.followingId).toBeNull();
  });

  it('returns GPU and scene resources to zero across 10 create/dispose cycles', () => {
    const parent = new THREE.Scene();
    for (let i = 0; i < 10; i++) {
      const driver = new MultiTrainSceneDriver(makeSchedule());
      parent.add(driver.root);
      driver.update(i * 37);
      const counts = driver.getGpuCounts();
      expect(counts.geometries).toBe(8);
      expect(counts.materials).toBe(8);
      driver.dispose();
      driver.dispose();
      expect(driver.getGpuCounts()).toEqual({
        geometries: 0,
        materials: 0,
        textures: 0,
        renderTargets: 0,
        timerQueries: 0,
        domListeners: 0,
        inFlightJobs: 0,
      });
      expect(parent.children).toHaveLength(0);
      expect(driver.getTrainAnchor('yamanote-outer#0')).toBeNull();
      expect(() => driver.update(0)).toThrow(/disposed/);
    }
  });
});

describe('V2-W1-S3 M2 · StationLiveBoardSnapshot broadcasting', () => {
  it('emits only state changes for Shinjuku track 14 through a full call', () => {
    const schedule = makeSchedule();
    const broadcaster = new StationBoardBroadcaster(schedule);
    const seen: StationLiveBoardSnapshot[] = [];
    const all: string[] = [];
    const off = broadcaster.subscribe(SHINJUKU_TRACK_14_PLATFORM.platformId, (s) => seen.push(s));
    broadcaster.subscribe('*', (s) => all.push(s.platformId));
    expect(broadcaster.listenerCount).toBe(2);
    let ticks = 0;
    for (let t = 6 * 3600; t < 6 * 3600 + 600; t += 0.1) {
      broadcaster.tick(t);
      ticks += 1;
    }
    expect(seen.length).toBeGreaterThan(5);
    expect(seen.length).toBeLessThan(ticks / 4);
    const phases = seen.map((s) => s.boardPhase).filter((p, i, a) => i === 0 || a[i - 1] !== p);
    expect(phases).toEqual(expect.arrayContaining(['approaching', 'stopped', 'departing', 'idle']));
    expect(
      seen.every((s) => s.scheduleMode === 'frequency_simulation' && s.trackNumber === '14'),
    ).toBe(true);
    expect(new Set(all)).toEqual(new Set(broadcaster.platformIds));
    expect(
      broadcaster.latest(SHINJUKU_TRACK_14_PLATFORM.platformId)?.platformClock.secondDeg,
    ).toBeTypeOf('number');
    off();
    expect(broadcaster.listenerCount).toBe(1);
    broadcaster.dispose();
    expect(broadcaster.listenerCount).toBe(0);
    expect(broadcaster.tick(0)).toBe(0);
    expect(() => broadcaster.subscribe('*', () => {})).toThrow(/disposed/);
    expect(() => new StationBoardBroadcaster(schedule).subscribe('nope', () => {})).toThrow(
      RangeError,
    );
  });
});
