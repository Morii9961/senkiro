import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { v2HeroShibuya as asset } from '../src/manifests/v2-hero-shibuya.ts';

interface Document {
  extensionsRequired: string[];
  nodes: {
    name: string;
    translation?: number[];
    mesh?: number;
    extras?: { connected?: boolean };
  }[];
  materials: {
    name: string;
    emissiveTexture?: { index: number };
    extensions?: { KHR_materials_emissive_strength?: { emissiveStrength: number } };
  }[];
  meshes: {
    primitives: {
      indices: number;
      material: number;
      extensions: Record<string, { bufferView: number }>;
    }[];
  }[];
  accessors: { count: number }[];
  bufferViews: { byteLength: number }[];
  buffers: { uri?: string }[];
  images: { uri?: string; bufferView: number }[];
}

const file = new URL(`../${asset.glbPath}`, import.meta.url);
const bytes = readFileSync(file);
const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) as Document;
const nodes = new Map(doc.nodes.map((n) => [n.name, n]));
const draco = 'KHR_draco_mesh_compression';

describe('Shibuya R2 hero', () => {
  it('ships one self-contained Draco GLB within the individual budget', () => {
    expect(readdirSync(new URL('.', file))).toEqual(['shibuya-hero.glb']);
    expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
    expect(bytes.readUInt32LE(4)).toBe(2);
    expect(bytes.readUInt32LE(8)).toBe(bytes.length);
    expect(bytes.length).toBe(asset.bytes);
    expect(asset.maxBytes).toBe(16_777_216);
    expect(bytes.length).toBeLessThanOrEqual(asset.maxBytes);
    expect(doc.extensionsRequired).toContain(draco);
    for (const resource of [...doc.buffers, ...doc.images]) {
      expect(resource).not.toHaveProperty('uri');
    }
    for (const image of doc.images) {
      expect(doc.bufferViews[image.bufferView]?.byteLength).toBeGreaterThan(0);
    }
    let triangles = 0;
    for (const node of doc.nodes) {
      expect(node).not.toHaveProperty('scale');
      expect(node).not.toHaveProperty('matrix');
      if (node.mesh === undefined) {
        continue;
      }
      for (const primitive of doc.meshes[node.mesh]?.primitives ?? []) {
        const view = primitive.extensions[draco]?.bufferView;
        expect(view !== undefined && doc.bufferViews[view]?.byteLength).toBeGreaterThan(0);
        expect(doc.materials[primitive.material]).toBeDefined();
        triangles += (doc.accessors[primitive.indices]?.count ?? 0) / 3;
      }
    }
    expect(triangles).toBe(asset.triangles);
  });

  it('preserves the five crossings, landmarks, emissive screen and service sockets', () => {
    for (const name of asset.pivotOrAnchorNodes) {
      expect(nodes.has(name), name).toBe(true);
    }
    for (const name of [
      'diagonal',
      'north',
      'east',
      'south',
      'west',
      'Hachiko_statue',
      'Hachiko_gate_fitout',
      'QFRONT_veil',
      '109_peripheral',
      'Dogenzaka_crown',
      'Magnet_and_arcade',
      'PLATEAU_feather',
      'Yamanote',
      'Ginza',
    ]) {
      expect(nodes.get(name)?.mesh, name).toBeTypeOf('number');
    }
    expect(nodes.get('Hachiko_statue')?.translation).toEqual(nodes.get('SB-02')?.translation);
    expect(doc.materials.map((m) => m.name).sort()).toEqual([...asset.materialSlots].sort());
    for (const name of asset.dynamicMaterialSlots) {
      expect(asset.materialSlots).toContain(name);
    }
    const media = doc.materials.find((m) => m.name === 'QFRONT_media_6500K');
    expect(media?.emissiveTexture?.index).toBeTypeOf('number');
    expect(media?.extensions?.KHR_materials_emissive_strength?.emissiveStrength).toBeGreaterThan(1);
    for (const name of [
      'ATOS_window_off',
      'timing_window_off',
      'lamp_socket',
      'gate_lamp',
      'rack_end',
    ]) {
      expect(nodes.get(name)?.extras?.connected, name).toBe(false);
    }
  });

  it('keeps SB-01 distinct from the cutout centre and prevents operational use', () => {
    expect(asset.origin).toMatchObject({
      id: 'SB-01',
      crs: 'EPSG:6677',
      eastM: -12027.085,
      northM: -37766.12,
      groundElevationTpM: 15.2,
    });
    expect(nodes.get('SB-01')?.translation ?? [0, 0, 0]).toEqual(asset.origin.localM);
    const { cutout, origin } = asset;
    expect(cutout).toMatchObject({ id: 'shibuya', widthM: 300, depthM: 300 });
    expect(cutout.center6677.eastM - origin.eastM).toBeCloseTo(cutout.centerLocalM[0], 3);
    expect(origin.northM - cutout.center6677.northM).toBeCloseTo(cutout.centerLocalM[2], 3);
    expect(asset.illustrativeDeckHeightM).toEqual({ Yamanote: 8, Ginza: 15 });
    for (const [line, height] of Object.entries(asset.illustrativeDeckHeightM)) {
      expect(nodes.get(`${line}_deck`)?.translation?.[1]).toBe(height);
    }
    expect(asset).toMatchObject({
      railTopElevationM: null,
      stop: null,
      doorAlignment: null,
      doorSyncAllowed: false,
    });
  });
});
