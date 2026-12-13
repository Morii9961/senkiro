import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import spec from '../../../docs/3d-research/e235-dimensions.json';
import { e235Assets, e235Formation } from '../src/index.ts';

const contract = spec.blenderContract;
const codec = 'KHR_draco_mesh_compression';
interface GlbNode {
  name: string;
  mesh?: number;
  children?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
  matrix?: number[];
  extras?: { slideX?: number };
}
interface Glb {
  extensionsRequired: string[];
  images?: { name: string; mimeType: string; bufferView: number }[];
  scenes: { nodes: number[] }[];
  nodes: GlbNode[];
  meshes: {
    primitives: {
      indices: number;
      material: number;
      attributes: Record<string, number>;
      extensions: Record<string, { bufferView: number }>;
    }[];
  }[];
  materials: {
    name: string;
    alphaMode?: string;
    pbrMetallicRoughness: { baseColorFactor: number[] };
  }[];
  accessors: { count: number; min: number[]; max: number[] }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
}

function inspect(id: keyof typeof e235Assets) {
  const data = readFileSync(new URL(`../${e235Assets[id].glbPath}`, import.meta.url));
  expect(data.toString('ascii', 0, 4)).toBe('glTF');
  expect(data.readUInt32LE(4)).toBe(2);
  expect(data.readUInt32LE(8)).toBe(data.length);
  const end = 20 + data.readUInt32LE(12);
  expect(data.toString('ascii', 16, 20)).toBe('JSON');
  expect(data.toString('ascii', end + 4, end + 8)).toBe('BIN\0');
  expect(end + 8 + data.readUInt32LE(end)).toBe(data.length);
  const doc = JSON.parse(data.toString('utf8', 20, end)) as Glb;
  expect(doc.extensionsRequired).toContain(codec);
  for (const mesh of doc.meshes) {
    for (const p of mesh.primitives) {
      const view = doc.bufferViews[p.extensions[codec]?.bufferView ?? -1];
      if (!view) {
        throw new Error('Missing Draco buffer');
      }
      const offset = end + 8 + (view.byteOffset ?? 0);
      expect(offset + view.byteLength).toBeLessThanOrEqual(data.length);
      expect(data.toString('ascii', offset, offset + 5)).toBe('DRACO');
      if (/sign_screen|led_dest/.test(doc.materials[p.material]?.name ?? '')) {
        expect(p.attributes.TEXCOORD_0).toBeDefined();
      }
    }
  }
  return { doc, bytes: data.length };
}

