import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { p4AssetProfile, p4Fleet } from '../src/manifests/p4-fleet.ts';

// Packs live outside Git. Without them the GLB tests are reported as skipped.
// Worktrees sit in <root>/SENKIRO/<branch>, packs in <root>/SENKIRO-packs.
const packs =
  process.env.SENKIRO_PACKS_DIR ??
  resolve(fileURLToPath(new URL('../../../', import.meta.url)), '../../SENKIRO-packs');
const draco = 'KHR_draco_mesh_compression';
const folder = new URL('../blender-src/p4-fleet/', import.meta.url);

interface Spec {
  series: string;
  materials?: Record<
    string,
    { paint?: boolean; clearcoat?: number; clearcoatRoughness?: number; alpha?: number }
  >;
  cars: Record<
    string,
    { file: string; number: string; audit: { length: number; steel?: boolean } }
  >;
}

const specs = readdirSync(folder)
  .filter((name) => existsSync(new URL(`${name}/spec.json`, folder)))
  .map((name) => JSON.parse(readFileSync(new URL(`${name}/spec.json`, folder), 'utf8')) as Spec);

interface Doc {
  extensionsRequired: string[];
  scenes: { extras: { dracoLevel: number; positionBits: number } }[];
  nodes: {
    name: string;
    translation?: number[];
    scale?: number[];
    matrix?: number[];
    mesh?: number;
    children?: number[];
    extras?: Record<string, number | boolean>;
  }[];
  textures: { source: number }[];
  images: { bufferView: number; mimeType: string }[];
  meshes: {
    primitives: {
      attributes: { POSITION: number; TANGENT?: number; TEXCOORD_0?: number };
      indices: number;
      material: number;
      extensions: Record<string, { bufferView: number }>;
    }[];
  }[];
  materials: {
    name: string;
    alphaMode?: string;
    normalTexture?: { index: number };
    extensions?: {
      KHR_materials_ior?: { ior: number };
      KHR_materials_clearcoat?: { clearcoatFactor: number; clearcoatRoughnessFactor?: number };
    };
    pbrMetallicRoughness?: {
      baseColorFactor?: number[];
      metallicRoughnessTexture?: { index: number };
    };
  }[];
  accessors: { min: number[]; max: number[]; count: number }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
}

function read(file: Buffer) {
  expect(file.toString('ascii', 0, 4)).toBe('glTF');
  expect(file.readUInt32LE(4)).toBe(2);
  expect(file.readUInt32LE(8)).toBe(file.length);
  const end = file.readUInt32LE(12) + 20;
  const json = file.toString('utf8', 20, end);
  expect(json).not.toMatch(/"uri"\s*:/);
  expect(file.toString('ascii', end + 4, end + 8)).toBe('BIN\0');
  return { doc: JSON.parse(json) as Doc, start: end + 8 };
}

