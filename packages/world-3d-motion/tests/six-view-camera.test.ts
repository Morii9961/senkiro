import type { TerrainGridData } from '@senkiro/city-3d-core';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  BoxCollider,
  buildSmoothTrack,
  CAB_EYE_LOCAL,
  type CameraWorld,
  CameraWorldError,
  type CarFrame,
  ConsistKinematics,
  composeGroundSamplers,
  createCameraInputHandlers,
  createTerrainGroundSampler,
  doorCentersFromLeaves,
  FOV_MAX_DEG,
  FOV_MIN_DEG,
  SEAT_EYE_LOCAL,
  SIX_VIEW_MODES,
  SixViewCamera,
  WalkableSurfaceSampler,
} from '../src/index.ts';
import { straightArcStraight } from './helpers.ts';

const DT = 1 / 60;

/** Eleven static car frames along +X, car 0 in front, with an optional roll on every car. */
function staticCars(rollRad = 0): readonly CarFrame[] {
  return Array.from({ length: 11 }, (_, i) => {
    const q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), rollRad);
    return { matrix: new Matrix4().compose(new Vector3(-20 * i, 30, 0), q, new Vector3(1, 1, 1)) };
  });
}

function run(cam: SixViewCamera, seconds: number, world: CameraWorld): void {
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    cam.update(DT, world);
  }
}

function viewDir(cam: SixViewCamera): Vector3 {
  return new Vector3(0, 0, -1).applyQuaternion(cam.camera.quaternion);
}

function localToWorld(world: CameraWorld, car: number, x: number, y: number, z: number): Vector3 {
  const m = world.cars?.[car]?.matrix as Matrix4;
  return new Vector3(x, y, z).applyMatrix4(m);
}

describe('mode set and FOV', () => {
  it('offers exactly the six V3 views', () => {
    expect(SIX_VIEW_MODES).toEqual([
      'free_fly',
      'chase_360',
      'cab_look',
      'interior_roam',
      'door_window',
      'platform_walk',
    ]);
  });

  it('keeps the wheel FOV steplessly inside [25°, 92°]', () => {
    const world = { cars: staticCars() };
    const cam = new SixViewCamera({ initialMode: 'cab_look' });
    cam.update(DT, world);
    cam.input.wheelDelta = 50_000;
    run(cam, 3, world);
    expect(cam.fovTargetDeg).toBe(FOV_MAX_DEG);
    expect(cam.camera.fov).toBe(FOV_MAX_DEG);
    cam.input.wheelDelta = -50_000;
    run(cam, 3, world);
    expect(cam.camera.fov).toBe(FOV_MIN_DEG);
    cam.input.wheelDelta = 120;
    cam.update(DT, world);
    expect(cam.fovTargetDeg).toBeGreaterThan(FOV_MIN_DEG);
    expect(cam.fovTargetDeg).toBeLessThan(30);
  });
});

describe('critically damped view transitions', () => {
  it('switches chase → cab on a running train without a single-frame jump', () => {
    const track = buildSmoothTrack(straightArcStraight(300, 1.2, 600, 600));
    const consist = new ConsistKinematics(track);
    let s = 400;
    const cam = new SixViewCamera({ initialMode: 'chase_360' });
    const step = () => {
      s += 20 * DT;
      consist.update({ headChainageM: s, speedMps: 20, accelMps2: 0 }, DT);
      cam.update(DT, { cars: consist.cars });
    };
    for (let i = 0; i < 120; i += 1) {
      step();
    }
    const before = cam.pose.position.clone();
    const startGap = before.distanceTo(
      new Vector3(...CAB_EYE_LOCAL).applyMatrix4(consist.cars[0]?.matrix as Matrix4),
    );
    expect(startGap).toBeGreaterThan(20);
    cam.setMode('cab_look');
    expect(cam.transitioning).toBe(true);
    step();
    // The first blended frame barely leaves the old pose (zero initial blend velocity).
    expect(cam.pose.position.distanceTo(before)).toBeLessThan(0.5);
    let prev = cam.pose.position.clone();
    let maxStep = 0;
    for (let i = 0; i < 240; i += 1) {
      step();
      maxStep = Math.max(maxStep, cam.pose.position.distanceTo(prev));
      prev = cam.pose.position.clone();
    }
    expect(maxStep).toBeLessThan(startGap / 8);
    expect(cam.transitioning).toBe(false);
    const eye = new Vector3(...CAB_EYE_LOCAL).applyMatrix4(consist.cars[0]?.matrix as Matrix4);
    expect(cam.pose.position.distanceTo(eye)).toBeLessThan(1e-9);
  });

  it('requires the train for train-bound views and says so', () => {
    const cam = new SixViewCamera({ initialMode: 'interior_roam' });
    expect(() => cam.update(DT, {})).toThrow(CameraWorldError);
  });
});

