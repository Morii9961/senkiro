/** Levels of detail of the pack trains: which one is shown, how one follows another, what is freed. */

import { p4Fleet } from '@senkiro/rail-3d-assets/p4-fleet';
import type { CarPose } from '@senkiro/world-3d-motion';
import { GpuResourceRegistry, isZeroGpuResourceCounts } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorldRuntimeError } from '../src/errors.ts';
import { betterLevels, type FleetLodLevel, LINGER_S } from '../src/fleet-levels.ts';
import { LETTERING } from '../src/fleet-plates.ts';
import type { ModelSource } from '../src/glb-kit.ts';
import { TrainLayer } from '../src/train-layer.ts';
import { stubDocument } from './helpers.ts';

const PACK = {
  series: 'hankyu-9300',
  version: p4Fleet['hankyu-9300']?.version ?? 'not listed',
} as const;
const CARS = 8;
const LENGTH_M = 19;
const SHEET_PX: Readonly<Record<FleetLodLevel, number>> = { near: 2048, mid: 1024, far: 512 };

const levelOf = (path: string): FleetLodLevel =>
  path.startsWith('p4-fleet/') ? 'near' : path.endsWith('.mid.glb') ? 'mid' : 'far';

/** Cars with the nodes the levels really have, every mesh a box; loads wait while a level is held. */
class BoxCars implements ModelSource {
  readonly loaded: string[] = [];
  readonly missing = new Set<FleetLodLevel>();
  readonly freed = { geometries: 0, textures: 0 };
  #held = new Map<FleetLodLevel, { wait: Promise<void>; go: () => void }>();

  hold(level: FleetLodLevel): void {
    let go = () => {};
    const wait = new Promise<void>((resolve) => {
      go = resolve;
    });
    this.#held.set(level, { wait, go });
  }

  release(level: FleetLodLevel): void {
    this.#held.get(level)?.go();
    this.#held.delete(level);
  }

  count(level: FleetLodLevel): number {
    return this.loaded.filter((p) => levelOf(p) === level).length;
  }

  async load(path: string): Promise<THREE.Object3D> {
    const level = levelOf(path);
    this.loaded.push(path);
    await this.#held.get(level)?.wait;
    if (this.missing.has(level)) {
      throw new WorldRuntimeError('ASSET_MISSING', `${path} is not there.`, path);
    }
    const root = new THREE.Group();
    const picture = (name: string, px: number) => {
      const texture = new THREE.Texture({ width: px, height: px } as never);
      texture.name = name;
      texture.addEventListener('dispose', () => {
        this.freed.textures += 1;
      });
      return texture;
    };
    const materials = new Map<string, THREE.MeshStandardMaterial>();
    const material = (name: string, lit = false) => {
      let m = materials.get(name);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ name });
        if (lit || name === LETTERING) {
          m.map = picture(name, SHEET_PX[level]);
          m.emissiveMap = lit ? m.map : null;
        }
        materials.set(name, m);
      }
      return m;
    };
    const node = (name: string, x: number, paint: THREE.Material, parent = root) => {
      const object = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), paint);
      object.name = name;
      object.position.set(x, 1, 0);
      parent.add(object);
      return object;
    };
    node('body_shell', 0, material('mat_v3_maroon'));
    node('body_shell_2', 0, material(LETTERING));
    node('light_head_L', 9, material('mat_v3_head'));
    node('light_tail_L', 9, material('mat_v3_tail'));
    node('sign_dest_front', 9, material('mat_v3_front_dest', true));
    for (const side of ['L', 'R']) {
      node(`sign_dest_side_${side}`, 0, material('mat_v3_side_dest', true));
    }
    for (const end of ['front', 'rear']) {
      const bogie = node(`bogie_${end}`, end === 'front' ? 6.35 : -6.35, material('mat_v3_bogie'));
      node(`wheelset_${end}_1`, 1, material('mat_v3_wheel'), bogie as never);
      node(`wheelset_${end}_3`, -1, material('mat_v3_wheel'), bogie as never);
    }
    if (level !== 'far') {
      for (const side of ['L', 'R']) {
        for (const [i, x] of [5.69, 0, -5.69].entries()) {
          node(`door_${side}${i + 1}_a`, x + 0.33, material('mat_v3_door'));
          node(`door_${side}${i + 1}_b`, x - 0.33, material('mat_v3_door'));
        }
      }
      node('saloon_ceiling', 0, material('mat_v3_ceiling'));
      node('saloon_lcd_left', 0, material('mat_v3_lcd_info', true));
    }
    if (level === 'near') {
      node('tsurikawa', 0, material('mat_v3_strap'));
    }
    return root;
  }

  dispose(): void {}
}

