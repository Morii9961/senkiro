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
  meshes: {
    primitives: {
      attributes: { POSITION: number; TEXCOORD_0?: number };
      material: number;
      extensions: Record<string, { bufferView: number }>;
    }[];
  }[];
  materials: {
    name: string;
    alphaMode?: string;
    doubleSided?: boolean;
    pbrMetallicRoughness?: { baseColorFactor?: number[] };
  }[];
  accessors: { min: number[]; max: number[] }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
}

function read(path: string) {
  const file = readFileSync(new URL(`../${path}`, import.meta.url));
  expect(file.byteLength).toBeLessThanOrEqual(v3AssetProfile.maxBytes);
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
      const glass = doc.materials.find((m) => m.name === 'mat_v3_train_glass');
      expect(glass).toMatchObject({ alphaMode: 'BLEND', doubleSided: true });
      expect(glass?.pbrMetallicRoughness?.baseColorFactor?.[3]).toBeCloseTo(0.23);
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
      }
      for (const n of doc.nodes.filter((o) =>
        /^(cab_mfd_|saloon_lcd_|sign_dest_front)/.test(o.name),
      )) {
        const primitive = doc.meshes[n.mesh ?? -1]?.primitives[0];
        expect(primitive?.attributes.TEXCOORD_0).toBeTypeOf('number');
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