describe('P4 fleet manifest', () => {
  it('has at least one series and no size cap', () => {
    expect(Object.keys(p4Fleet).length).toBeGreaterThan(0);
    expect(p4AssetProfile.maxBytes).toBeNull();
  });

  it('is only reachable through its subpath', () => {
    const root = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
    expect(root).not.toMatch(/p4-fleet/);
  });

  for (const [key, series] of Object.entries(p4Fleet)) {
    it(`${key} is complete and matches its spec`, () => {
      expect(series.packId).toBe(`p4-fleet/${key}`);
      expect(series.version).toMatch(/^\d{4}\.\d{2}\.\d{2}-\d+$/);
      expect(series.sources.length).toBeGreaterThan(0);
      for (const source of series.sources) {
        expect(source.url).toMatch(/^https:\/\//);
        expect(source.accessed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(source.license).not.toBe('');
      }
      const spec = specs.find((s) => s.series === key);
      expect(Object.keys(series.cars)).toEqual(Object.keys(spec?.cars ?? {}));
      for (const [name, car] of Object.entries(series.cars)) {
        const wanted = spec?.cars[name];
        expect([car.file, car.number], name).toEqual([wanted?.file, wanted?.number]);
        expect(car.bodyLengthM).toBe(wanted?.audit.length);
        expect(car.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(car.bytes).toBeGreaterThan(1_000_000);
        expect(car.couplingLengthM).toBeGreaterThanOrEqual(car.bodyLengthM);
        expect(car.nodes).toEqual([...car.nodes].sort());
        expect(new Set(car.nodes).size).toBe(car.nodes.length);
        for (const node of ['body_shell', 'side_glazing', 'bogie_front', 'bogie_rear']) {
          expect(car.nodes).toContain(node);
        }
        expect(car.doors.length).toBeGreaterThan(0);
        for (const side of ['L', 'R']) {
          expect(car.doors.filter((d) => d.node[5] === side)).toHaveLength(car.doors.length / 2);
        }
        for (const door of car.doors) {
          expect(car.nodes).toContain(door.node);
          expect(Math.abs(door.strokeX)).toBeGreaterThan(0.5);
        }
      }
    });
  }
});

// Material sample of common/paint_sample.py: proves the lacquer of painted trains reaches the GLB.
const sample = join(packs, 'p4-fleet', 'paint-sample', '2026.12.23-1');
describe.skipIf(!existsSync(sample))('P4 fleet paint sample', () => {
  it('carries KHR_materials_clearcoat on the painted materials only', () => {
    const index = JSON.parse(readFileSync(join(sample, 'pack-index.json'), 'utf8'));
    const file = readFileSync(join(sample, index.files[0].path));
    expect(file.length).toBe(index.files[0].bytes);
    expect(createHash('sha256').update(file).digest('hex')).toBe(index.files[0].sha256);
    const { doc } = read(file);
    const coats = new Map(
      doc.materials.map((m) => [m.name, m.extensions?.KHR_materials_clearcoat]),
    );
    expect(coats.get('mat_v3_paint_body')?.clearcoatFactor).toBeCloseTo(0.92);
    expect(coats.get('mat_v3_paint_body')?.clearcoatRoughnessFactor).toBeCloseTo(0.06);
    expect(coats.get('mat_v3_paint_band')?.clearcoatFactor).toBeCloseTo(1);
    expect(coats.get('mat_v3_paint_band')?.clearcoatRoughnessFactor).toBeCloseTo(0.05);
    expect(coats.has('mat_v3_plain')).toBe(true);
    expect(coats.get('mat_v3_plain')).toBeUndefined();
  });
});

for (const [key, series] of Object.entries(p4Fleet)) {
  const pack = join(packs, 'p4-fleet', key, series.version);
  const present = existsSync(pack);
  describe.skipIf(!present)(`P4 fleet GLBs ${key} ${series.version}`, () => {
    it('pack-index.json lists exactly the manifest files', () => {
      const index = JSON.parse(readFileSync(join(pack, 'pack-index.json'), 'utf8'));
      expect(index).toMatchObject({
        schemaVersion: 1,
        packId: series.packId,
        kind: 'fleet-glb',
        version: series.version,
      });
      expect(index.builtFrom.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(index.files).toEqual(
        Object.values(series.cars).map(({ file, bytes, sha256 }) => ({
          path: file,
          bytes,
          sha256,
          mediaType: 'model/gltf-binary',
        })),
      );
    });

    for (const [name, car] of Object.entries(series.cars)) {
      it(`${name} matches the manifest and the fleet quality bar`, () => {
        const file = readFileSync(join(pack, car.file));
        expect(file.length).toBe(car.bytes);
        expect(createHash('sha256').update(file).digest('hex')).toBe(car.sha256);
        const { doc, start } = read(file);
        expect(doc.extensionsRequired).toContain(draco);
        expect(doc.scenes[0]?.extras).toMatchObject({
          dracoLevel: p4AssetProfile.dracoLevel,
          positionBits: p4AssetProfile.positionBits,
        });
        expect(doc.nodes.map((n) => n.name).sort()).toEqual(car.nodes);
        for (const n of doc.nodes) {
          expect(n.scale ?? [1, 1, 1]).toEqual([1, 1, 1]);
          expect(n.matrix).toBeUndefined();
        }
        let triangles = 0;
        for (const node of doc.nodes) {
          for (const p of doc.meshes[node.mesh ?? -1]?.primitives ?? []) {
            triangles += (doc.accessors[p.indices]?.count ?? 0) / 3;
          }
        }
        expect(triangles).toBe(car.triangles);
        for (const mesh of doc.meshes) {
          for (const p of mesh.primitives) {
            const offset =
              start + (doc.bufferViews[p.extensions[draco]?.bufferView ?? -1]?.byteOffset ?? 0);
            expect(file.toString('ascii', offset, offset + 5)).toBe('DRACO');
          }
        }

        const nodes = new Map(doc.nodes.map((n) => [n.name, n]));
        const glass = doc.materials.find((m) => m.name === 'mat_v3_train_glass');
        for (const door of car.doors) {
          const node = nodes.get(door.node);
          expect(node?.translation?.[0], door.node).toBeCloseTo(door.x, 3);
          expect(Math.sign(node?.translation?.[2] ?? 0)).toBe(door.node[5] === 'L' ? -1 : 1);
          expect(node?.extras?.strokeX).toBeCloseTo(door.strokeX, 3);
          const parts = doc.meshes[node?.mesh ?? -1]?.primitives ?? [];
          expect(parts.some((p) => doc.materials[p.material] === glass)).toBe(true);
        }
        for (const [i, bogie] of ['bogie_rear', 'bogie_front'].entries()) {
          expect(nodes.get(bogie)?.translation?.[0]).toBeCloseTo(car.bogieCentersM[i] ?? NaN, 3);
        }

        // A painted body (or painted steel front cap on a stainless train) carries its lacquer;
        // nothing but paint and window glass does.
        const spec = specs.find((s) => s.series === key);
        const materials = spec?.materials ?? {};
        const isSteel = spec?.cars[name]?.audit?.steel !== false;
        const paints = Object.keys(materials).filter((k) => materials[k]?.paint);
        const usedPaints = paints.filter((paint) =>
          doc.materials.some((m) => m.name === `mat_v3_${paint}`),
        );
        if (!isSteel) {
          expect(usedPaints.length, name).toBeGreaterThan(0);
        }
        for (const paint of usedPaints) {
          const coat = doc.materials.find((m) => m.name === `mat_v3_${paint}`)?.extensions
            ?.KHR_materials_clearcoat;
          expect(coat?.clearcoatFactor, paint).toBeCloseTo(materials[paint]?.clearcoat ?? 0.92, 3);
          expect(coat?.clearcoatRoughnessFactor, paint).toBeCloseTo(
            materials[paint]?.clearcoatRoughness ?? 0.06,
            3,
          );
        }
        const opaqueCoated = doc.materials
          .filter((m) => m.extensions?.KHR_materials_clearcoat && m.alphaMode !== 'BLEND')
          .map((m) => m.name.slice(7));
        expect(opaqueCoated.sort()).toEqual([...usedPaints].sort());

        // Stainless trains: two brushed-steel looks, each with its own 2048 px normal and roughness maps.
        const maps = new Set<number>();
        const finishes = isSteel ? ['brushed', 'dull'] : [];
        for (const finish of finishes) {
          const steel = doc.materials.find((m) => m.name === `mat_v3_${finish}`);
          for (const map of [
            steel?.normalTexture,
            steel?.pbrMetallicRoughness?.metallicRoughnessTexture,
          ]) {
            const image = doc.textures[map?.index ?? -1]?.source ?? -1;
            maps.add(image);
            const offset =
              start + (doc.bufferViews[doc.images[image]?.bufferView ?? -1]?.byteOffset ?? 0);
            expect(file.readUInt32BE(offset + 16)).toBeGreaterThanOrEqual(2048);
            expect(file.readUInt32BE(offset + 20)).toBeGreaterThanOrEqual(2048);
          }
          expect(steel?.extensions?.KHR_materials_clearcoat).toBeUndefined();
          const surfaces = doc.meshes.flatMap((m) =>
            m.primitives.filter((p) => doc.materials[p.material] === steel),
          );
          expect(surfaces.length).toBeGreaterThan(0);
          for (const p of surfaces) {
            expect(p.attributes.TEXCOORD_0).toBeTypeOf('number');
            expect(p.attributes.TANGENT).toBeTypeOf('number');
          }
        }
        expect(maps.size).toBe(finishes.length * 2);
        expect(glass?.alphaMode).toBe('BLEND');
        expect(glass?.pbrMetallicRoughness?.baseColorFactor?.[3]).toBeCloseTo(0.41);
        expect(glass?.extensions?.KHR_materials_ior?.ior).toBeCloseTo(1.52);
        expect(glass?.extensions?.KHR_materials_clearcoat?.clearcoatFactor).toBeCloseTo(0.78);
        for (const n of doc.nodes.filter((o) =>
          /^(cab_mfd_|saloon_lcd_|sign_dest_|sign_type_)/.test(o.name),
        )) {
          const parts = doc.meshes[n.mesh ?? -1]?.primitives ?? [];
          expect(
            parts.some((p) => typeof p.attributes.TEXCOORD_0 === 'number'),
            n.name,
          ).toBe(true);
        }
      });
    }
  });
}
