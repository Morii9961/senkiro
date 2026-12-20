import { TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import { TOKYO_HUB_FLY_TO_ANCHORS, TOKYO_HUB_IDS } from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import { GpuResourceRegistry } from '../src/gpu/lifecycle.ts';
import {
  bindFreeCameraControls,
  createDioramaShots,
  FreeCameraRig,
  prefersReducedMotion,
} from '../src/sim/v2-camera-sim.ts';

const origin = TOKYO_CORRIDOR_FRAME.origin;
const hubLocal = (hub: (typeof TOKYO_HUB_IDS)[number]) => {
  const { eastM, northM } = TOKYO_HUB_FLY_TO_ANCHORS[hub].epsg6677;
  return { x: eastM - origin.eastM, z: origin.northM - northM };
};

/** Minimal EventTarget that records listener counts. */
class FakeTarget {
  readonly listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    this.listeners.get(type)?.delete(listener);
  }
  get count() {
    let n = 0;
    for (const set of this.listeners.values()) {
      n += set.size;
    }
    return n;
  }
  emit(type: string, event: Record<string, unknown>) {
    for (const listener of this.listeners.get(type) ?? []) {
      (listener as (e: unknown) => void)(event);
    }
  }
}

const settle = (rig: FreeCameraRig, seconds = 3) => {
  for (let i = 0; i < seconds * 60; i++) {
    rig.update(1 / 60);
  }
  return rig.snapshot();
};

