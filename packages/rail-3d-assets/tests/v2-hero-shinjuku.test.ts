import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { v2HeroShinjuku as hero } from '../src/manifests/v2-hero-shinjuku.ts';

const codec = 'KHR_draco_mesh_compression';
interface Glb {
  asset: { version: string };
  extensionsRequired: string[];
  nodes: {
    name: string;
    mesh?: number;
    scale?: number[];
    matrix?: number[];
    rotation?: number[];
    translation?: number[];
    extras?: Record<string, unknown>;
  }[];
  meshes: {
    primitives: {
      indices: number;
      material: number;
      attributes: Record<string, number>;
      extensions: { [codec]: { bufferView: number } };
    }[];
  }[];
  materials: { name: string; emissiveFactor?: number[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
  images: { bufferView: number }[];
}

const path = new URL(`../${hero.glbPath}`, import.meta.url);
const bytes = readFileSync(path);
const end = 20 + bytes.readUInt32LE(12);
const doc = JSON.parse(bytes.toString('utf8', 20, end)) as Glb;

function at<T>(values: T[], index: number | undefined): T {
  const value = index === undefined ? undefined : values[index];
  if (value === undefined) {
    throw new Error(`Missing GLB entry at index ${index}`);
  }
  return value;
}

function node(name: string) {
  const matches = doc.nodes.filter((n) => n.name === name);
  expect(matches, name).toHaveLength(1);
  return at(matches, 0);
}

describe('Shinjuku R2 production asset', () => {
  it('ships one self-contained GLB 2.0 within 16 MiB lazy budget', () => {
    expect(readdirSync(new URL('.', path))).toEqual(['shinjuku-hero.glb']);
    expect(bytes.length).toBe(hero.bytes);
    expect(hero.maxBytes).toBe(16_777_216);
    expect(bytes.length).toBeLessThanOrEqual(hero.maxBytes);
    expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
    expect(bytes.readUInt32LE(4)).toBe(2);
    expect(bytes.readUInt32LE(8)).toBe(bytes.length);
    expect(bytes.toString('ascii', 16, 20)).toBe('JSON');
    expect(bytes.toString('ascii', end + 4, end + 8)).toBe('BIN\0');
    expect(end + 8 + bytes.readUInt32LE(end)).toBe(bytes.length);
    expect(doc.asset.version).toBe('2.0');
    expect(JSON.stringify(doc)).not.toMatch(/"uri":|anchors\.odbl|way\/|node\//);
    expect(doc).not.toHaveProperty('animations');
    for (const image of doc.images) {
      expect(doc.bufferViews[image.bufferView]).toBeDefined();
    }
    for (const n of doc.nodes) {
      expect(n.scale).toBeUndefined();
      expect(n.matrix).toBeUndefined();
    }
  });

  it('uses Draco payloads for every primitive and accounts for canopy instances', () => {
    expect(doc.extensionsRequired).toContain(codec);
    const counts = doc.meshes.map((m) =>
      m.primitives.reduce((sum, p) => {
        const view = at(doc.bufferViews, p.extensions[codec].bufferView);
        const start = end + 8 + (view.byteOffset ?? 0);
        expect(start + view.byteLength).toBeLessThanOrEqual(bytes.length);
        expect(bytes.toString('ascii', start, start + 5)).toBe('DRACO');
        const indices = at(doc.accessors, p.indices).count;
        expect(indices % 3).toBe(0);
        return sum + indices / 3;
      }, 0),
    );
    expect(counts.reduce((a, b) => a + b, 0)).toBe(hero.triangles);
    expect(
      doc.nodes.reduce((sum, n) => sum + (n.mesh === undefined ? 0 : at(counts, n.mesh)), 0),
    ).toBe(hero.placedTriangles);
  });

  it('keeps the ground datum distinct from the clip center and unknown train geometry', () => {
    expect(hero.origin).toEqual({
      id: 'SJ-08',
      crs: 'EPSG:6677',
      eastM: -12078.538,
      northM: -33985.805,
      groundElevationTpM: 31.4,
      localM: [0, 0, 0],
    });
    expect(node(hero.origin.id).translation ?? [0, 0, 0]).toEqual(hero.origin.localM);
    expect(hero.clipBox).toEqual({
      id: 'shinjuku',
      widthM: 300,
      depthM: 300,
      center6677: { eastM: -12075.234, northM: -34085.769 },
    });
    expect(hero).toMatchObject({
      railTopElevationM: null,
      stop: null,
      doorAlignment: null,
      doorSyncAllowed: false,
    });
  });

  it('exposes the 24-dot and timing apertures as isolated dark UV quads', () => {
    expect(hero.dynamicMaterialSlots).toEqual(['ATOS_window_off', 'timing_window_off']);
    expect(hero.atosSpecId).toBe('24dot-fullcolor');
    for (const name of ['atos_window_front', 'atos_window_back', 'timing_window_front']) {
      const n = node(name);
      const timing = name.startsWith('timing');
      if (!timing) {
        expect(n.extras?.specId).toBe(hero.atosSpecId);
      }
      const primitives = at(doc.meshes, n.mesh).primitives;
      expect(primitives).toHaveLength(1);
      const p = at(primitives, 0);
      const mat = at(doc.materials, p.material);
      expect(mat.name).toBe(hero.dynamicMaterialSlots[timing ? 1 : 0]);
      expect(mat.emissiveFactor ?? [0, 0, 0]).toEqual([0, 0, 0]);
      expect(at(doc.accessors, p.indices).count).toBe(6);
      expect(at(doc.accessors, p.attributes.TEXCOORD_0).count).toBe(4);
    }
  });

  it('preserves empty sockets and independently movable hands at twelve', () => {
    expect(hero.attachmentNodes).toEqual([
      'Service_yoke',
      'Timing_bracket',
      'rack_end',
      'luminaire',
      'lamp_socket',
    ]);
    for (const name of hero.attachmentNodes) {
      const n = node(name);
      expect(n.mesh).toBeUndefined();
      expect(n.extras).toMatchObject({ kind: 'service', connected: false });
      expect(n.translation).toHaveLength(3);
    }
    expect(hero.clockPivots).toEqual(['clock_hour', 'clock_minute', 'clock_second']);
    const hands = hero.clockPivots.map(node);
    expect(new Set(hands.map((n) => n.mesh)).size).toBe(3);
    for (const n of hands) {
      expect(n.translation?.slice(0, 2)).toEqual(at(hands, 0).translation?.slice(0, 2));
      expect(n.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1]);
      expect(n.extras).toMatchObject({ rotationAxis: 'Z', clockwiseSign: -1 });
      const p = at(at(doc.meshes, n.mesh).primitives, 0);
      const bounds = at(doc.accessors, p.attributes.POSITION);
      expect(bounds.max?.[1]).toBeGreaterThan(0.09);
      expect(bounds.min?.[1]).toBeGreaterThan(-0.04);
    }
  });
});
