import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { v2AllSharedFleetAssets } from '../src/manifests/v2-shared-fleet.ts';
import {
  v3AssetProfile,
  v3Cars,
  v3DoorNodes,
  v3SharedMounts,
  v3StationModules,
} from '../src/manifests/v3-fleet-station.ts';

interface Node {
  name: string;
  translation?: [number, number, number];
  scale?: number[];
  matrix?: number[];
  mesh?: number;
  extras?: { strokeX?: number; castShadow?: boolean };
}
const draco = 'KHR_draco_mesh_compression';
interface Doc {
  extensionsRequired: string[];
  scenes: { extras: { dracoLevel: number; positionBits: number } }[];
  nodes: Node[];
  textures: { source: number }[];
  images: { bufferView: number; mimeType: string }[];
  meshes: {
    primitives: {
      attributes: { POSITION: number; TANGENT?: number; TEXCOORD_0?: number };
      material: number;
      extensions: Record<string, { bufferView: number }>;
    }[];
  }[];
  materials: {
    name: string;
    emissiveFactor?: number[];
    alphaMode?: string;
    doubleSided?: boolean;
    normalTexture?: { index: number };
    extensions?: {
      KHR_materials_ior?: { ior: number };
      KHR_materials_clearcoat?: { clearcoatFactor: number };
    };
    pbrMetallicRoughness?: {
      baseColorFactor?: number[];
      metallicRoughnessTexture?: { index: number };
    };
  }[];
  accessors: { min: number[]; max: number[] }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
}

function read(path: string) {
  const file = readFileSync(new URL(`../${path}`, import.meta.url));
  expect(file.toString('ascii', 0, 4)).toBe('glTF');
  expect(file.readUInt32LE(4)).toBe(2);
  expect(file.readUInt32LE(8)).toBe(file.length);
  const end = file.readUInt32LE(12) + 20;
  const json = file.toString('utf8', 20, end);
  expect(json).not.toMatch(/"uri"\s*:/);
  const doc = JSON.parse(json) as Doc;
  expect(file.toString('ascii', end + 4, end + 8)).toBe('BIN\0');
  expect(file.readUInt32LE(end) + end + 8).toBe(file.length);
  return { doc, file, start: end + 8 };
}