describe('V2-W1-S3 M2 · sandbox_orbit free camera', () => {
  it('orbits with damping: partial response per frame, full convergence over time', () => {
    const rig = new FreeCameraRig({ initialAzimuthDeg: 0, initialTiltDeg: 45 });
    rig.rotate(100, 0);
    const first = rig.update(1 / 60);
    expect(first.azimuthDeg).toBeLessThan(0);
    expect(first.azimuthDeg).toBeGreaterThan(-28.6); // not yet the full −0.5 rad
    const settled = settle(rig);
    expect(settled.azimuthDeg).toBeCloseTo((-0.5 * 180) / Math.PI, 3);
  });

  it('clamps tilt to 12°–85° and transitions smoothly with setTilt', () => {
    const rig = new FreeCameraRig({ initialTiltDeg: 45 });
    rig.rotate(0, 100_000);
    expect(settle(rig).tiltDeg).toBeCloseTo(85, 6);
    rig.rotate(0, -100_000);
    expect(settle(rig).tiltDeg).toBeCloseTo(12, 6);
    rig.setTilt(60);
    const mid = rig.update(1 / 60).tiltDeg;
    expect(mid).toBeGreaterThan(12);
    expect(mid).toBeLessThan(60);
    expect(settle(rig).tiltDeg).toBeCloseTo(60, 3);
    rig.setTilt(5);
    expect(settle(rig).tiltDeg).toBeCloseTo(12, 6);
  });

  it('pans in the ground plane and dollies with clamped distance', () => {
    const rig = new FreeCameraRig({ initialAzimuthDeg: 0, initialDistanceM: 1000 });
    rig.pan(100, 0, 800); // drag right → pivot moves west (camera faces north)
    const panned = settle(rig);
    expect(panned.target.x).toBeLessThan(0);
    expect(panned.target.z).toBeCloseTo(0, 6);
    expect(panned.target.y).toBe(0);
    rig.dolly(500);
    expect(settle(rig).distanceM).toBeGreaterThan(1000);
    rig.dolly(-1e7);
    expect(settle(rig).distanceM).toBeCloseTo(8, 6);
    rig.dolly(1e7);
    expect(settle(rig).distanceM).toBeCloseTo(40_000, 3);
  });

  it('never goes below terrain: anti-penetration callback receives EPSG:6677 east/north', () => {
    const calls: [number, number][] = [];
    const rig = new FreeCameraRig({
      initialDistanceM: 100,
      initialTiltDeg: 12,
      sampleGroundElevationTpM: (east, north) => {
        calls.push([east, north]);
        return 500;
      },
    });
    rig.flyToHub('shinjuku');
    const snap = settle(rig);
    expect(rig.groundSamples).toBeGreaterThan(0);
    expect(snap.position.y).toBeGreaterThanOrEqual(501.5 - 1e-9);
    const hub = TOKYO_HUB_FLY_TO_ANCHORS.shinjuku.epsg6677;
    expect(
      calls.some(([e, n]) => Math.abs(e - hub.eastM) < 1e-6 && Math.abs(n - hub.northM) < 1e-6),
    ).toBe(true);
    expect(snap.target.y).toBe(500); // fly-to pivot sits on the sampled ground
    rig.swoop();
    const low = settle(rig);
    expect(low.tiltDeg).toBeCloseTo(12, 6);
    expect(low.distanceM).toBeCloseTo(140, 6);
    expect(low.position.y).toBeCloseTo(500 + 140 * Math.sin((12 * Math.PI) / 180), 6);
    expect(low.groundClamped).toBe(false);

    // Pivot below a ridge: the 12° low orbit would put the eye inside the hill → lifted out.
    const ridge = new FreeCameraRig({
      initialTarget: { x: 0, y: 0, z: 0 },
      initialDistanceM: 100,
      initialTiltDeg: 12,
      sampleGroundElevationTpM: () => 50,
    });
    const lifted = ridge.update(1 / 60);
    expect(lifted.groundClamped).toBe(true);
    expect(lifted.position.y).toBeCloseTo(51.5, 9);
  });

  it('flies smoothly to each of the eight hubs, instantly under prefers-reduced-motion', () => {
    const rig = new FreeCameraRig();
    for (const hub of TOKYO_HUB_IDS) {
      rig.flyToHub(hub);
      expect(rig.flying).toBe(true);
      const mid = rig.update(0.8);
      expect(mid.flying).toBe(true);
      const end = settle(rig, 2);
      expect(end.flying).toBe(false);
      expect(end.target.x).toBeCloseTo(hubLocal(hub).x, 6);
      expect(end.target.z).toBeCloseTo(hubLocal(hub).z, 6);
      expect(end.distanceM).toBeCloseTo(900, 6);
    }
    const reduced = new FreeCameraRig({ reducedMotion: true });
    reduced.flyToHub('ueno');
    expect(reduced.flying).toBe(false);
    expect(reduced.snapshot().target.x).toBeCloseTo(hubLocal('ueno').x, 6);
    // Turning reduced motion on mid-flight lands immediately.
    rig.flyToHub('tokyo');
    rig.update(0.1);
    rig.setReducedMotion(true);
    expect(rig.flying).toBe(false);
    expect(rig.snapshot().target.x).toBeCloseTo(hubLocal('tokyo').x, 6);
  });

  it('lets user input interrupt a flight and Home return to the initial view', () => {
    const rig = new FreeCameraRig({ initialTarget: { x: 10, y: 0, z: 20 } });
    rig.flyToHub('ikebukuro');
    rig.update(0.3);
    rig.rotate(10, 0);
    expect(rig.flying).toBe(false);
    rig.reset();
    const home = settle(rig);
    expect(home.target).toEqual({ x: 10, y: 0, z: 20 });
  });

  it('follows a moving train: orbit/dolly stay free, panning away releases the lock', () => {
    const rig = new FreeCameraRig();
    const anchor = { x: 0, y: 5, z: 0 };
    const provider = vi.fn(() => ({ ...anchor }));
    expect(rig.followTrain('yamanote-outer#3', provider)).toBe(true);
    for (let i = 0; i < 120; i++) {
      anchor.x += 0.4; // 24 m/s at 60 Hz
      rig.update(1 / 60);
    }
    const tracked = rig.snapshot();
    expect(tracked.followingId).toBe('yamanote-outer#3');
    expect(Math.hypot(tracked.target.x - anchor.x, tracked.target.z - anchor.z)).toBeLessThan(1);
    rig.rotate(400, 0);
    rig.dolly(200);
    settle(rig, 1);
    expect(rig.followingId).toBe('yamanote-outer#3');
    rig.pan(40, 0, 800);
    expect(rig.followingId).toBeNull();
    expect(rig.followTrain('gone', () => null)).toBe(false);
    rig.followTrain('vanishing', () => null);
    expect(rig.followingId).toBeNull();
    let alive = true;
    rig.followTrain('ends', () => (alive ? { x: 0, y: 0, z: 0 } : null));
    alive = false;
    rig.update(1 / 60);
    expect(rig.followingId).toBeNull();
  });
});