const poses = Array.from({ length: CARS }, (_, index) => {
  const position = new THREE.Vector3(-index * LENGTH_M, 0, 0);
  return {
    index,
    position,
    rigidPosition: position,
    quaternion: new THREE.Quaternion(),
    matrix: new THREE.Matrix4().setPosition(position),
    frontBogieYawRad: 0.01,
    rearBogieYawRad: -0.01,
    wheelSpinRad: 0.3,
  } as unknown as CarPose;
});

/** One car, `m` metres beside its middle. */
const beside = (index: number, m: number) => new THREE.Vector3(-index * LENGTH_M, 0, m);
const AWAY = new THREE.Vector3(0, 0, 5000);

function step(train: TrainLayer, eye: THREE.Vector3, dt = 0.05, doorClockS = 1e6): void {
  train.update({
    poses,
    doorClockS,
    eye,
    sunDirection: new THREE.Vector3(0.3, 0.8, 0.2).normalize(),
    dt,
    insideIndex: null,
    cabView: false,
    doorView: false,
    night: 0,
  });
}

/** Whatever happens, every car is on show once, whole, with two bogies of its own level. */
function expectWhole(train: TrainLayer): void {
  for (const { group, skin, next } of train.cars) {
    expect(group.children.filter((c) => c.visible && c !== next?.root)).toEqual([skin.root]);
    for (const mesh of skin.meshes) {
      expect(mesh.visible).toBe(true);
      expect(mesh.geometry.drawRange.count).toBe(Number.POSITIVE_INFINITY);
    }
    if (next?.root.visible) {
      for (const mesh of next.meshes) {
        expect(!mesh.visible || mesh.geometry.drawRange.count === 0).toBe(true);
      }
    }
    expect(skin.body.bogies.group.visible).toBe(true);
  }
  const sets = new Set(train.cars.map((c) => c.skin.body.bogies));
  for (const set of sets) {
    const riders = train.cars.filter((c) => c.skin.body.bogies === set).length;
    expect(set.frames.every((m) => m.visible && m.count === riders * 2)).toBe(true);
    expect(set.wheels.every((m) => m.visible && m.count === riders * 4)).toBe(true);
    for (const mesh of [...set.frames, ...set.wheels]) {
      expect(mesh.count).toBeLessThanOrEqual(mesh.instanceMatrix.count);
    }
  }
  const drawn = train.group.children
    .flatMap((c) => c.children)
    .filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh)
    .filter((m) => m.name === 'senk-bogies');
  expect(drawn.reduce((sum, m) => sum + m.count, 0)).toBe(CARS * 2);
}

async function run(
  train: TrainLayer,
  eye: THREE.Vector3,
  until: () => boolean = () => train.settled,
): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < 400; i += 1) {
    step(train, eye);
    expectWhole(train);
    const levels = (train.levels ?? []).join(' ');
    if (seen.at(-1) !== levels) {
      seen.push(levels);
    }
    if (until()) {
      return seen;
    }
    await new Promise((resolve) => setTimeout(resolve));
  }
  throw new Error(`Still not there: ${seen.join(' | ')}`);
}

describe('which level', () => {
  it('goes by distance and holds on to the present one near a border', () => {
    expect(betterLevels(29, 'near')).toEqual([]);
    expect(betterLevels(31, 'near')).toEqual(['mid']);
    expect(betterLevels(29, 'mid')).toEqual([]);
    expect(betterLevels(26, 'mid')).toEqual(['near']);
    expect(betterLevels(78, 'far')).toEqual([]);
    expect(betterLevels(71, 'far')).toEqual(['mid']);
    // From afar to the platform: the original, and the middle level until it is there.
    expect(betterLevels(5, 'far')).toEqual(['near', 'mid']);
    // On the way to a level, that one holds.
    expect(betterLevels(29, 'near', 'mid')).toEqual(['mid']);
    expect(betterLevels(26, 'near', 'mid')).toEqual([]);
  });
});

