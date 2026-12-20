import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  V2_SHARED_SUITE_BUDGET_BYTES,
  V2_SHARED_TOTAL_BYTES,
  v2AllSharedFleetAssets,
  v2FleetConsistAssets,
  v2ReplacementAnchorIndex,
  v2SharedFixtureAssets,
} from '../src/manifests/v2-shared-fleet.ts';
import { ATOS_HARDWARE_SPECS } from '../src/materials-v2/atos-led-shader.ts';

const DRACO_CODEC = 'KHR_draco_mesh_compression';

interface GlbNode {
  name: string;
  mesh?: number;
  children?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
  matrix?: number[];
  extras?: Record<string, unknown>;
}

interface GlbDocument {
  extensionsRequired?: string[];
  scenes: { nodes: number[] }[];
  nodes: GlbNode[];
  meshes: {
    primitives: {
      indices: number;
      material: number;
      attributes: Record<string, number>;
      extensions?: Record<string, { bufferView: number; attributes: Record<string, number> }>;
    }[];
  }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
  buffers?: { byteLength: number; uri?: string }[];
  materials: {
    name: string;
    emissiveFactor?: number[];
    pbrMetallicRoughness?: { baseColorTexture?: { index: number } };
  }[];
  images?: { bufferView?: number; mimeType?: string; uri?: string }[];
}

function parseGlb(glbPath: string): { bytes: Buffer; doc: GlbDocument; binStart: number } {
  const bytes = readFileSync(new URL(`../${glbPath}`, import.meta.url));
  expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
  expect(bytes.readUInt32LE(4)).toBe(2);
  expect(bytes.readUInt32LE(8)).toBe(bytes.length);
  const jsonLen = bytes.readUInt32LE(12);
  const jsonEnd = 20 + jsonLen;
  expect(bytes.toString('ascii', 16, 20)).toBe('JSON');
  expect(bytes.toString('ascii', jsonEnd + 4, jsonEnd + 8)).toBe('BIN\0');
  const binLen = bytes.readUInt32LE(jsonEnd);
  expect(jsonEnd + 8 + binLen).toBe(bytes.length);
  const doc = JSON.parse(bytes.toString('utf8', 20, jsonEnd)) as GlbDocument;
  return { bytes, doc, binStart: jsonEnd + 8 };
}

function computeWorldBounds(doc: GlbDocument): { min: number[]; max: number[] } {
  const parentMap = new Map<number, number>();
  doc.nodes.forEach((n, idx) => {
    for (const ch of n.children ?? []) {
      parentMap.set(ch, idx);
    }
  });
  const worldTranslation = (idx: number): [number, number, number] => {
    const t: [number, number, number] = [
      doc.nodes[idx]?.translation?.[0] ?? 0,
      doc.nodes[idx]?.translation?.[1] ?? 0,
      doc.nodes[idx]?.translation?.[2] ?? 0,
    ];
    let cur = idx;
    while (parentMap.has(cur)) {
      const pIdx = parentMap.get(cur) ?? -1;
      cur = pIdx;
      const pt = doc.nodes[cur]?.translation;
      if (pt) {
        t[0] += pt[0] ?? 0;
        t[1] += pt[1] ?? 0;
        t[2] += pt[2] ?? 0;
      }
    }
    return t;
  };

  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  doc.nodes.forEach((node, idx) => {
    if (node.mesh === undefined) {
      return;
    }
    const t = worldTranslation(idx);
    const mesh = doc.meshes[node.mesh];
    for (const prim of mesh?.primitives ?? []) {
      const pos = doc.accessors[prim.attributes.POSITION ?? -1];
      if (!pos?.min || !pos.max) {
        continue;
      }
      for (let i = 0; i < 3; i += 1) {
        lo[i] = Math.min(lo[i] ?? Infinity, Number(((pos.min[i] ?? NaN) + (t[i] ?? 0)).toFixed(6)));
        hi[i] = Math.max(
          hi[i] ?? -Infinity,
          Number(((pos.max[i] ?? NaN) + (t[i] ?? 0)).toFixed(6)),
        );
      }
    }
  });
  return { min: lo, max: hi };
}