describe('V2-W1-S3 M2 · diorama_free camera', () => {
  const shots = createDioramaShots({ x: 100, y: 38, z: -50 }, 172.6);

  it('resets to quick shots and unlocks 360° head turning at platform eye height', () => {
    const rig = new FreeCameraRig({
      mode: 'diorama_free',
      dioramaShots: shots,
      reducedMotion: true,
    });
    rig.setDioramaShot('platform');
    const at = rig.snapshot();
    expect(at.control).toBe('look');
    expect(at.shot).toBe('platform');
    expect(at.position.x).toBeCloseTo(shots.platform.position.x, 6);
    expect(at.position.y).toBeCloseTo(38 + 1.6, 6);
    // Head turn: the eye stays put while the gaze sweeps a full circle.
    for (let i = 0; i < 72; i++) {
      rig.rotateBy(5, 0);
      rig.update(1 / 60);
    }
    const turned = rig.snapshot();
    expect(turned.position.x).toBeCloseTo(at.position.x, 6);
    expect(turned.position.z).toBeCloseTo(at.position.z, 6);
    expect(turned.azimuthDeg).toBeCloseTo(at.azimuthDeg, 6);
    rig.rotateBy(90, 0);
    rig.update(1 / 60);
    expect(rig.snapshot().position.x).toBeCloseTo(at.position.x, 6);
    expect(rig.snapshot().target.x).not.toBeCloseTo(at.target.x, 1);
    // Wheel push moves the eye forward along the gaze.
    const before = rig.snapshot();
    rig.dolly(-300);
    rig.update(1 / 60);
    const pushed = rig.snapshot();
    const gaze = new THREE.Vector3(
      before.target.x - before.position.x,
      before.target.y - before.position.y,
      before.target.z - before.position.z,
    ).normalize();
    const moved = new THREE.Vector3(
      pushed.position.x - before.position.x,
      pushed.position.y - before.position.y,
      pushed.position.z - before.position.z,
    );
    expect(moved.dot(gaze)).toBeGreaterThan(0);
  });

  it('switches every quick shot and frees orbit on the orbit shots', () => {
    const rig = new FreeCameraRig({ mode: 'diorama_free', dioramaShots: shots });
    for (const id of ['forward', 'side_window', 'platform', 'street_corner', 'aerial'] as const) {
      rig.setDioramaShot(id);
      const end = settle(rig, 2);
      expect(end.position.x).toBeCloseTo(shots[id].position.x, 4);
      expect(end.position.y).toBeCloseTo(shots[id].position.y, 4);
      expect(end.control).toBe(shots[id].control);
    }
    rig.setDioramaShot('aerial');
    settle(rig, 2);
    rig.rotate(300, 0);
    const orbited = settle(rig, 1);
    expect(orbited.target.x).toBeCloseTo(shots.aerial.target.x, 4);
    expect(orbited.position.x).not.toBeCloseTo(shots.aerial.position.x, 1);
    rig.reset();
    expect(settle(rig, 2).position.x).toBeCloseTo(shots.aerial.position.x, 4);
    expect(() => new FreeCameraRig({ mode: 'diorama_free' }).setDioramaShot('aerial')).toThrow(
      RangeError,
    );
  });

  it('applies the rig to a PerspectiveCamera looking at the target', () => {
    const rig = new FreeCameraRig({ initialTarget: { x: 5, y: 0, z: 5 }, initialDistanceM: 50 });
    const camera = new THREE.PerspectiveCamera();
    rig.applyTo(camera);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const toTarget = new THREE.Vector3(5, 0, 5).sub(camera.position).normalize();
    expect(dir.dot(toTarget)).toBeCloseTo(1, 9);
    expect(camera.fov).toBe(50);
  });
});

