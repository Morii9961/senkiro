import { readFileSync } from 'node:fs';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  createMultiTrainSchedule,
  createTokyoV2SandboxServices,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import { MultiTrainSceneDriver } from '../src/sim/multi-train-scene-driver.ts';
import { pickTrainAt } from '../src/sim/train-picker.ts';
import { V2_FLEET_CONSIST_GLB_PATHS } from '../src/v2-engine/index.ts';

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const corridors = {
  yamanote: buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations),
  chuoRapid: buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations),
  shinkansenVista: buildCleanedCorridor(TOKAIDO_SHINKANSEN_VISTA_PLAN, segments, kantoStations),
};
const makeSchedule = () => createMultiTrainSchedule(createTokyoV2SandboxServices(corridors));
const NOON_S = 12 * 3600;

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

/**
 * Real W2-S3 GLB structure without Draco decoding: node tree, transforms, primitive bounds and
 * material names/emissive taken from the GLB JSON chunk, mirroring GLTFLoader's object layout
 * (single primitive → Mesh named after the node; several → Group of Meshes; shared per mesh).
 */
function loadGlbSkeleton(glbPath: string): THREE.Group {
  const bytes = readFileSync(new URL(`../../rail-3d-assets/${glbPath}`, import.meta.url));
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
  const meshCache = new Map<number, { geometry: THREE.BufferGeometry; material: number }[]>();
  const primitivesOf = (meshIndex: number) => {
    const cached = meshCache.get(meshIndex);
    if (cached) {
      return cached;
    }
    const prims = (doc.meshes[meshIndex]?.primitives ?? []).map((p) => {
      const acc = doc.accessors[p.attributes.POSITION];
      const min = acc?.min ?? [0, 0, 0];
      const max = acc?.max ?? [0, 0, 0];
      const size = [0, 1, 2].map((i) => Math.max(0.01, (max[i] ?? 0) - (min[i] ?? 0)));
      const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
      geometry.translate(
        ((min[0] ?? 0) + (max[0] ?? 0)) / 2,
        ((min[1] ?? 0) + (max[1] ?? 0)) / 2,
        ((min[2] ?? 0) + (max[2] ?? 0)) / 2,
      );
      return { geometry, material: p.material };
    });
    meshCache.set(meshIndex, prims);
    return prims;
  };
  const build = (index: number): THREE.Object3D => {
    const node = doc.nodes[index];
    if (!node) {
      throw new Error(`missing node ${index}`);
    }
    let obj: THREE.Object3D;
    if (node.mesh === undefined) {
      obj = new THREE.Object3D();
    } else {
      const prims = primitivesOf(node.mesh);
      if (prims.length === 1 && prims[0]) {
        obj = new THREE.Mesh(prims[0].geometry, materials[prims[0].material]);
      } else {
        obj = new THREE.Group();
        for (const [k, p] of prims.entries()) {
          const child = new THREE.Mesh(p.geometry, materials[p.material]);
          child.name = `${node.name}_${k}`;
          obj.add(child);
        }
      }
    }
    obj.name = node.name;
    const [tx = 0, ty = 0, tz = 0] = node.translation ?? [];
    const [rx = 0, ry = 0, rz = 0, rw = 1] = node.rotation ?? [];
    const [sx = 1, sy = 1, sz = 1] = node.scale ?? [];
    obj.position.set(tx, ty, tz);
    obj.quaternion.set(rx, ry, rz, rw);
    obj.scale.set(sx, sy, sz);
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

/** Synthetic consist: `car_k` boxes at `pitch` spacing, car_1 at +X (`forward = 1`) or −X. */
function syntheticConsist(carCount: number, pitch: number, forward: 1 | -1): THREE.Group {
  const root = new THREE.Group();
  const consist = new THREE.Object3D();
  consist.name = 'synthetic_consist';
  root.add(consist);
  for (let k = 0; k < carCount; k += 1) {
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(pitch - 0.5, 3.8, 2.9).translate(0, 1.9, 0),
      new THREE.MeshStandardMaterial({ name: `mat_car_${k + 1}` }),
    );
    car.name = `car_${k + 1}`;
    car.position.x = forward * ((carCount - 1) / 2 - k) * pitch;
    consist.add(car);
  }
  return root;
}

const glbLayerOf = (driver: MultiTrainSceneDriver, serviceId: string) =>
  driver.root.children.find((c) => c.name.startsWith(`${serviceId}:glb:`)) as
    | THREE.Group
    | undefined;

describe('P3.5-3D-V2-W3-S2 · MultiTrainSceneDriver real fleet GLB consists', () => {
  it('parses the merged E235 / E233-0 / N700S consist GLBs and upgrades every matching service', () => {
    const schedule = makeSchedule();
    const driver = new MultiTrainSceneDriver(schedule);
    expect(driver.getFleetAppearance()).toEqual({
      'E235-0': 'proxy',
      'E233-0': 'proxy',
      N700S: 'proxy',
    });

    for (const [series, glbPath] of Object.entries(V2_FLEET_CONSIST_GLB_PATHS)) {
      const services = schedule.services.filter((s) => s.spec.vehicleSeriesLabel === series);
      const result = driver.setSeriesGlbTemplate(series, loadGlbSkeleton(glbPath));
      expect(result.reason).toBeNull();
      expect(result.applied).toBe(true);
      expect(result.templateCarCount).toBe(services[0]?.spec.carCount);
      expect(result.upgradedServiceIds).toEqual(services.map((s) => s.spec.serviceId));
    }
    expect(driver.getFleetAppearance()).toEqual({ 'E235-0': 'glb', 'E233-0': 'glb', N700S: 'glb' });

    const states = driver.update(NOON_S);
    expect(states.length).toBeGreaterThan(0);
    for (const service of schedule.services) {
      const layer = glbLayerOf(driver, service.spec.serviceId);
      expect(layer).toBeDefined();
      const bodies = driver.root.getObjectByName(`${service.spec.serviceId}:bodies`);
      // Proxy bodies stay as invisible pick hulls; GLB parts are instanced per train.
      expect(bodies?.visible).toBe(false);
      for (const child of layer?.children ?? []) {
        const mesh = child as THREE.InstancedMesh;
        expect(mesh.isInstancedMesh).toBe(true);
        expect(mesh.count % service.spec.trainCount).toBe(0);
      }
    }
    // E233-0: 10 cars but only 4 unique meshes (lead / pantograph / trailer / tail) → 37 parts.
    const e233 = schedule.services.find((s) => s.spec.vehicleSeriesLabel === 'E233-0');
    expect(glbLayerOf(driver, e233?.spec.serviceId ?? '')?.children.length).toBe(11 + 8 + 7 + 11);
    driver.dispose();
    expect(driver.getGpuCounts()).toMatchObject({ geometries: 0, materials: 0, textures: 0 });
  });

  it('keeps click-to-follow picking identical after the GLB swap (proxy hulls stay pickable)', () => {
    const schedule = makeSchedule();
    const proxy = new MultiTrainSceneDriver(schedule);
    const glb = new MultiTrainSceneDriver(schedule, {
      seriesTemplates: Object.fromEntries(
        Object.entries(V2_FLEET_CONSIST_GLB_PATHS).map(([s, p]) => [s, loadGlbSkeleton(p)]),
      ),
    });
    proxy.update(NOON_S);
    glb.update(NOON_S);
    expect(glb.pickables.length).toBe(proxy.pickables.length);

    const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);
    let compared = 0;
    const trainIds = schedule.services.map((s) => `${s.spec.serviceId}#0`);
    const carM = new THREE.Matrix4();
    for (const trainId of trainIds) {
      const anchor = proxy.getTrainAnchor(trainId);
      expect(anchor).not.toBeNull();
      if (!anchor) {
        continue;
      }
      expect(glb.getTrainAnchor(trainId)).toEqual(anchor);
      // Aim at the lead car body (even-car consists have a coupler gap at the anchor).
      const bodies = proxy.root.getObjectByName(
        `${anchor.state.serviceId}:bodies`,
      ) as THREE.InstancedMesh;
      bodies.getMatrixAt(0, carM);
      const target = new THREE.Vector3().setFromMatrixPosition(carM);
      camera.position.set(target.x + 0.01, target.y + 120, target.z);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const a = pickTrainAt(proxy, camera, 0, 0);
      const b = pickTrainAt(glb, camera, 0, 0);
      // Inner/outer loops share one corridor polyline, so a coincident train may win the ray;
      // what must hold is that the GLB swap changes nothing about picking.
      expect(a).not.toBeNull();
      expect(b).toEqual(a);
      expect(b?.trainId.split('#')[0]?.split('-')[0]).toBe(trainId.split('-')[0]);
      compared += 1;
    }
    expect(compared).toBe(trainIds.length);
    proxy.dispose();
    glb.dispose();
  });

  it('places each GLB car on the proxy car chord at rail top and flips −X-led templates', () => {
    const schedule = makeSchedule();
    const service = schedule.services.find((s) => s.spec.vehicleSeriesLabel === 'E233-0');
    expect(service).toBeDefined();
    if (!service) {
      return;
    }
    const { carCount, consistLengthM, serviceId } = service.spec;
    const pitch = consistLengthM / carCount;
    const checkOrientation = (forward: 1 | -1) => {
      const driver = new MultiTrainSceneDriver(schedule);
      driver.setSeriesGlbTemplate('E233-0', syntheticConsist(carCount, pitch, forward));
      driver.update(NOON_S + 123);
      const bodies = driver.root.getObjectByName(`${serviceId}:bodies`) as THREE.InstancedMesh;
      const layer = glbLayerOf(driver, serviceId);
      const lead = layer?.children[0] as THREE.InstancedMesh;
      expect(lead.count).toBe(service.spec.trainCount);
      const proxyM = new THREE.Matrix4();
      const glbM = new THREE.Matrix4();
      for (let train = 0; train < service.spec.trainCount; train += 1) {
        bodies.getMatrixAt(train * carCount, proxyM);
        lead.getMatrixAt(train, glbM);
        const p = new THREE.Vector3().setFromMatrixPosition(proxyM);
        const g = new THREE.Vector3().setFromMatrixPosition(glbM);
        expect(g.x).toBeCloseTo(p.x, 6);
        expect(g.z).toBeCloseTo(p.z, 6);
        // Proxy body centre = rail + 0.45 m clearance + half body height (3.6 m).
        expect(g.y).toBeCloseTo(p.y - 0.45 - 1.8, 6);
        const proxyAxis = new THREE.Vector3(1, 0, 0).transformDirection(proxyM);
        const glbAxis = new THREE.Vector3(1, 0, 0).transformDirection(glbM);
        expect(glbAxis.dot(proxyAxis)).toBeCloseTo(forward, 6);
      }
      driver.dispose();
    };
    checkOrientation(1);
    checkOrientation(-1);
  });

  it('keeps the proxy when car counts mismatch or no car_N nodes exist, and reverts on null', () => {
    const schedule = makeSchedule();
    const driver = new MultiTrainSceneDriver(schedule);
    const baseline = driver.getGpuCounts();

    const mismatch = driver.setSeriesGlbTemplate('E235-0', syntheticConsist(8, 20, 1));
    expect(mismatch.applied).toBe(false);
    expect(mismatch.reason).toContain('template has 8 cars');
    expect(driver.getFleetAppearance()['E235-0']).toBe('proxy');

    const empty = driver.setSeriesGlbTemplate('N700S', new THREE.Group());
    expect(empty).toMatchObject({ applied: false, reason: 'template has no car_N mesh nodes' });

    const ok = driver.setSeriesGlbTemplate(
      'E235-0',
      loadGlbSkeleton(V2_FLEET_CONSIST_GLB_PATHS['E235-0']),
    );
    expect(ok.applied).toBe(true);
    expect(driver.getGpuCounts().geometries).toBeGreaterThan(baseline.geometries);

    const reverted = driver.setSeriesGlbTemplate('E235-0', null);
    expect(reverted).toMatchObject({ applied: false, reason: null });
    expect(driver.getFleetAppearance()['E235-0']).toBe('proxy');
    expect(driver.getGpuCounts()).toEqual(baseline);
    for (const service of schedule.services) {
      expect(driver.root.getObjectByName(`${service.spec.serviceId}:bodies`)?.visible).toBe(true);
    }
    expect(() => driver.update(NOON_S)).not.toThrow();
    driver.dispose();

    // A template arriving after dispose is released instead of leaking.
    const late = syntheticConsist(10, 20, 1);
    const geometryDisposed: THREE.BufferGeometry[] = [];
    late.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.addEventListener('dispose', () => geometryDisposed.push(m.geometry));
      }
    });
    expect(driver.setSeriesGlbTemplate('E233-0', late).reason).toBe('driver disposed');
    expect(geometryDisposed.length).toBe(10);
  });

  it('returns exact 0 GPU resources across 10x create/inject/update/dispose cycles', () => {
    for (let cycle = 0; cycle < 10; cycle += 1) {
      const driver = new MultiTrainSceneDriver(makeSchedule());
      for (const [series, glbPath] of Object.entries(V2_FLEET_CONSIST_GLB_PATHS)) {
        driver.setSeriesGlbTemplate(series, loadGlbSkeleton(glbPath));
      }
      driver.update(NOON_S + cycle * 30);
      expect(driver.getGpuCounts().geometries).toBeGreaterThan(0);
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
      expect(driver.root.children.length).toBe(0);
    }
  });
});