describe('SENKIRO 3D v2-shared fixtures & rolling-stock fleet (P3.5-3D-V2-W2-S3)', () => {
  it('covers every GLB in assets/glb/v2-shared and stays strictly within 2.5 MiB', () => {
    const files = readdirSync(new URL('../assets/glb/v2-shared/', import.meta.url))
      .filter((f) => f.endsWith('.glb'))
      .sort();
    const expectedFiles = Object.values(v2AllSharedFleetAssets)
      .map((a) => `${a.id}.glb`)
      .sort();
    expect(files).toEqual(expectedFiles);
    expect(files.length).toBe(21);

    const measuredTotal = Object.values(v2AllSharedFleetAssets).reduce((sum, a) => {
      const data = readFileSync(new URL(`../${a.glbPath}`, import.meta.url));
      return sum + data.length;
    }, 0);
    expect(measuredTotal).toBe(V2_SHARED_TOTAL_BYTES);
    expect(measuredTotal).toBeLessThanOrEqual(V2_SHARED_SUITE_BUDGET_BYTES);
  });

  for (const [key, asset] of Object.entries(v2AllSharedFleetAssets)) {
    it(`${key} (${asset.id}.glb) passes GLB 2.0, Draco L8/Q16, zero-external-URI, scale & budget invariants`, () => {
      expect(asset.glbPath).toBe(`assets/glb/v2-shared/${asset.id}.glb`);
      expect(asset.draco).toEqual({ compressionLevel: 8, positionQuantizationBits: 16 });
      expect(asset.anchorOrigin).toEqual([0, 0, 0]);

      const { bytes, doc, binStart } = parseGlb(asset.glbPath);
      expect(bytes.length).toBe(asset.bytes);
      expect(bytes.length).toBeLessThanOrEqual(asset.maxBytes);
      expect(doc.extensionsRequired).toContain(DRACO_CODEC);

      // Zero external URIs in buffers or images
      for (const buf of doc.buffers ?? []) {
        expect(buf.uri).toBeUndefined();
      }
      for (const img of doc.images ?? []) {
        expect(img.uri).toBeUndefined();
        expect(img.mimeType).toBe('image/png');
        const view = doc.bufferViews[img.bufferView ?? -1];
        expect(view).toBeDefined();
        if (view) {
          const offset = binStart + (view.byteOffset ?? 0);
          expect(bytes.toString('hex', offset, offset + 8)).toBe('89504e470d0a1a0a');
        }
      }

      // Material slots & required nodes match manifest exactly
      expect(doc.materials.map((m) => m.name)).toEqual(asset.materialSlots);
      expect(doc.nodes.map((n) => n.name)).toEqual(asset.requiredNodes);

      // Zero non-uniform scale, no matrix, every primitive compressed with valid DRACO payload
      let triangles = 0;
      for (const node of doc.nodes) {
        expect(node.matrix).toBeUndefined();
        const scale = node.scale ?? [1, 1, 1];
        expect(scale[0]).toBeCloseTo(1, 5);
        expect(scale[1]).toBeCloseTo(1, 5);
        expect(scale[2]).toBeCloseTo(1, 5);
        if (node.mesh !== undefined) {
          const mesh = doc.meshes[node.mesh];
          expect(mesh).toBeDefined();
          for (const prim of mesh?.primitives ?? []) {
            const dracoExt = prim.extensions?.[DRACO_CODEC];
            expect(dracoExt).toBeDefined();
            const view = doc.bufferViews[dracoExt?.bufferView ?? -1];
            expect(view).toBeDefined();
            if (view) {
              const offset = binStart + (view.byteOffset ?? 0);
              expect(bytes.toString('ascii', offset, offset + 5)).toBe('DRACO');
            }
            const indices = doc.accessors[prim.indices];
            expect(indices).toBeDefined();
            if (indices) {
              expect(indices.count % 3).toBe(0);
              triangles += indices.count / 3;
            }
          }
        }
      }
      expect(triangles).toBe(asset.triangles);

      const bounds = computeWorldBounds(doc);
      expect(bounds.min).toEqual(asset.boundingBoxM.min);
      expect(bounds.max).toEqual(asset.boundingBoxM.max);
    });
  }

  it('aligns all 4 ATOS carriers with W1-S2 ATOS_HARDWARE_SPECS and exposes ATOS_window_off + Service_yoke', () => {
    const atosEntries = [
      v2SharedFixtureAssets.atos16ThreeColor,
      v2SharedFixtureAssets.atos16Full,
      v2SharedFixtureAssets.atos24Full,
      v2SharedFixtureAssets.atosFpdLcd,
    ] as const;

    for (const asset of atosEntries) {
      const spec = ATOS_HARDWARE_SPECS[asset.atosSpecId];
      const { doc } = parseGlb(asset.glbPath);
      expect(doc.materials.map((m) => m.name)).toContain('ATOS_window_off');
      expect(doc.nodes.map((n) => n.name)).toContain('Service_yoke');
      expect(asset.boundingBoxM.max[1]).toBe(0);
      // Width closely matches W1-S2 hardware cabinet width
      const measuredW = asset.boundingBoxM.max[0] - asset.boundingBoxM.min[0];
      expect(measuredW).toBeCloseTo(spec.housingSizeM[0], 1);

      for (const paneName of ['atos_window_front', 'atos_window_back']) {
        const paneNode = doc.nodes.find((n) => n.name === paneName);
        expect(paneNode?.mesh).toBeDefined();
        const prim = doc.meshes[paneNode?.mesh ?? -1]?.primitives[0];
        expect(doc.materials[prim?.material ?? -1]?.name).toBe('ATOS_window_off');
        expect(prim?.attributes.TEXCOORD_0).toBeDefined();
      }
    }
  });

  it('exposes dynamic slots and zeroed rotation pivots on timing-display, station-clock, signal-mast & repeater', () => {
    // Timing display
    const timing = parseGlb(v2SharedFixtureAssets.timingDisplay.glbPath).doc;
    expect(timing.nodes.map((n) => n.name)).toContain('Timing_bracket');
    expect(timing.materials.map((m) => m.name)).toContain('timing_window_off');

    // Station clock: 3 independent zeroed-rotation hand pivots at dial centre
    const clock = parseGlb(v2SharedFixtureAssets.stationClock.glbPath).doc;
    for (const handName of ['clock_hour', 'clock_minute', 'clock_second']) {
      const hand = clock.nodes.find((n) => n.name === handName);
      expect(hand).toBeDefined();
      expect(hand?.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1]);
      expect(hand?.translation?.[0] ?? 0).toBeCloseTo(0, 5);
      expect(hand?.translation?.[1] ?? 0).toBeCloseTo(-0.58, 4);
      expect(hand?.extras?.rotationAxis).toBe('Z');
    }

    // Signal mast: independent red/green emissive lamp slots
    const signal = parseGlb(v2SharedFixtureAssets.signalMast.glbPath).doc;
    const signalMats = signal.materials.map((m) => m.name);
    expect(signalMats).toContain('signal_lamp_red');
    expect(signalMats).toContain('signal_lamp_green');

    // Conductor repeater
    const repeater = parseGlb(v2SharedFixtureAssets.conductorRepeater.glbPath).doc;
    expect(repeater.materials.map((m) => m.name)).toContain('repeater_lamp_active');
  });

  it('exposes W2-S1/S2 modular chaining & lighting anchors on cable-rack, street-mast, luminaire & viaducts', () => {
    const rack = parseGlb(v2SharedFixtureAssets.cableRack.glbPath).doc;
    const rackEnd = rack.nodes.find((n) => n.name === 'rack_end');
    expect(rackEnd?.mesh).toBeUndefined();
    expect(rackEnd?.translation).toEqual([2, 0, 0]);

    const mast = parseGlb(v2SharedFixtureAssets.streetMast.glbPath).doc;
    const lampSocket = mast.nodes.find((n) => n.name === 'lamp_socket');
    const gateLamp = mast.nodes.find((n) => n.name === 'gate_lamp');
    expect(lampSocket?.mesh).toBeUndefined();
    expect(gateLamp?.mesh).toBeUndefined();
    expect(lampSocket?.translation?.[1]).toBeGreaterThan(6);
    expect(gateLamp?.translation?.[1]).toBeGreaterThan(3.5);

    const lum = parseGlb(v2SharedFixtureAssets.luminaire.glbPath).doc;
    expect(lum.materials.map((m) => m.name)).toContain('luminaire_emitter');

    // Replacement index resolves all key Shinjuku / Shibuya hooks
    expect(v2ReplacementAnchorIndex.Yamanote).toBe('assets/glb/v2-shared/viaduct-yamanote.glb');
    expect(v2ReplacementAnchorIndex.Ginza).toBe('assets/glb/v2-shared/viaduct-ginza.glb');
    expect(v2ReplacementAnchorIndex.lamp_socket).toBe('assets/glb/v2-shared/luminaire.glb');
    expect(v2ReplacementAnchorIndex.gate_lamp).toBe('assets/glb/v2-shared/street-mast.glb');
  });

  it('enforces M3 rolling-stock byte caps, dynamic cabin door LCD slots, wheelset pivots & consist cars', () => {
    // E235 cabin bay V2 <= 250 KB with lcd_door_left / lcd_door_right + instanced straps + door slideX
    expect(v2FleetConsistAssets.e235CabinBayV2.bytes).toBeLessThanOrEqual(250_000);
    const cabin = parseGlb(v2FleetConsistAssets.e235CabinBayV2.glbPath).doc;
    for (const slot of ['lcd_door_left', 'lcd_door_right']) {
      expect(cabin.materials.map((m) => m.name)).toContain(slot);
      const screenNode = cabin.nodes.find((n) => n.name === slot);
      const prim = cabin.meshes[screenNode?.mesh ?? -1]?.primitives[0];
      expect(prim?.attributes.TEXCOORD_0).toBeDefined();
    }
    const strapMeshes = new Set(
      cabin.nodes.filter((n) => n.name.startsWith('strap_')).map((n) => n.mesh),
    );
    expect(strapMeshes.size).toBe(1);

    // E235 bogie detail: zeroed wheelset_1 & wheelset_2 at +-1.05 m, Y = 0.43 m
    const bogie = parseGlb(v2FleetConsistAssets.e235BogieDetail.glbPath).doc;
    for (const [name, expectedX] of [
      ['wheelset_1', 1.05],
      ['wheelset_2', -1.05],
    ] as const) {
      const ws = bogie.nodes.find((n) => n.name === name);
      expect(ws?.translation?.[0]).toBeCloseTo(expectedX, 5);
      expect(ws?.translation?.[1]).toBeCloseTo(0.43, 5);
      expect(ws?.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1]);
    }

    // E233-0 consist <= 180 KB, 10 cars
    expect(v2FleetConsistAssets.e2330Consist.bytes).toBeLessThanOrEqual(180_000);
    const e233 = parseGlb(v2FleetConsistAssets.e2330Consist.glbPath).doc;
    expect(e233.nodes.filter((n) => /^car_\d+$/.test(n.name))).toHaveLength(10);

    // N700S consist <= 150 KB, 16 cars
    expect(v2FleetConsistAssets.n700sSandboxConsist.bytes).toBeLessThanOrEqual(150_000);
    const n700s = parseGlb(v2FleetConsistAssets.n700sSandboxConsist.glbPath).doc;
    expect(n700s.nodes.filter((n) => /^car_\d+$/.test(n.name))).toHaveLength(16);
  });
});
