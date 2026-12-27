import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMaterialsSpecular, type Specular } from '@gltf-transform/extensions';
import { describe, expect, it } from 'vitest';
import { p4Fleet } from '../src/manifests/p4-fleet.ts';
import {
  fleetLodFromM,
  fleetLodHasNode,
  fleetLodPath,
  p4FleetLod,
  pickFleetLod,
} from '../src/manifests/p4-fleet-lod.ts';
import { makeLevel, measure, readGlb } from '../tools/fleet-lod/lod.ts';
import { decodePng, encodePng, shrink } from '../tools/fleet-lod/png.ts';
import { CONTRACT_NODES, DOOR_PAINT, RULES, SKIN, sinkM } from '../tools/fleet-lod/rules.ts';

// Packs live outside Git. Without them the tests that read them are reported as skipped.
const packs =
  process.env.SENKIRO_PACKS_DIR ??
  resolve(fileURLToPath(new URL('../../../', import.meta.url)), '../../SENKIRO-packs');

interface Json {
  extensionsRequired: string[];
  nodes: { name: string; translation?: number[]; children?: number[]; extras?: object }[];
  materials: { name: string }[];
}

function readJson(file: Buffer): Json {
  expect(file.toString('ascii', 0, 4)).toBe('glTF');
  expect(file.readUInt32LE(8)).toBe(file.length);
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as Json;
}

describe('fleet LOD choice', () => {
  it('takes the coarser level from its distance on', () => {
    expect(pickFleetLod(0)).toBe('near');
    expect(pickFleetLod(fleetLodFromM.mid - 0.1)).toBe('near');
    expect(pickFleetLod(fleetLodFromM.mid)).toBe('mid');
    expect(pickFleetLod(fleetLodFromM.far)).toBe('far');
    expect(pickFleetLod(5000)).toBe('far');
  });

  it('comes back later than it went', () => {
    expect(pickFleetLod(fleetLodFromM.far - 1, 'far')).toBe('far');
    expect(pickFleetLod(fleetLodFromM.far - 1, 'mid')).toBe('mid');
    expect(pickFleetLod(fleetLodFromM.far * 0.85, 'far')).toBe('mid');
    expect(pickFleetLod(1, 'far')).toBe('near');
  });

  it('gives no path for a train, car or version without levels', () => {
    expect(fleetLodPath({ series: 'none', version: '2026.01.01-1' }, 'mid', 'mid')).toBeNull();
    for (const [series, lod] of Object.entries(p4FleetLod)) {
      const pack = { series, version: lod.sourceVersion };
      const car = Object.values(p4Fleet[series]?.cars ?? {})[0]?.file.replace(/\.glb$/, '') ?? '';
      expect(fleetLodPath(pack, 'none', 'far')).toBeNull();
      expect(fleetLodPath({ series, version: '2000.01.01-1' }, car, 'mid')).toBeNull();
      expect(fleetLodPath(pack, car, 'near')).toBe(
        `p4-fleet/${series}/${lod.sourceVersion}/${car}.glb`,
      );
      expect(fleetLodPath(pack, car, 'far')).toBe(`${lod.packId}/${lod.version}/${car}.far.glb`);
    }
  });
});

describe('fleet LOD pictures', () => {
  it('survive a round trip', () => {
    const data = Uint8Array.from({ length: 7 * 5 * 4 }, (_, i) => (i * 37) % 256);
    expect(decodePng(encodePng({ width: 7, height: 5, data })).data).toEqual(data);
  });

  it('average light, not numbers, and leave clear pixels out', () => {
    const half = { width: 2, height: 1, data: Uint8Array.of(0, 0, 0, 255, 255, 255, 255, 255) };
    expect([...shrink(half, 1, 1, 'color').data]).toEqual([188, 188, 188, 255]);
    const clear = { width: 2, height: 1, data: Uint8Array.of(255, 0, 0, 0, 0, 255, 0, 255) };
    expect([...shrink(clear, 1, 1, 'color').data]).toEqual([0, 255, 0, 128]);
  });
});