describe('V3 fleet and station', () => {
  it('keeps the integrated GLB size uncapped', () => {
    expect(v3AssetProfile.maxBytes).toBeNull();
  });

  for (const asset of [...Object.values(v3Cars), ...Object.values(v3StationModules)]) {
    it(asset.glbPath, () => {
      const { doc, file, start } = read(asset.glbPath);
      expect(doc.extensionsRequired).toContain(draco);
      expect(doc.scenes[0]?.extras).toMatchObject({ dracoLevel: 8, positionBits: 16 });
      for (const mesh of doc.meshes) {
        for (const p of mesh.primitives) {
          const view = doc.bufferViews[p.extensions[draco]?.bufferView ?? -1];
          const offset = start + (view?.byteOffset ?? 0);
          expect(view?.byteLength).toBeGreaterThan(5);
          expect(file.toString('ascii', offset, offset + 5)).toBe('DRACO');
        }
      }
      const nodes = new Map(doc.nodes.map((n) => [n.name, n]));
      expect(nodes.size).toBe(doc.nodes.length);
      for (const n of doc.nodes) {
        expect(n.scale ?? [1, 1, 1]).toEqual([1, 1, 1]);
        expect(n.matrix).toBeUndefined();
      }
      for (const name of asset.requiredNodes) {
        expect(nodes.get(name)?.mesh, name).toBeTypeOf('number');
      }
      if ('sockets' in asset) {
        for (const [key, position] of Object.entries(asset.sockets)) {
          const socket = nodes.get(key);
          expect(socket).toBeDefined();
          expect(socket?.mesh).toBeUndefined();
          for (const [i, v] of position.entries()) {
            expect(socket?.translation?.[i] ?? 0).toBeCloseTo(v, 5);
          }
        }
        const positions = doc.meshes.flatMap((m) =>
          m.primitives.map((p) => doc.accessors[p.attributes.POSITION]),
        );
        expect(Math.min(...positions.map((p) => p?.min[0] ?? Infinity))).toBeCloseTo(
          -asset.pitchM / 2,
          3,
        );
        expect(Math.max(...positions.map((p) => p?.max[0] ?? -Infinity))).toBeCloseTo(
          asset.pitchM / 2,
          3,
        );
        return;
      }
      const bounds = (key: string) => {
        const mesh = doc.meshes[nodes.get(key)?.mesh ?? -1];
        const positions = mesh?.primitives.map((p) => doc.accessors[p.attributes.POSITION]) ?? [];
        return [0, 1, 2].map((i) => {
          const min = Math.min(...positions.map((p) => p?.min[i] ?? Infinity));
          const max = Math.max(...positions.map((p) => p?.max[i] ?? -Infinity));
          return { size: max - min, center: (min + max) / 2 };
        });
      };
      const [length, height, width] = bounds('hvac_au737_center');
      expect(length?.size).toBeCloseTo(4.38, 3);
      expect(height?.size).toBeCloseTo(0.36, 2);
      expect(width?.size).toBeCloseTo(2.03, 2);
      expect(doc.nodes.filter((n) => n.name.startsWith('sign_dest_side'))).toHaveLength(2);
      for (const side of ['L', 'R']) {
        const [x, , z] = bounds(`sign_dest_side_${side}`);
        expect(x?.size).toBeCloseTo(0.63, 4);
        expect(x?.center).toBeCloseTo(0, 4);
        expect(z?.center).toBeCloseTo(side === 'L' ? -1.475 : 1.475, 4);
      }
      if (asset === v3Cars.lead) {
        const [, h, w] = bounds('cab_windscreen');
        expect(h?.size).toBeCloseTo(0.96, 4);
        expect(w?.size).toBeCloseTo(2.6, 4);
        expect(doc.nodes.filter((n) => n.name.startsWith('cab_wiper_'))).toHaveLength(3);
        const tail = doc.materials.find((m) => m.name === 'mat_v3_tail');
        expect(tail).toBeDefined();
        expect(tail?.emissiveFactor ?? [0, 0, 0]).toEqual([0, 0, 0]);
        for (const side of ['L', 'R'] as const) {
          const [, tailH, tailZ] = bounds(`light_tail_${side}`);
          const [, headH, headZ] = bounds(`light_head_${side}`);
          expect(tailH?.size ?? 0).toBeGreaterThan(tailZ?.size ?? Number.POSITIVE_INFINITY);
          expect(tailH?.size ?? 0).toBeGreaterThan((tailZ?.size ?? Number.POSITIVE_INFINITY) * 3);
          expect(Math.abs(tailZ?.center ?? Number.POSITIVE_INFINITY)).toBeLessThan(
            Math.abs(headZ?.center ?? 0),
          );
          expect(headH?.size ?? 0).toBeGreaterThan(0.08);
          expect(headZ?.size ?? 0).toBeGreaterThan(0.08);
        }
      }
      const maps = new Set<number>();
      for (const finish of ['brushed', 'dull']) {
        const steel = doc.materials.find((m) => m.name === `mat_v3_${finish}`);
        for (const map of [
          steel?.normalTexture,
          steel?.pbrMetallicRoughness?.metallicRoughnessTexture,
        ]) {
          const image = doc.textures[map?.index ?? -1]?.source ?? -1;
          maps.add(image);
          const png = doc.images[image];
          expect(png?.mimeType).toBe('image/png');
          const offset = start + (doc.bufferViews[png?.bufferView ?? -1]?.byteOffset ?? 0);
          expect(file.readUInt32BE(offset + 16)).toBeGreaterThanOrEqual(2048);
          expect(file.readUInt32BE(offset + 20)).toBeGreaterThanOrEqual(2048);
        }
        const surfaces = doc.meshes.flatMap((m) =>
          m.primitives.filter((p) => doc.materials[p.material] === steel),
        );
        expect(surfaces.length).toBeGreaterThan(0);
        for (const p of surfaces) {
          expect(p.attributes.TEXCOORD_0).toBeTypeOf('number');
          expect(p.attributes.TANGENT).toBeTypeOf('number');
        }
      }
      expect(maps.size).toBe(4);
      const glass = doc.materials.find((m) => m.name === 'mat_v3_train_glass');
      expect(glass).toMatchObject({ alphaMode: 'BLEND', doubleSided: true });
      expect(glass?.pbrMetallicRoughness?.baseColorFactor?.[3]).toBeCloseTo(0.41);
      expect(glass?.extensions?.KHR_materials_ior?.ior).toBeCloseTo(1.52);
      expect(glass?.extensions?.KHR_materials_clearcoat?.clearcoatFactor).toBeCloseTo(0.78);
      expect(nodes.get('bogie_front')?.translation?.[0]).toBeCloseTo(6.9, 4);
      expect(nodes.get('bogie_rear')?.translation?.[0]).toBeCloseTo(-6.9, 4);
      expect(doc.nodes.filter((n) => /^door_[LR]/.test(n.name))).toHaveLength(16);
      for (const key of v3DoorNodes) {
        const n = nodes.get(key);
        const d = key.endsWith('_a') ? 1 : -1;
        const center = asset.doorCentersM[Number(key[6]) - 1] ?? Number.NaN;
        expect(n?.translation?.[0]).toBeCloseTo(center + d * 0.325, 5);
        expect(n?.translation?.[2]).toBeCloseTo(key[5] === 'L' ? -1.435 : 1.435, 5);
        expect(n?.extras).toMatchObject({ strokeX: d * 0.65, castShadow: true });
        const parts = doc.meshes[n?.mesh ?? -1]?.primitives ?? [];
        expect(parts.some((p) => doc.materials[p.material] === glass)).toBe(true);
        expect(parts.some((p) => doc.materials[p.material]?.name === 'mat_v3_labels')).toBe(true);
      }
      for (const n of doc.nodes.filter((o) => /^(cab_mfd_|saloon_lcd_|sign_dest_)/.test(o.name))) {
        const parts = doc.meshes[n.mesh ?? -1]?.primitives ?? [];
        expect(
          parts.some((p) => typeof p.attributes.TEXCOORD_0 === 'number'),
          n.name,
        ).toBe(true);
      }
    });
  }
  it('accounts for all W2-S3 assets and preserves their mounting planes', () => {
    expect(Object.keys(v3SharedMounts)).toHaveLength(21);
    for (const key of Object.keys(v3SharedMounts) as (keyof typeof v3SharedMounts)[]) {
      const mount = v3SharedMounts[key];
      const plane = v2AllSharedFleetAssets[key].anchorPlane;
      if (mount === 'socket_signal' || mount === 'railTop') {
        expect(plane).toBe('railTop');
      } else if (mount === 'ground') {
        expect(plane).toBe('ground');
      } else if (mount === 'streetMast') {
        expect(plane).toBe('socket');
      } else {
        const [, y, z] = v3StationModules.bay.sockets[mount];
        expect(plane).toBe(y === 0 ? 'platform' : z === 0.138 ? 'columnMount' : 'hanger');
      }
    }
  });
});
