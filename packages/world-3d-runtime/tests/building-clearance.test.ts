import { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildingFate } from '../src/building-clearance.ts';
import { CityLayer } from '../src/city-layer.ts';
import { CORRIDOR_CLEARANCE_M } from '../src/corridor-envelope.ts';
import type { WorldScene } from '../src/world-scene.ts';
import { buildWorld, GlbSkeletonSource, stubDocument } from './helpers.ts';

interface DrawnBuilding {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** Triangles that are drawn; the pack's own count is kept apart, in `surveyed`. */
  triangles: number;
  /** Points on its walls and roofs, and how many of them the corridor cut discards. */
  points: number;
  cut: number;
}

/** Reads the cut the way the shader does: from the mask the mesh really carries. */
function maskOf(mesh: THREE.Mesh): ((x: number, y: number, z: number) => boolean) | null {
  const probe = new THREE.ShaderMaterial({
    uniforms: {
      uCorridorMask: { value: null },
      uCorridorBounds: { value: new THREE.Vector3() },
      uCorridorCut: { value: 0 },
    },
  });
  (mesh.onBeforeRender as (...args: unknown[]) => void)(null, null, null, null, probe, null);
  const mask = probe.uniforms.uCorridorMask?.value as THREE.DataTexture | null;
  if (!mask) {
    return null;
  }
  const { data, width } = mask.image as unknown as { data: Uint16Array; width: number };
  const bounds = probe.uniforms.uCorridorBounds as { value: THREE.Vector3 };
  const [minX, minZ, scale] = bounds.value.toArray();
  const texel = (i: number, j: number, k: number) => {
    const clamp = (v: number) => Math.min(width - 1, Math.max(0, v));
    return THREE.DataUtils.fromHalfFloat(data[(clamp(j) * width + clamp(i)) * 2 + k] as number);
  };
  return (x, y, z) => {
    const u = Math.min(1, Math.max(0, (x - minX) * scale)) * width - 0.5;
    const v = Math.min(1, Math.max(0, (z - minZ) * scale)) * width - 0.5;
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [fu, fv] = [u - i, v - j];
    const read = (k: number) =>
      (texel(i, j, k) * (1 - fu) + texel(i + 1, j, k) * fu) * (1 - fv) +
      (texel(i, j + 1, k) * (1 - fu) + texel(i + 1, j + 1, k) * fu) * fv;
    return read(0) < 0 && y < read(1) + CORRIDOR_CLEARANCE_M;
  };
}

function survey(world: WorldScene): DrawnBuilding[] {
  world.scene.updateMatrixWorld(true);
  const out: DrawnBuilding[] = [];
  world.city.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const owner = mesh.isMesh ? mesh.geometry.getAttribute('aBldg') : undefined;
    if (!owner) {
      return;
    }
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex() as THREE.BufferAttribute;
    const isCut = maskOf(mesh);
    const p = new THREE.Vector3();
    const list = new Map<number, DrawnBuilding>();
    for (let i = 0; i < owner.count; i += 1) {
      const k = owner.getX(i);
      p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      if (!list.has(k)) {
        const id = `${mesh.parent?.name}#${k}`;
        list.set(k, { id, x: p.x, z: p.z, triangles: 0, points: 0, cut: 0 });
      }
    }
    for (let t = 0; t < index.count; t += 3) {
      (list.get(owner.getX(index.getX(t))) as DrawnBuilding).triangles += 1;
    }
    if (isCut) {
      const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
      for (let t = 0; t < index.count; t += 3) {
        const b = list.get(owner.getX(index.getX(t))) as DrawnBuilding;
        for (const [n, c] of corner.entries()) {
          c.fromBufferAttribute(position, index.getX(t + n)).applyMatrix4(mesh.matrixWorld);
        }
        for (let u = 0; u <= 6; u += 1) {
          for (let v = 0; u + v <= 6; v += 1) {
            p.copy(corner[0])
              .multiplyScalar((6 - u - v) / 6)
              .addScaledVector(corner[1], u / 6)
              .addScaledVector(corner[2], v / 6);
            b.points += 1;
            b.cut += isCut(p.x, p.y, p.z) ? 1 : 0;
          }
        }
      }
    }
    out.push(...list.values());
  });
  return out;
}