describe('V2-W1-S3 M2 · pointer / wheel / keyboard binding with zero-leak dispose', () => {
  it('maps gestures, clicks and keys and removes every listener', () => {
    const el = new FakeTarget();
    const rig = new FreeCameraRig({ initialDistanceM: 1000 });
    const picks: [number, number][] = [];
    const binding = bindFreeCameraControls(rig, el, {
      getViewportRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
      onPick: (x, y) => picks.push([x, y]),
    });
    expect(el.count).toBe(binding.listenerCount);
    expect(binding.listenerCount).toBe(7);

    // Left-drag rotates.
    el.emit('pointerdown', { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    el.emit('pointermove', { pointerId: 1, button: 0, clientX: 200, clientY: 100 });
    el.emit('pointerup', { pointerId: 1, button: 0, clientX: 200, clientY: 100 });
    expect(settle(rig, 1).azimuthDeg).toBeLessThan(-20);
    expect(picks).toHaveLength(0);

    // Click (no movement) picks at NDC.
    el.emit('pointerdown', { pointerId: 2, button: 0, clientX: 400, clientY: 300 });
    el.emit('pointerup', { pointerId: 2, button: 0, clientX: 401, clientY: 300 });
    expect(picks).toHaveLength(1);
    expect(picks[0]?.[0]).toBeCloseTo(0.0025, 6);
    expect(picks[0]?.[1]).toBeCloseTo(0, 6);

    // Right-drag pans.
    const before = rig.snapshot().target;
    el.emit('pointerdown', { pointerId: 3, button: 2, clientX: 0, clientY: 0 });
    el.emit('pointermove', { pointerId: 3, button: 2, clientX: 50, clientY: 30 });
    el.emit('pointerup', { pointerId: 3, button: 2, clientX: 50, clientY: 30 });
    const after = settle(rig, 1).target;
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(10);

    // Two-finger pinch out dollies in.
    const d0 = rig.snapshot().distanceM;
    el.emit('pointerdown', { pointerId: 4, button: 0, clientX: 300, clientY: 300 });
    el.emit('pointerdown', { pointerId: 5, button: 0, clientX: 400, clientY: 300 });
    el.emit('pointermove', { pointerId: 5, button: 0, clientX: 500, clientY: 300 });
    el.emit('pointerup', { pointerId: 4, button: 0, clientX: 300, clientY: 300 });
    el.emit('pointerup', { pointerId: 5, button: 0, clientX: 500, clientY: 300 });
    expect(settle(rig, 1).distanceM).toBeLessThan(d0);
    expect(picks).toHaveLength(1);

    // Wheel prevents page scroll and dollies out.
    const prevent = vi.fn();
    const d1 = rig.snapshot().distanceM;
    el.emit('wheel', { deltaY: 300, deltaMode: 0, preventDefault: prevent });
    expect(prevent).toHaveBeenCalled();
    expect(settle(rig, 1).distanceM).toBeGreaterThan(d1);

    // Keyboard: WASD / arrows micro-move, Digit2 flies to Shibuya, Esc cancels.
    const t0 = rig.snapshot().target;
    el.emit('keydown', { code: 'KeyW' });
    el.emit('keydown', { code: 'ArrowRight' });
    const t1 = settle(rig, 1).target;
    expect(Math.hypot(t1.x - t0.x, t1.z - t0.z)).toBeGreaterThan(1);
    el.emit('keydown', { code: 'Digit2' });
    expect(rig.flying).toBe(true);
    el.emit('keydown', { code: 'Escape' });
    expect(rig.flying).toBe(false);
    el.emit('keydown', { code: 'Digit2' });
    expect(settle(rig, 2).target.x).toBeCloseTo(hubLocal('shibuya').x, 6);

    binding.dispose();
    binding.dispose();
    expect(el.count).toBe(0);
  });

  it('routes listeners through GpuResourceRegistry so DOM counts return to zero', () => {
    const registry = new GpuResourceRegistry();
    const el = new FakeTarget();
    const keys = new FakeTarget();
    for (let i = 0; i < 10; i++) {
      const binding = bindFreeCameraControls(new FreeCameraRig(), el, {
        registry,
        keyboardTarget: keys,
      });
      expect(registry.getCounts().domListeners).toBe(7);
      expect(keys.count).toBe(1);
      binding.dispose();
      expect(registry.getCounts().domListeners).toBe(0);
      expect(el.count + keys.count).toBe(0);
    }
  });

  it('reads prefers-reduced-motion via matchMedia when available', () => {
    expect(prefersReducedMotion(() => ({ matches: true }))).toBe(true);
    expect(prefersReducedMotion(() => ({ matches: false }))).toBe(false);
    expect(prefersReducedMotion(undefined)).toBe(false);
  });
});