describe('③ cab_look', () => {
  it('sits at the driver eye, follows the car roll and recentres in one call', () => {
    const world = { cars: staticCars(0.03) };
    const cam = new SixViewCamera({ initialMode: 'cab_look' });
    run(cam, 1, world);
    const eye = localToWorld(world, 0, 8.437, 2.631, -0.483);
    expect(cam.camera.position.distanceTo(eye)).toBeLessThan(1e-9);
    const carQ = new Quaternion();
    world.cars?.[0]?.matrix.decompose(new Vector3(), carQ, new Vector3());
    const forward = new Vector3(1, 0, 0).applyQuaternion(carQ);
    expect(viewDir(cam).dot(forward)).toBeGreaterThan(0.999);
    const camUp = new Vector3(0, 1, 0).applyQuaternion(cam.camera.quaternion);
    const carUp = new Vector3(0, 1, 0).applyQuaternion(carQ);
    expect(camUp.dot(carUp)).toBeGreaterThan(0.999);
    cam.input.rotateDx = 300;
    run(cam, 1, world);
    const right = new Vector3(0, 0, 1).applyQuaternion(carQ);
    expect(viewDir(cam).dot(right)).toBeGreaterThan(0.5);
    cam.resetLook();
    run(cam, 1.5, world);
    expect(viewDir(cam).dot(forward)).toBeGreaterThan(0.999);
  });
});

describe('④ interior_roam and ⑤ door_window', () => {
  it('switches among cars 1–11, walks the aisle and sits on either bench', () => {
    const world = { cars: staticCars() };
    const cam = new SixViewCamera({ initialMode: 'interior_roam' });
    cam.selectCar(5);
    run(cam, 2, world);
    expect(cam.selectedCarNumber).toBe(5);
    expect(cam.camera.position.distanceTo(localToWorld(world, 4, 0, 2.75, 0))).toBeLessThan(1e-6);
    cam.input.keys.forward = true;
    run(cam, 20, world);
    cam.input.keys.forward = false;
    expect(cam.camera.position.distanceTo(localToWorld(world, 4, 8.6, 2.75, 0))).toBeLessThan(1e-3);
    cam.sit('R');
    run(cam, 3, world);
    expect(cam.isSeated).toBe(true);
    const seat = localToWorld(world, 4, SEAT_EYE_LOCAL.x, SEAT_EYE_LOCAL.y, SEAT_EYE_LOCAL.zAbs);
    expect(cam.camera.position.distanceTo(seat)).toBeLessThan(1e-5);
    expect(viewDir(cam).dot(new Vector3(0, 0, -1))).toBeGreaterThan(0.999);
    cam.sit('L');
    run(cam, 3, world);
    expect(
      cam.camera.position.distanceTo(localToWorld(world, 4, -0.218, 2.297, -1.024)),
    ).toBeLessThan(1e-5);
    // Walking keys stand the passenger up.
    cam.input.keys.back = true;
    cam.update(DT, world);
    cam.input.keys.back = false;
    expect(cam.isSeated).toBe(false);
    expect(() => cam.selectCar(0)).toThrow(RangeError);
    expect(() => cam.selectCar(12)).toThrow(RangeError);
  });

  it('stands at a left or right door window looking out', () => {
    const world = { cars: staticCars() };
    const cam = new SixViewCamera({ initialMode: 'door_window' });
    cam.selectCar(3);
    cam.setDoorIndex(2);
    run(cam, 2, world);
    expect(cam.camera.position.distanceTo(localToWorld(world, 2, -2.4, 2.7, -1.15))).toBeLessThan(
      1e-6,
    );
    expect(viewDir(cam).dot(new Vector3(0, 0, -1))).toBeGreaterThan(0.999);
    cam.setDoorSide('R');
    run(cam, 4, world);
    expect(cam.camera.position.distanceTo(localToWorld(world, 2, -2.4, 2.7, 1.15))).toBeLessThan(
      1e-6,
    );
    expect(viewDir(cam).dot(new Vector3(0, 0, 1))).toBeGreaterThan(0.999);
    expect(() => cam.setDoorIndex(5)).toThrow(RangeError);
    expect(
      doorCentersFromLeaves({
        door_L1_a: -8,
        door_L1_b: -7,
        door_L2_a: -3,
        door_L2_b: -2,
        door_L3_a: 2,
        door_L3_b: 3,
        door_L4_a: 7,
        door_L4_b: 8,
      }),
    ).toEqual([-7.5, -2.5, 2.5, 7.5]);
  });
});