describe('buildings beside the railway are whole or absent', () => {
  let world: WorldScene;
  let free: () => void;
  let drawn: DrawnBuilding[];
  const surveyed = new Map<string, number>();

  beforeAll(async () => {
    const accept = CityLayer.prototype.accept;
    vi.spyOn(CityLayer.prototype, 'accept').mockImplementation(function (this: CityLayer, event) {
      const b = event.payload.mesh?.buildings;
      for (let t = 0; b && t < b.indices.length; t += 3) {
        const id = `senk-tile-${event.key}#${b.aBldg[b.indices[t] as number]}`;
        surveyed.set(id, (surveyed.get(id) ?? 0) + 1);
      }
      accept.call(this, event);
    });
    vi.stubGlobal('document', stubDocument());
    ({ world, free } = await buildWorld(
      new GpuResourceRegistry(),
      new GlbSkeletonSource(),
      12_000,
    ));
    world.city.update(new THREE.Vector3(0, 60, 0));
    await world.city.manager.idle();
    drawn = survey(world);
  }, 120_000);
  afterAll(() => {
    free();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const near = (hubId: string, radiusM: number) => {
    const at = world.platformSpot(hubId)?.position as THREE.Vector3;
    return drawn.filter((b) => Math.hypot(b.x - at.x, b.z - at.z) < radiusM);
  };

  it('never draws part of a building', () => {
    expect(drawn).toHaveLength(5040);
    expect(surveyed.size).toBe(5040);
    const partly = drawn.filter((b) => b.triangles !== 0 && b.triangles !== surveyed.get(b.id));
    expect(partly.map((b) => b.id)).toEqual([]);
  });

  it('cuts no building at Yoyogi: no half shells beside the platforms', () => {
    const around = near('yoyogi', 400);
    expect(around.length).toBeGreaterThan(100);
    expect(around.filter((b) => b.cut > 0)).toEqual([]);
    expect(around.filter((b) => b.triangles === 0).length).toBeLessThanOrEqual(8);
  });

  it('opens only the few buildings that really stand over the tracks', () => {
    const opened = drawn.filter((b) => b.cut > 0);
    expect(opened.length).toBeGreaterThan(0);
    expect(opened.length).toBeLessThanOrEqual(6);
    expect(drawn.filter((b) => b.triangles === 0).length).toBeLessThanOrEqual(16);
  });
});

describe('nothing hangs in the air beside the line', () => {
  let world: WorldScene;
  let free: () => void;

  beforeAll(async () => {
    vi.stubGlobal('document', stubDocument());
    ({ world, free } = await buildWorld(
      new GpuResourceRegistry(),
      new GlbSkeletonSource(),
      12_000,
    ));
    world.city.update(new THREE.Vector3(0, 60, 0));
    await world.city.manager.idle();
    world.updateHalls();
    world.scene.updateMatrixWorld(true);
  }, 120_000);
  afterAll(() => {
    free();
    vi.unstubAllGlobals();
  });

  it('draws no overhead beam without a mast under it', () => {
    const shown = (mesh: THREE.InstancedMesh, i: number) => {
      const m = new THREE.Matrix4();
      mesh.getMatrixAt(i, m);
      return Math.abs(m.determinant()) > 1e-9;
    };
    let beams = 0;
    for (const { catenary } of world.track.corridors) {
      for (let i = 0; catenary && i < catenary.beams.count; i += 1) {
        if (shown(catenary.beams, i)) {
          beams += 1;
          expect(shown(catenary.poles, i * 2) || shown(catenary.poles, i * 2 + 1)).toBe(true);
        }
      }
    }
    expect(beams).toBeGreaterThan(20);
  });

  it('closes openings only under buildings that stand over the tracks', () => {
    const hall = world.track.group.getObjectByName('senk-over-track-hall') as THREE.Mesh;
    const p = hall.geometry.getAttribute('position');
    const at = world.platformSpot('yoyogi')?.position as THREE.Vector3;
    expect(p.count).toBeGreaterThan(0);
    for (let i = 0; i < p.count; i += 1) {
      expect(Math.hypot(p.getX(i) - at.x, p.getZ(i) - at.z)).toBeGreaterThan(250);
    }
  });
});

describe('what happens to a building', () => {
  const base = { insideM2: 80, depthM: 2.5, farSideM2: 0, topAboveRailM: 38 };
  it.each([
    ['clear of the line', { ...base, insideM2: 0, depthM: 0 }, 'clear'],
    ['touching the platform edge', { ...base, depthM: 0.5 }, 'whole'],
    ['a tower with one side in the way', base, 'removed'],
    ['a station building over the tracks', { ...base, farSideM2: 400 }, 'over_track'],
    ['a low roof over the tracks', { ...base, farSideM2: 400, topAboveRailM: 7 }, 'removed'],
  ] as const)('%s', (_name, clearance, fate) => {
    expect(buildingFate(clearance)).toBe(fate);
  });
});