describe('E235-0 / W0-S3', () => {
  it('keeps the R1 cab proportions, embedded halftone and individual door headers', () => {
    const { doc } = inspect('leadLod0');
    const faces = (name: string, slot: string) => {
      const node = doc.nodes.find((n) => n.name === name);
      const group = doc.meshes[node?.mesh ?? -1]?.primitives.find(
        (p) => doc.materials[p.material]?.name === slot,
      );
      const position = doc.accessors[group?.attributes.POSITION ?? -1];
      if (!group || !position) {
        throw new Error(`${name} / ${slot}`);
      }
      return { position, attributes: group.attributes };
    };
    expect(doc.images?.map((img) => img.name).sort()).toEqual(['dots', 'route']);
    for (const img of doc.images ?? []) {
      expect(img.mimeType).toBe('image/png');
      expect(doc.bufferViews[img.bufferView]?.byteLength).toBeGreaterThan(0);
    }
    const nose = 'cab_front_assembly';
    const windscreen = faces(nose, 'mat_e235_glass_ext').position;
    expect(windscreen.min[1]).toBeCloseTo(2.196, 4);
    expect(windscreen.max[1]).toBeCloseTo(3.156, 4);
    const rim = faces(nose, 'mat_e235_yamanote_green');
    expect(rim.position.max[0]).toBeCloseTo(9.82, 4);
    expect(rim.attributes.TEXCOORD_0).toBeDefined();
    const header = faces('body_shell', 'mat_e235_yamanote_green').position;
    expect(header.min[0]).toBeCloseTo(-8.06, 4);
    expect(header.max[0]).toBeCloseTo(7.37, 4);
    for (const side of ['L', 'R']) {
      const lamp = faces(`light_head_${side}`, 'mat_e235_lamp_head').position;
      expect(lamp.max[2]).toBeLessThan(0.06);
      expect(lamp.min[2]).toBeGreaterThan(-0.06);
    }
    const skirt = faces(nose, 'mat_e235_skirt_silver').position;
    expect(skirt.min[1]).toBeCloseTo(0.162, 4);
    expect(skirt.max[1]).toBeCloseTo(0.605, 4);
  });
  it('keeps every car in local door coordinates before yaw', () => {
    expect(e235Formation.doorMotion).toEqual(contract.doorMotion);
    const cars = spec.yamanote11CarConsist.carsFrontToRearInnerLoop;
    expect(e235Formation.carsFrontToRearInnerLoop).toHaveLength(11);
    for (const car of cars) {
      const template = spec.carTemplates[car.templateId as keyof typeof spec.carTemplates];
      const actual = e235Formation.carsFrontToRearInnerLoop[car.orderIndex];
      expect(actual).toMatchObject({
        carNumber: car.carNumber,
        pantographs: car.pantographs,
        yawOffsetRad: car.yawOffsetRad,
        centerOffsetFromLeadCouplerMm: car.centerOffsetFromLeadCouplerMm,
        doorCentersXMm: template.doorCentersXMm,
        bodyLengthMm: template.bodyLengthMm,
        sideSceneIndex: car.carNumber === 10 ? 1 : 0,
      });
      if (car.carNumber === 10) {
        expect(7.41 + (actual?.door1DeltaXM ?? 0)).toBeCloseTo(6.72);
      }
    }
  });
  it('fits the suite budget', () => {
    expect(Object.values(e235Assets).reduce((n, a) => n + a.bytes, 0)).toBeLessThanOrEqual(
      contract.totalSuiteBudgetBytes,
    );
  });
  for (const id of Object.keys(e235Assets) as (keyof typeof e235Assets)[]) {
    it(`${id} binary, pivots, materials and per-occurrence budgets`, () => {
      const { doc, bytes } = inspect(id);
      const asset = e235Assets[id];
      const budget = contract.lodBudgets[id];
      expect(asset.glbPath).toBe(`assets/glb/e235/${budget.file}`);
      expect(bytes).toBe(asset.bytes);
      expect(bytes).toBeLessThanOrEqual(Math.min(budget.maxBytes, contract.singleGlbMaxBytes));
      expect(doc.materials.map((m) => m.name)).toEqual(asset.materialSlots);
      for (const name of asset.materialSlots) {
        expect(contract.materialSlots).toContain(name);
        expect(name.startsWith(id === 'cabinBay' ? 'mat_cabin_' : 'mat_e235_')).toBe(true);
      }
      const names = doc.nodes.map((n) => n.name);
      expect(new Set(names)).toEqual(new Set(asset.requiredNodes));
      let count = 0;
      const get = (name: string) => doc.nodes.find((n) => n.name === name);
      const children = (name: string) => get(name)?.children?.map((i) => doc.nodes[i]?.name);
      for (const n of doc.nodes) {
        expect(n.scale ?? [1, 1, 1]).toEqual([1, 1, 1]);
        expect(n.matrix).toBeUndefined();
        if (n.mesh === undefined) {
          continue;
        }
        const mesh = doc.meshes[n.mesh];
        if (!mesh) {
          throw new Error(n.name);
        }
        const tris = mesh.primitives.reduce(
          (sum, p) => sum + (doc.accessors[p.indices]?.count ?? NaN) / 3,
          0,
        );
        if ('maxTrianglesPerCar' in budget) {
          expect(tris).toBeLessThanOrEqual(budget.maxTrianglesPerCar);
          expect(n.translation?.[0] ?? 0).toBe((Number(n.name.slice(4)) - 6) * 20);
        }
        count += tris;
        if (n.name.startsWith('wheelset_')) {
          expect(n.translation?.[1]).toBeCloseTo(0.43, 5);
          expect(Math.abs(n.translation?.[0] ?? 0)).toBeCloseTo(1.05, 5);
          const low = Math.min(
            ...mesh.primitives.map(
              (p) => doc.accessors[p.attributes.POSITION ?? -1]?.min[1] ?? NaN,
            ),
          );
          expect(low).toBeCloseTo(-0.43, 5);
        }
        const door = /^(cabin_)?door_([LR])([1-4])_([ab])$/.exec(n.name);
        if (door) {
          const centers =
            id === 'leadLod0' ? spec.carTemplates.lead_tc_e235 : spec.carTemplates.mid_standard;
          const d = door[4] === 'a' ? 1 : -1;
          const x = (centers.doorCentersXMm[Number(door[3]) - 1] ?? NaN) / 1000;
          expect(n.translation?.[0]).toBeCloseTo(x + d * 0.325, 5);
          expect(n.translation?.[1]).toBeCloseTo(1.13, 5);
          expect(n.translation?.[2]).toBeCloseTo(
            door[1] ? 0 : (door[2] === 'L' ? -1 : 1) * 1.435,
            5,
          );
          expect(n.extras?.slideX).toBe(d * 0.65);
        }
      }
      expect(count).toBe(asset.triangles);
      if ('maxTriangles' in budget) {
        expect(count).toBeLessThanOrEqual(budget.maxTriangles);
      }
      if (id === 'leadLod0' || id === 'midLod0') {
        expect(children('doors_group')?.sort()).toEqual([...contract.requiredDoorNodes].sort());
        for (const bogie of contract.requiredBogieNodes) {
          expect(get(bogie)?.translation?.[0]).toBeCloseTo(bogie === 'bogie_front' ? 6.9 : -6.9, 5);
          expect(children(bogie)?.sort()).toEqual(['wheelset_1', 'wheelset_2']);
        }
        expect(names.filter((name) => name.startsWith('hvac_'))).toEqual(['hvac_au737_center']);
      }
      if (id === 'midLod0' || id === 'midLod1') {
        expect(doc.scenes[1]?.nodes.map((i) => names[i])).toEqual(['side_car10']);
        expect(children(asset.id.replaceAll('-', '_'))).not.toContain('side_car10');
      }
      if (id === 'cabinBay') {
        const glass = doc.materials.find((m) => m.name === 'mat_cabin_glass_inner');
        expect(glass?.alphaMode).toBe('BLEND');
        expect(glass?.pbrMetallicRoughness.baseColorFactor[3]).toBeCloseTo(0.14, 5);
        expect(
          new Set(doc.nodes.filter((n) => n.name.startsWith('strap_')).map((n) => n.mesh)).size,
        ).toBe(1);
        const positions = doc.meshes.flatMap((m) =>
          m.primitives.map((p) => doc.accessors[p.attributes.POSITION ?? -1]),
        );
        expect(Math.min(...positions.map((p) => p?.min[0] ?? NaN))).toBeCloseTo(-3.6, 5);
        expect(Math.max(...positions.map((p) => p?.max[0] ?? NaN))).toBeCloseTo(3.6, 5);
      }
    });
  }
});