describe('② chase_360 anti-clipping', () => {
  it('pulls in before a wall instantly and pushes back out smoothly', () => {
    const cars = staticCars();
    const cam = new SixViewCamera({ initialMode: 'chase_360' });
    run(cam, 3, { cars });
    expect(cam.chaseDistanceM).toBeCloseTo(42, 3);
    const target = localToWorld({ cars }, 0, 0, 2, 0);
    const toCam = cam.camera.position.clone().sub(target).normalize();
    // A 2 m thick wall slab 15 m from the target, across the camera line.
    const wallCentre = target.clone().addScaledVector(toCam, 16);
    const wall = new BoxCollider([
      {
        center: wallCentre,
        halfSize: new Vector3(1, 30, 30),
        quaternion: new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), toCam),
      },
    ]);
    cam.update(DT, { cars, collider: wall });
    expect(cam.chaseDistanceM).toBeLessThan(15);
    const dir = cam.camera.position.clone().sub(target);
    expect(wall.raycast(target, dir.clone().normalize(), dir.length())).toBeNull();
    // Wall removed: distance recovers without a jump.
    let prev = cam.chaseDistanceM;
    let maxStep = 0;
    for (let i = 0; i < 300; i += 1) {
      cam.update(DT, { cars });
      maxStep = Math.max(maxStep, cam.chaseDistanceM - prev);
      prev = cam.chaseDistanceM;
    }
    expect(maxStep).toBeLessThan(1.5);
    expect(cam.chaseDistanceM).toBeCloseTo(42, 2);
  });

  it('orbits 360° around the followed car', () => {
    const cars = staticCars();
    const cam = new SixViewCamera({ initialMode: 'chase_360' });
    run(cam, 2, { cars });
    const target = localToWorld({ cars }, 0, 0, 2, 0);
    const a = cam.camera.position.clone().sub(target);
    cam.input.rotateDx = Math.PI / 0.006;
    run(cam, 3, { cars });
    const b = cam.camera.position.clone().sub(target);
    a.y = 0;
    b.y = 0;
    expect(a.normalize().dot(b.normalize())).toBeLessThan(-0.99);
  });
});

describe('① free_fly', () => {
  it('flies along an arc to any hub and lands exactly on it', () => {
    const cam = new SixViewCamera({ initialMode: 'free_fly' });
    run(cam, 1, {});
    const startY = cam.camera.position.y;
    const hub = new Vector3(3000, 0, -2000);
    cam.flyTo(hub, { distanceM: 300, pitchRad: 0.5 });
    let maxY = 0;
    for (let i = 0; i < 60 * 9; i += 1) {
      cam.update(DT, {});
      maxY = Math.max(maxY, cam.camera.position.y);
    }
    expect(maxY).toBeGreaterThan(startY + 500);
    const expected = hub.clone().add(new Vector3(0, 300 * Math.sin(0.5), 0));
    expect(Math.abs(cam.camera.position.y - expected.y)).toBeLessThan(1e-6);
    expect(cam.camera.position.distanceTo(hub)).toBeCloseTo(300, 6);
  });

  it('moves the pivot with WASD and never dives below the ground', () => {
    const ground = { heightAt: () => 50 };
    const cam = new SixViewCamera({ initialMode: 'free_fly' });
    run(cam, 1, { ground });
    const before = cam.camera.position.clone();
    const view = viewDir(cam);
    view.y = 0;
    view.normalize();
    cam.input.keys.forward = true;
    run(cam, 1, { ground });
    cam.input.keys.forward = false;
    const moved = cam.camera.position.clone().sub(before);
    expect(moved.dot(view)).toBeGreaterThan(50);
    cam.input.wheelDelta = -20_000;
    cam.input.rotateDy = -10_000;
    run(cam, 3, { ground });
    expect(cam.camera.position.y).toBeGreaterThanOrEqual(52 - 1e-9);
  });
});