describe('a train with levels', () => {
  let registry: GpuResourceRegistry;
  let models: BoxCars;
  let train: TrainLayer;

  const load = (fleetPack: { series: string; version: string } = PACK) =>
    TrainLayer.load({
      carCount: CARS,
      headCarNumber: 1,
      models,
      registry,
      lighting: {} as never,
      gi: { uniforms: {} } as never,
      occluders: [],
      fleetPack,
    });

  beforeEach(async () => {
    vi.stubGlobal('document', stubDocument());
    registry = new GpuResourceRegistry();
    models = new BoxCars();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('begins with the middle level and shows each car as its distance asks', async () => {
    train = await load();
    expect(train.levels).toEqual(Array(CARS).fill('mid'));
    expect(models.loaded.every((p) => levelOf(p) === 'mid')).toBe(true);
    await run(train, beside(0, 3));
    expect(train.levels).toEqual(['near', 'near', 'mid', 'mid', 'mid', 'far', 'far', 'far']);
    // Every file once per level, however many cars it stands for.
    expect(new Set(models.loaded).size).toBe(models.loaded.length);
    // The straps are only there nearby; the coarse shell has no inside at all.
    expect(train.cars[0]?.skin.interior.visible).toBe(true);
    expect(train.cars[7]?.skin.interior.children).toHaveLength(0);
  });

  it('coming from afar shows what is there until the original is ready', async () => {
    train = await load();
    train.goLive();
    await run(train, AWAY);
    expect(new Set(train.levels)).toEqual(new Set(['far']));
    models.hold('near');
    const first = () => train.levels?.[0] !== 'far';
    const way = await run(train, beside(0, 3), first);
    expect(way.at(-1)?.split(' ')[0]).toBe('mid');
    for (let i = 0; i < 20; i += 1) {
      step(train, beside(0, 3));
      expectWhole(train);
      await new Promise((resolve) => setTimeout(resolve));
    }
    expect([train.levels?.[0], train.settled]).toEqual(['mid', false]);
    models.release('near');
    await run(train, beside(0, 3));
    expect(train.levels?.[0]).toBe('near');
  });

  it('leaves without the levels in between', async () => {
    train = await load();
    await run(train, beside(3, 3));
    step(train, AWAY, LINGER_S + 1);
    const before = models.count('mid');
    await run(train, AWAY);
    expect(new Set(train.levels)).toEqual(new Set(['far']));
    expect(models.count('mid')).toBe(before);
  });

  it('waits for the shaders and hands the buffers over in steps', async () => {
    train = await load();
    train.goLive();
    const waiting: (() => void)[] = [];
    train.compile = (object) => {
      expect(object.parent).not.toBeNull();
      return new Promise<void>((resolve) => {
        waiting.push(resolve);
      });
    };
    await run(train, beside(0, 0), () => train.cars[0]?.next != null);
    const [car] = train.cars;
    const next = car?.next;
    for (let i = 0; i < 5; i += 1) {
      step(train, beside(0, 0));
      await Promise.resolve();
    }
    expect([next?.root.visible, car?.skin.level]).toEqual([false, 'mid']);
    train.compile = null;
    for (const resolve of waiting.splice(0)) {
      resolve();
    }
    let steps = 0;
    await run(train, beside(0, 0), () => {
      steps += next?.root.visible && car?.next === next ? 1 : 0;
      return car?.skin === next;
    });
    // One picture per step: the lettering, two signs and the display each have their own frame.
    expect(steps).toBeGreaterThanOrEqual(4);
  });

  it('carries doors, lamps, signs, screens and plates over in the same frame', async () => {
    train = await load();
    const clock = 0;
    const open = train.leafOffset(0, 'door_L1_a', 5);
    const heading = () =>
      train.screens?.update(0.05, {
        telemetry: { speedKmh: 60, currentStationId: null, nextStationId: 'x' } as never,
        stations: [{ anchorId: 'x', ja: '烏丸', en: 'Karasuma', code: null }] as never,
        service: {} as never,
      });
    step(train, beside(0, 40), 0.05, clock);
    heading();
    const car = train.cars[0] as TrainLayer['cars'][number];
    const last = train.cars[CARS - 1] as TrainLayer['cars'][number];
    const page = () => {
      const mesh = car.skin.meshes.find((m) => m.name === 'mat_v3_lcd_info') as THREE.Mesh;
      return (mesh.material as THREE.MeshStandardMaterial).map;
    };
    const drawn = page();
    expect((drawn as THREE.CanvasTexture).isCanvasTexture).toBe(true);
    const { doorDx, inverse, lamps } = car;
    for (let i = 0; i < 200 && car.skin.level !== 'near'; i += 1) {
      step(train, beside(0, 3), 0.05, 5);
      await new Promise((resolve) => setTimeout(resolve));
    }
    expect(car.skin.level).toBe('near');
    // Not one update later: the frame that swaps already has everything set.
    expect(page()).toBe(drawn);
    expect(car.skin.headLights.map((m) => m.emissiveIntensity)).toEqual([8]);
    expect(car.skin.tailLights.map((m) => m.emissiveIntensity)).toEqual([0]);
    expect(car.skin.signs.map((m) => m.emissiveIntensity)).toEqual([2.2, 2.2]);
    expect([car.doorDx, car.inverse, car.lamps]).toEqual([doorDx, inverse, lamps]);
    expect(car.doorDx).toBe(doorDx);
    expect(car.doorDx.value.some((d) => d !== 0)).toBe(open !== 0);
    await run(train, beside(CARS - 1, 3));
    expect(last.skin.level).toBe('near');
    expect(last.skin.tailLights.map((m) => m.emissiveIntensity)).toEqual([2]);
    expect(last.skin.headLights.map((m) => m.emissiveIntensity)).toEqual([0]);
    // The page is not left behind on materials that are gone.
    await run(train, AWAY);
    step(train, AWAY, LINGER_S + 1);
    heading();
  });

  it('gives a level back when nobody shows it, and gets it again', async () => {
    train = await load();
    const settle = async (eye: THREE.Vector3) => {
      await run(train, eye);
      step(train, eye, LINGER_S / 2);
      step(train, eye, LINGER_S);
      expectWhole(train);
      return registry.getCounts();
    };
    const away = await settle(AWAY);
    const near = await settle(beside(4, 3));
    expect(near.geometries).toBeGreaterThan(away.geometries);
    expect(near.textures).toBeGreaterThan(away.textures);
    const freed = models.freed.textures;
    expect(await settle(AWAY)).toEqual(away);
    expect(models.freed.textures).toBeGreaterThan(freed);
    const originals = models.count('near');
    expect(await settle(beside(4, 3))).toEqual(near);
    expect(models.count('near')).toBeGreaterThan(originals);
    expect(await settle(AWAY)).toEqual(away);
  });

  it('keeps a level for a moment: the next car of the same kind may need it', async () => {
    train = await load();
    // Cars 3, 4 and 5 share one file.
    await run(train, beside(2, 3));
    const originals = models.count('near');
    step(train, beside(2, 3), LINGER_S / 2);
    await run(train, beside(4, 3));
    expect(train.levels?.[4]).toBe('near');
    expect(models.loaded.filter((p) => p.endsWith('/mid.glb'))).toHaveLength(1);
    expect(models.count('near')).toBeGreaterThanOrEqual(originals);
  });

  it('turns round half way without a trace', async () => {
    train = await load();
    train.goLive();
    await run(train, beside(0, 40));
    step(train, beside(0, 40), LINGER_S + 1);
    step(train, beside(0, 40), LINGER_S + 1);
    const before = registry.getCounts();
    await run(train, beside(0, 3), () => train.cars[0]?.next?.root.visible === true);
    await run(train, beside(0, 40));
    step(train, beside(0, 40), LINGER_S + 1);
    step(train, beside(0, 40), LINGER_S + 1);
    expectWhole(train);
    expect(registry.getCounts()).toEqual(before);
    await run(train, beside(0, 3));
    expect(train.levels?.[0]).toBe('near');
  });

  it('stays with what it has when a level cannot be read, and tries again later', async () => {
    models.missing.add('near');
    train = await load();
    await run(train, beside(0, 3));
    expect(train.levels?.slice(0, 2)).toEqual(['mid', 'mid']);
    const asked = models.count('near');
    step(train, beside(0, 3));
    expect(models.count('near')).toBe(asked);
    models.missing.clear();
    step(train, beside(0, 3), 60);
    await run(train, beside(0, 3), () => train.levels?.[0] === 'near');
  });

  it.each([
    ['the pack has no levels of this version', { ...PACK, version: '1' }, false],
    ['the files of the levels are not there', PACK, true],
  ])('draws the originals when %s', async (_, pack, missing) => {
    if (missing) {
      models.missing.add('mid').add('far');
    }
    train = await load(pack);
    expect([train.levels, models.count('far')]).toEqual([null, 0]);
    const originals = models.count('near');
    expect(originals).toBe(5);
    expect(models.count('mid') > 0).toBe(missing);
    for (const eye of [beside(0, 3), AWAY]) {
      step(train, eye);
      expect(train.settled).toBe(true);
      expectWhole(train);
    }
    expect(train.cars.map((c) => c.skin.interior.visible)).toEqual(Array(CARS).fill(false));
    expect(models.loaded.filter((p) => levelOf(p) === 'near')).toHaveLength(originals);
  });

  it('leaves nothing behind when it is closed in the middle of a load', async () => {
    train = await load();
    train.goLive();
    models.hold('near');
    await run(train, beside(0, 3), () => models.count('near') > 0);
    train.dispose();
    registry.disposeAll();
    models.release('near');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
    expect(train.cars.every((c) => c.next === null)).toBe(true);
  });
});
