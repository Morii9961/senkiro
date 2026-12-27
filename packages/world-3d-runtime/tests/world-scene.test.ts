import { GpuResourceRegistry, isZeroGpuResourceCounts } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { matchBuildingInReflections } from '../src/reflection-buffers.ts';
import type { TrainLayer } from '../src/train-layer.ts';
import type { WorldScene } from '../src/world-scene.ts';
import { buildWorld, GlbSkeletonSource, stubDocument } from './helpers.ts';

beforeAll(() => {
  vi.stubGlobal('document', stubDocument());
});
afterAll(() => {
  vi.unstubAllGlobals();
});

describe('a whole city with its railway', () => {
  const registry = new GpuResourceRegistry();
  let world: WorldScene;
  let free: () => void;

  beforeAll(async () => {
    ({ world, free } = await buildWorld(registry, new GlbSkeletonSource(), 12_000));
    world.city.update(new THREE.Vector3(0, 60, 0));
    await world.city.manager.idle();
    world.updateHalls();
  }, 120_000);
  afterAll(() => free());

  it('streams all 53 tiles and 5,040 buildings of the real pack', () => {
    expect(world.city.stats()).toEqual({
      tilesResident: 53,
      tilesTotal: 53,
      buildings: 5040,
      giVolumes: 53,
    });
    expect(world.city.manager.debugStats().loadsFailed).toBe(0);
  });

  it('keeps the rails inside the ground: never below street level and never floating', () => {
    for (const track of world.tracks.values()) {
      for (let s = 50; s < track.lengthM; s += 100) {
        const p = track.sample(s);
        const ground = world.city.ground.heightAt(p.x, p.z);
        expect(ground).not.toBeNull();
        expect(p.y - (ground as number)).toBeGreaterThan(-1);
        expect(p.y - (ground as number)).toBeLessThan(12);
      }
    }
  });

  it('lowers the drawn ground below the sleepers, so the track is never buried', () => {
    world.scene.updateMatrixWorld(true);
    const terrain: THREE.Mesh[] = [];
    world.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === 'senk-terrain') {
        terrain.push(o);
      }
    });
    expect(terrain).toHaveLength(53);
    const ray = new THREE.Raycaster();
    let checked = 0;
    for (const track of world.tracks.values()) {
      for (let s = 60; s < track.lengthM; s += 400) {
        const p = track.sample(s);
        ray.set(new THREE.Vector3(p.x, p.y + 200, p.z), new THREE.Vector3(0, -1, 0));
        const [hit] = ray.intersectObjects(terrain, false);
        if (hit) {
          expect(hit.point.y).toBeLessThan(p.y - 0.3);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('assembles eleven cars, turns only car 1 and marks one train end red', () => {
    const { run } = world;
    const train = world.train as TrainLayer;
    expect(train.cars.map((c) => c.number)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(train.cars.filter((c) => c.flipped).map((c) => c.number)).toEqual([1]);
    const step = (seconds: number) => {
      for (let t = 0; t < seconds; t += 0.05) {
        run.update(0.05);
      }
      train.update({
        poses: run.kinematics.cars,
        doorClockS: run.doorClockS,
        eye: new THREE.Vector3(),
        sunDirection: new THREE.Vector3(0.3, 0.8, 0.2).normalize(),
        dt: 0.05,
        insideIndex: null,
        cabView: false,
        doorView: false,
        night: 0,
      });
    };
    step(6);
    expect(run.telemetry()).toMatchObject({
      phase: 'dwell',
      doorSyncAllowed: false,
      doorsLeft: 'open',
    });
    // Both leaves of a car 11 door and of the turned car 1 open towards the same platform.
    const [head, tail] = [train.cars[0], train.cars[10]];
    const open = (c: typeof head) =>
      (c?.doorDx.value ?? []).filter((d) => Math.abs(d) > 0.5).length;
    expect([open(head), open(tail)]).toEqual([8, 8]);
    expect(head?.skin.headLights.every((m) => m.emissiveIntensity > 0)).toBe(true);
    expect(tail?.skin.tailLights.every((m) => m.emissiveIntensity > 0)).toBe(true);
    expect(head?.skin.tailLights.every((m) => m.emissiveIntensity === 0)).toBe(true);
  });

  it('runs to the next station with closed doors and opens there again', () => {
    const { run } = world;
    let openWhileMoving = false;
    let arrived = false;
    for (let t = 0; t < 400 && !arrived; t += 0.05) {
      run.update(0.05);
      const s = run.telemetry();
      openWhileMoving ||=
        s.speedKmh > 0.5 && (s.doorsLeft !== 'closed' || s.doorsRight !== 'closed');
      arrived = s.currentStationId === 'yoyogi' && s.doorsLeft === 'open';
    }
    expect([openWhileMoving, arrived]).toEqual([false, true]);
  });

  it('gives a spot to stand at every station, on the platform', () => {
    for (const hub of world.displayStations) {
      const spot = world.platformSpot(hub.anchorId);
      expect(spot, hub.anchorId).not.toBeNull();
      const p = spot?.position as THREE.Vector3;
      expect(world.ground.heightAt(p.x, p.z)).toBeCloseTo(p.y, 2);
    }
    expect(world.platformSpot('nowhere')).toBeNull();
  });

  it('draws footprints only for real journeys', () => {
    world.setFootprints([]);
    expect(world.footprints.group.children).toHaveLength(0);
    world.setFootprints([{ fromAnchorId: 'shinjuku', toAnchorId: 'harajuku', rides: 2 }]);
    expect(world.footprints.group.children).toHaveLength(1);
    world.setFootprints([]);
    expect(world.footprints.group.children).toHaveLength(0);
  });

  it('faces platform tops up and sweeps continuous coping and tactile lines with stair cutout', () => {
    const slabs: THREE.Mesh[] = [];
    const copings: THREE.Mesh[] = [];
    const tactiles: THREE.Mesh[] = [];
    world.stations.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) {
        return;
      }
      const name = (m.material as THREE.Material).name;
      if (name === 'senk-platform-slab') {
        slabs.push(m);
      } else if (name === 'senk-platform-coping') {
        copings.push(m);
      } else if (name === 'senk-platform-tactile') {
        tactiles.push(m);
      }
    });
    expect(slabs).toHaveLength(world.runs.length);
    expect(copings).toHaveLength(world.runs.length);
    expect(tactiles).toHaveLength(world.runs.length);
    for (const m of [...slabs, ...copings, ...tactiles]) {
      const n = m.geometry.getAttribute('normal');
      expect(n.getY(0)).toBeGreaterThan(0.95);
    }
    for (const m of slabs) {
      expect(m.geometry.getAttribute('aPlatCoord')).toBeDefined();
      expect(m.geometry.getAttribute('aPlatTangent')).toBeDefined();
      // Continuous curve sweep has far more vertices than 1 quad per bay
      expect(m.geometry.getAttribute('position').count).toBeGreaterThan(200);
    }
  });
});