describe('⑥ platform_walk', () => {
  const platform = new WalkableSurfaceSampler([
    {
      id: 'platform',
      centerX: 0,
      centerZ: 0,
      axisX: 1,
      axisZ: 0,
      halfLength: 100,
      halfWidth: 4,
      heightY: 1.1,
    },
    {
      id: 'track-bed',
      centerX: 0,
      centerZ: 0,
      axisX: 1,
      axisZ: 0,
      halfLength: 100,
      halfWidth: 30,
      heightY: 0,
    },
  ]);
  const wall = new BoxCollider([
    { center: new Vector3(12, 2, 0), halfSize: new Vector3(0.5, 3, 10) },
  ]);
  const sockets = [{ stationId: 'station-x', position: new Vector3(-20, 1.1, 0), radiusM: 2 }];

  function walker(entered: string[], yawRad: number) {
    const cam = new SixViewCamera({
      initialMode: 'free_fly',
      onEnterStationExplorer: (id) => entered.push(id),
    });
    const world: CameraWorld = {
      ground: platform,
      collider: wall,
      stationExplorerSockets: sockets,
    };
    cam.update(DT, world);
    cam.setMode('platform_walk', { position: new Vector3(0, 0, 0), yawRad });
    run(cam, 4, world);
    return { cam, world };
  }

  it('stands on the platform deck at eye height', () => {
    const { cam } = walker([], 0);
    expect(cam.walker.groundY).toBe(1.1);
    expect(cam.camera.position.y).toBeCloseTo(2.7, 6);
  });

  it('blocks walls and the drop off the platform edge', () => {
    // Face +X (yaw −π/2) and walk into the wall at x = 11.5.
    const { cam, world } = walker([], -Math.PI / 2);
    cam.input.keys.forward = true;
    run(cam, 15, world);
    cam.input.keys.forward = false;
    expect(cam.walker.x).toBeLessThan(11.5);
    expect(cam.walker.x).toBeGreaterThan(10.5);
    // Strafe towards +Z: the platform edge at z = 4 is a 1.1 m drop and must hold.
    cam.input.keys.right = true;
    run(cam, 10, world);
    cam.input.keys.right = false;
    expect(cam.walker.z).toBeLessThanOrEqual(4);
    expect(cam.walker.groundY).toBe(1.1);
  });

  it('fires onEnterStationExplorer once per approach to the stair socket', () => {
    const entered: string[] = [];
    // Face −X (yaw +π/2) towards the stair socket at x = −20 (radius 2 m) and walk 19.6 m.
    const { cam, world } = walker(entered, Math.PI / 2);
    cam.input.keys.forward = true;
    run(cam, 14, world);
    cam.input.keys.forward = false;
    expect(cam.walker.x).toBeCloseTo(-19.6, 6);
    expect(entered).toEqual(['station-x']);
    // Standing inside the radius does not fire again.
    run(cam, 2, world);
    expect(entered).toEqual(['station-x']);
    // Leave beyond 1.5 × radius, come back: a second, separate approach.
    cam.input.keys.back = true;
    run(cam, 5, world);
    cam.input.keys.back = false;
    cam.input.keys.forward = true;
    run(cam, 5, world);
    cam.input.keys.forward = false;
    expect(entered).toEqual(['station-x', 'station-x']);
  });
});

describe('ground samplers', () => {
  it('maps scene (x, z) through the pack origin onto terrain.bin grids', () => {
    const grid: TerrainGridData = {
      epsg: 6677,
      tile: { tx: 0, ty: 0 },
      packScope: true,
      meta: {
        cityId: 'fixture',
        attributionIds: ['fixture'],
      } as unknown as TerrainGridData['meta'],
      originEasting: 1000,
      originNorthing: 2000,
      spacingM: 5,
      cols: 3,
      rows: 3,
      heights: new Float32Array([10, 11, 12, 20, 21, 22, Number.NaN, 31, 32]),
    };
    const sampler = createTerrainGroundSampler([grid], { easting: 900, northing: 2100 });
    // Scene (110, 95) → easting 1010, northing 2005 → column 2, row 1.
    expect(sampler.heightAt(110, 95)).toBeCloseTo(22, 6);
    expect(sampler.heightAt(102.5, 97.5)).toBeCloseTo(15.5, 5);
    expect(sampler.heightAt(0, 0)).toBeNull();
    // Next to the no-data sample (row 2, column 0) the bilinear cell is incomplete.
    expect(sampler.heightAt(101, 91)).toBeNull();
    const composed = composeGroundSamplers({ heightAt: () => null }, sampler);
    expect(composed.heightAt(110, 95)).toBeCloseTo(22, 6);
  });
});

describe('input handlers', () => {
  it('maps drags, wheel units and WASD/QE/Shift', () => {
    const cam = new SixViewCamera();
    const h = createCameraInputHandlers(cam.input);
    h.onPointerDown({ clientX: 10, clientY: 10, button: 0 });
    h.onPointerMove({ clientX: 25, clientY: 4, button: 0 });
    h.onPointerUp({ clientX: 25, clientY: 4, button: 0 });
    expect(cam.input.rotateDx).toBe(15);
    expect(cam.input.rotateDy).toBe(-6);
    h.onPointerDown({ clientX: 0, clientY: 0, button: 2 });
    h.onPointerMove({ clientX: 3, clientY: 4, button: 2 });
    expect(cam.input.panDx).toBe(3);
    h.onWheel({ deltaY: 3, deltaMode: 1, ctrlKey: true, altKey: false });
    expect(cam.input.wheelDelta).toBe(48);
    expect(cam.input.wheelAdjustsFov).toBe(true);
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft']) {
      h.onKeyDown({ code });
    }
    expect(Object.values(cam.input.keys).every(Boolean)).toBe(true);
    h.onBlur();
    expect(Object.values(cam.input.keys).some(Boolean)).toBe(false);
  });
});