/** A box car with a hidden inside, a lamp and one door leaf. */
async function toyCar(): Promise<Uint8Array> {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('Scene');
  const box = (material: string, size: [number, number, number], at: [number, number, number]) => {
    const [position, normal, index]: [number[], number[], number[]] = [[], [], []];
    for (let axis = 0; axis < 3; axis += 1) {
      for (const side of [-1, 1]) {
        const first = position.length / 3;
        for (const [u, v] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const) {
          const p = [0, 0, 0];
          const n = [0, 0, 0];
          p[axis] = side;
          n[axis] = side;
          p[(axis + 1) % 3] = u;
          p[(axis + 2) % 3] = v;
          position.push(...p.map((c, k) => (at[k] as number) + (c * (size[k] as number)) / 2));
          normal.push(...n);
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
    const accessor = (
      type: 'VEC3' | 'SCALAR',
      array: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
    ) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    return doc.createMesh().addPrimitive(
      doc
        .createPrimitive()
        .setMaterial(doc.createMaterial(material))
        .setAttribute('POSITION', accessor('VEC3', Float32Array.from(position)))
        .setAttribute('NORMAL', accessor('VEC3', Float32Array.from(normal)))
        .setIndices(accessor('SCALAR', Uint32Array.from(index))),
    );
  };
  const add = (name: string, mesh: ReturnType<typeof box>, at: [number, number, number]) =>
    scene.addChild(doc.createNode(name).setMesh(mesh).setTranslation(at));
  add('body_shell', box('mat_v3_brushed', [4, 1.5, 1.5], [0, 2, 0]), [0, 0, 0]);
  add('underfloor_equipment', box('mat_v3_cast', [0.5, 0.5, 0.5], [0, 2, 0]), [0, 0, 0]);
  add('tsurikawa', box('mat_v3_strap', [0.5, 0.5, 0.5], [0, 2, 0]), [0, 0, 0]);
  add('light_head_L', box('mat_v3_head', [0.1, 0.1, 0.1], [2.1, 2, 0.4]), [0, 0, 0]);
  add('door_L1_a', box('mat_v3_alloy', [1, 1, 0.05], [0, 0.5, 0]), [1, 1.5, -0.8]);
  return new NodeIO().writeBinary(doc);
}

describe('fleet LOD tool', () => {
  it('drops what nobody sees and keeps the names the runtime needs', async () => {
    const source = await toyCar();
    const near = measure(await readGlb(source), source);
    const midBytes = await makeLevel(source, 'mid');
    const mid = measure(await readGlb(midBytes), midBytes);
    expect(mid.nodes).toEqual(['body_shell', 'door_L1_a', 'light_head_L', 'underfloor_equipment']);
    expect(near.triangles).toBe(60);
    expect(mid.triangles).toBe(36);
    const door = (await readGlb(midBytes))
      .getRoot()
      .listNodes()
      .find((n) => n.getName() === 'door_L1_a');
    expect(door?.getTranslation()).toEqual([1, 1.5, -0.8]);
    const farBytes = await makeLevel(source, 'far');
    const far = await readGlb(farBytes);
    expect(measure(far, farBytes).nodes).toEqual(['body_shell', 'light_head_L']);
    const materials = far
      .getRoot()
      .listMaterials()
      .map((m) => m.getName());
    expect(materials.sort()).toEqual(['mat_v3_alloy', 'mat_v3_brushed', 'mat_v3_head']);
  });

  it('keeps a hollow roof clear of the paint that lies 1.5 mm above it', async () => {
    const height = (z: number) => 4 + z * z * 0.1;
    const doc = await readGlb(await toyCar());
    const buffer = doc.getRoot().listBuffers()[0] ?? null;
    const steps = 80;
    const position: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const z = (i / steps) * 2 - 1;
      position.push(-2, height(z), z, 2, height(z), z);
      if (i < steps) {
        const a = i * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const accessor = (
      type: 'VEC3' | 'SCALAR',
      array: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
    ) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    // Inwards, as on some sheets of the originals.
    const down = Float32Array.from(position, (_, i) => (i % 3 === 1 ? -1 : 0));
    const roof = doc
      .createPrimitive()
      .setMaterial(doc.createMaterial('mat_v3_roof'))
      .setAttribute('POSITION', accessor('VEC3', Float32Array.from(position)))
      .setAttribute('NORMAL', accessor('VEC3', down))
      .setIndices(accessor('SCALAR', Uint32Array.from(index)));
    const shell = (d: Document) =>
      d
        .getRoot()
        .listNodes()
        .find((n) => n.getName() === 'body_shell')
        ?.getMesh();
    shell(doc)?.addPrimitive(roof);
    const far = await readGlb(await makeLevel(await new NodeIO().writeBinary(doc), 'far'));
    const less = shell(far)
      ?.listPrimitives()
      .find((p) => p.getMaterial()?.getName() === 'mat_v3_roof');
    const at = less?.getAttribute('POSITION');
    const order = [...(less?.getIndices()?.getArray() ?? [])];
    expect(order.length).toBeGreaterThan(0);
    expect(order.length).toBeLessThan(index.length);
    const corner = (i: number) => at?.getElement(order[i] ?? 0, []) ?? [];
    const above = order.map((_, i) => {
      const [a, b] = [corner(i), corner(i % 3 === 2 ? i - 2 : i + 1)];
      const middle = (k: number) => ((a[k] ?? 0) + (b[k] ?? 0)) / 2;
      return middle(1) - height(middle(2));
    });
    expect(Math.max(...above)).toBeLessThan(-0.0015);
  });

  it('keeps the dulled highlight that holds a black window band black', async () => {
    const doc = await readGlb(await toyCar());
    const dull = doc.createExtension(KHRMaterialsSpecular).createSpecular().setSpecularFactor(0.16);
    doc
      .getRoot()
      .listMaterials()
      .find((m) => m.getName() === 'mat_v3_brushed')
      ?.setExtension('KHR_materials_specular', dull);
    const source = await new NodeIO().registerExtensions([KHRMaterialsSpecular]).writeBinary(doc);
    for (const level of ['mid', 'far'] as const) {
      const less = (await readGlb(await makeLevel(source, level)))
        .getRoot()
        .listMaterials()
        .find((m) => m.getName() === 'mat_v3_brushed')
        ?.getExtension<Specular>('KHR_materials_specular');
      expect(less?.getSpecularFactor(), level).toBeCloseTo(0.16);
    }
  });

  it('keeps the sheet of a striped door clear of the stripe 0.4 mm above it', async () => {
    const doc = await readGlb(await toyCar());
    const leaf = (d: Document) =>
      d
        .getRoot()
        .listNodes()
        .find((n) => n.getName() === 'door_L1_a')
        ?.getMesh();
    const core = leaf(doc)?.listPrimitives()[0];
    const layer = (material: string, outM: number) => {
      const p = core?.clone().setMaterial(doc.createMaterial(material));
      const position = core?.getAttribute('POSITION')?.clone();
      const array = Float32Array.from(position?.getArray() ?? [], (v, i) =>
        i % 3 === 2 && v < 0 ? v - outM : v,
      );
      position?.setArray(array);
      p?.setAttribute('POSITION', position ?? null);
      return p as NonNullable<typeof p>;
    };
    const sheet = layer('mat_v3_dull', 0.001);
    const outside = async (d: Document) => {
      const less = await readGlb(await makeLevel(await new NodeIO().writeBinary(d), 'mid'));
      return new Map(
        leaf(less)
          ?.listPrimitives()
          .map((p) => [
            p.getMaterial()?.getName(),
            p.getAttribute('POSITION')?.getMin([])[2] as number,
          ]),
      );
    };
    leaf(doc)?.addPrimitive(sheet);
    for (const name of ['mat_v3_stripe', 'mat_v3_stripe_orange', 'mat_v3_yellow']) {
      expect(DOOR_PAINT.test(name), name).toBe(true);
    }
    expect(DOOR_PAINT.test('mat_v3_amber_yellow')).toBe(false);
    expect(sinkM('door_L1_a', 'mat_v3_red', true)).toBeGreaterThan(0);
    expect(sinkM('door_L1_a', 'mat_v3_red', false)).toBe(0);
    // Without stripes the sheet is the outermost layer and stays.
    expect((await outside(doc)).get('mat_v3_dull')).toBeCloseTo(-0.026, 4);
    leaf(doc)?.addPrimitive(layer('mat_v3_stripe_green', 0.0014));
    const z = await outside(doc);
    expect(z.get('mat_v3_stripe_green')).toBeCloseTo(-0.0264, 4);
    expect(z.get('mat_v3_dull')).toBeGreaterThan(-0.0264 + 0.004);
  });

  it('keeps stickers on the outside and seats by the window', async () => {
    const doc = await readGlb(await toyCar());
    const root = doc.getRoot();
    const lamp = root.listNodes().find((n) => n.getName() === 'light_head_L');
    const data = Uint8Array.from({ length: 8 * 8 * 4 }, (_, i) => (i % 4 === 3 ? 255 : i));
    const texture = doc
      .createTexture('labels')
      .setMimeType('image/png')
      .setImage(encodePng({ width: 8, height: 8, data }));
    const material = doc.createMaterial('mat_v3_labels').setBaseColorTexture(texture);
    const sticker = lamp?.getMesh()?.listPrimitives()[0]?.clone().setMaterial(material);
    const count = sticker?.getAttribute('POSITION')?.getCount() ?? 0;
    const uv = doc
      .createAccessor()
      .setType('VEC2')
      .setArray(Float32Array.from({ length: count * 2 }, (_, i) => i % 2))
      .setBuffer(root.listBuffers()[0] ?? null);
    sticker?.setAttribute('TEXCOORD_0', uv);
    const mesh = doc.createMesh().addPrimitive(sticker as NonNullable<typeof sticker>);
    const node = doc.createNode('door_header_stripes').setMesh(mesh);
    root.listScenes()[0]?.addChild(node);
    const pictureOf = async (d: Document) =>
      (await readGlb(await makeLevel(await new NodeIO().writeBinary(d), 'far')))
        .getRoot()
        .listMaterials()
        .find((m) => m.getName() === 'mat_v3_labels')
        ?.getBaseColorTexture();
    expect(await pictureOf(doc)).toBeTruthy();
    // On other nodes the labels are inside the car and give up their picture.
    node.setName('door_headers_and_sills');
    expect(await pictureOf(doc)).toBeNull();
    for (const name of ['body_decals', 'e353_side_trim', 'pocket_glazing', 'door_frieze_caps']) {
      expect(SKIN.test(name), name).toBe(true);
    }
    for (const name of ['saloon_benches', 'saloon_boxes', 'saloon_seats', 'saloon_end_seat']) {
      expect(RULES.mid.drop.test(name), name).toBe(false);
    }
  });

  it('makes the same bytes from the same bytes', async () => {
    const source = await toyCar();
    for (const level of ['mid', 'far'] as const) {
      const [a, b] = [await makeLevel(source, level), await makeLevel(source, level)];
      expect(Buffer.from(a).equals(Buffer.from(b)), level).toBe(true);
    }
  });
});

describe('fleet LOD packs', () => {
  for (const [name, lod] of Object.entries(p4FleetLod)) {
    const series = p4Fleet[name];
    const folder = join(packs, lod.packId, lod.version);

    it(`${name} belongs to the train of the manifest`, () => {
      expect(lod.packId).toBe(`p4-fleet-lod/${name}`);
      expect(lod.version).toMatch(/^\d{4}\.\d{2}\.\d{2}-\d+$/);
      expect(lod.sourceVersion).toBe(series?.version);
      expect(Object.keys(lod.cars)).toEqual(Object.keys(series?.cars ?? {}));
      for (const [key, car] of Object.entries(lod.cars)) {
        const source = series?.cars[key];
        expect(car.sourceSha256, key).toBe(source?.sha256);
        expect(car.near.triangles, key).toBe(source?.triangles);
        expect(car.mid.triangles, key).toBeLessThan(car.near.triangles / 5);
        expect(car.far.triangles, key).toBeLessThan(car.mid.triangles * 0.7);
        expect(car.mid.textureBytes, key).toBeLessThan(car.near.textureBytes / 4);
        expect(car.far.textureBytes, key).toBeLessThan(4e6);
      }
      expect(lod.droppedNodes.mid.filter((n) => CONTRACT_NODES.test(n))).toEqual([]);
      expect(fleetLodHasNode(name, 'near', 'saloon_fittings')).toBe(true);
      expect(fleetLodHasNode(name, 'mid', 'saloon_fittings')).toBe(false);
      expect(fleetLodHasNode(name, 'far', 'bogie_front')).toBe(true);
    });

    for (const [key, car] of Object.entries(lod.cars)) {
      for (const level of ['mid', 'far'] as const) {
        const entry = car[level];
        const file = join(folder, entry.file);
        it.skipIf(!existsSync(file))(`${name} ${key} ${level} keeps its promises`, () => {
          const bytes = readFileSync(file);
          expect(bytes.length).toBe(entry.bytes);
          expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
          const doc = readJson(bytes);
          expect(doc.extensionsRequired).toEqual(['KHR_draco_mesh_compression']);
          const names = doc.nodes.map((n) => n.name);
          expect(new Set(names).size).toBe(names.length);
          const source = series?.cars[key];
          const dropped = lod.droppedNodes[level];
          expect([...names].sort()).toEqual(
            (source?.nodes ?? []).filter((n) => !dropped.includes(n)).sort(),
          );

          // Pivots, door travel and the tree under the bogies are those of the original.
          const original = readJson(
            readFileSync(join(packs, 'p4-fleet', name, lod.sourceVersion, source?.file ?? '')),
          );
          for (const node of doc.nodes) {
            const twin = original.nodes.find((n) => n.name === node.name);
            expect(node.translation ?? [0, 0, 0], node.name).toEqual(
              twin?.translation ?? [0, 0, 0],
            );
            expect(node.extras, node.name).toEqual(twin?.extras);
            const children = (d: Json, n?: Json['nodes'][number]) =>
              (n?.children ?? []).map((i) => d.nodes[i]?.name).sort();
            expect(children(doc, node), node.name).toEqual(children(original, twin));
          }
          if (level === 'mid') {
            expect(names).toEqual(expect.arrayContaining((source?.doors ?? []).map((d) => d.node)));
          }

          const materials = (d: Json) => d.materials.map((m) => m.name);
          expect(materials(original)).toEqual(expect.arrayContaining(materials(doc)));
          const signals = materials(original).filter((m) =>
            /^mat_v3_(?:head|tail|decals|destination|side_led|(?:front|side)_(?:dest|type))$/.test(
              m,
            ),
          );
          expect(signals.length).toBeGreaterThan(1);
          expect(materials(doc)).toEqual(expect.arrayContaining(signals));
        });
      }
    }
  }
});