describe('mounting and unmounting', () => {
  it('returns to zero ten times over', async () => {
    const registry = new GpuResourceRegistry();
    const sizes = new Set<number>();
    for (let i = 0; i < 10; i += 1) {
      const { world, free } = await buildWorld(registry);
      world.city.update(new THREE.Vector3(0, 60, 0));
      await world.city.manager.idle();
      world.updateHalls();
      sizes.add(registry.getCounts().geometries);
      free();
      expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
    }
    expect(sizes.size).toBe(1);
  }, 120_000);

  it('can be left while tiles are still arriving', async () => {
    const registry = new GpuResourceRegistry();
    const { world, free } = await buildWorld(registry);
    world.city.update(new THREE.Vector3(0, 60, 0));
    free();
    await new Promise((r) => setTimeout(r, 300));
    expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
  }, 60_000);
});

describe('no stand-ins', () => {
  it('names the node a model lacks instead of drawing something else', async () => {
    const registry = new GpuResourceRegistry();
    await expect(
      buildWorld(registry, new GlbSkeletonSource({ without: ['door_L1_a'] })),
    ).rejects.toMatchObject({
      code: 'GLB_CONTRACT',
    });
    registry.disposeAll();
  }, 60_000);
});

describe('reflections', () => {
  it('shows the same faces of a building in the reflection buffers as on screen', () => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial());
    const mask = new THREE.Texture();
    matchBuildingInReflections(mesh, { mask, minX: -128, minZ: -256, sizeM: 512 });
    const pass = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uCorridorMask: { value: null },
        uCorridorBounds: { value: new THREE.Vector3() },
        uCorridorCut: { value: 0 },
      },
    });
    const call = (hook: 'onBeforeRender' | 'onAfterRender', material: THREE.Material) =>
      (mesh[hook] as (...args: unknown[]) => void)(null, null, null, null, material, null);
    call('onBeforeRender', pass);
    expect(pass.side).toBe(THREE.FrontSide);
    expect(pass.uniforms.uCorridorCut?.value).toBe(1);
    expect(pass.uniforms.uCorridorMask?.value).toBe(mask);
    expect(pass.uniforms.uCorridorBounds?.value.toArray()).toEqual([-128, -256, 1 / 512]);
    // The next object drawn with the same shared material is neither cut nor culled.
    call('onAfterRender', pass);
    expect(pass.side).toBe(THREE.DoubleSide);
    expect(pass.uniforms.uCorridorCut?.value).toBe(0);
    expect(() => call('onBeforeRender', mesh.material)).not.toThrow();
  });
});
