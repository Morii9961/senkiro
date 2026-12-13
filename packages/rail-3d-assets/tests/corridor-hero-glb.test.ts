import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import evidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import { corridorHeroAssets as assets } from '../src/index.ts';

const codec = 'KHR_draco_mesh_compression';
interface Glb {
  extensionsRequired: string[];
  scenes: { nodes: number[] }[];
  nodes: {
    name: string;
    mesh: number;
    translation?: number[];
    rotation?: number[];
    scale?: number[];
    matrix?: number[];
    children?: number[];
    extras?: { slideX: number };
  }[];
  meshes: {
    primitives: {
      indices: number;
      material: number;
      attributes: Record<string, number>;
      extensions: Record<string, { bufferView: number; attributes: Record<string, number> }>;
    }[];
  }[];
  accessors: { count: number; min: number[]; max: number[] }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
  materials: { name: string }[];
  images?: unknown[];
}

// Local triangle ceilings for repeated instances. W0-S3 separately caps file sizes.
const caps = {
  canopy: 2000,
  stationSign: 300,
  trackSign: 300,
  wayfinding: 300,
  information: 200,
  bench: 1400,
  stairGuard: 1800,
  platformDoor: 700,
  oguard: 5600,
  okubo: 4600,
  pier: 500,
  portal: 1800,
  signal: 1500,
  stopMarker: 120,
} as const;

describe('Corridor hero GLBs / W0-S2 and W0-S3', () => {
  it('covers the entire directory and stays within 1.5 MiB', () => {
    const files = readdirSync(new URL('../assets/glb/corridor-hero/', import.meta.url));
    expect(files.sort()).toEqual(
      Object.values(assets)
        .map((a) => `${a.id}.glb`)
        .sort(),
    );
    expect(Object.values(assets).reduce((n, a) => n + a.bytes, 0)).toBeLessThanOrEqual(
      1.5 * 1024 * 1024,
    );
  });

  for (const key of Object.keys(assets) as (keyof typeof assets)[]) {
    const asset = assets[key];
    it(`${key} has a complete Draco payload, rigid nodes and measured bounds`, () => {
      expect(asset.glbPath).toBe(`assets/glb/corridor-hero/${asset.id}.glb`);
      const bytes = readFileSync(new URL(`../${asset.glbPath}`, import.meta.url));
      expect(bytes.length).toBe(asset.bytes);
      expect(bytes.length).toBeLessThanOrEqual(250000);
      expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
      expect(bytes.readUInt32LE(4)).toBe(2);
      expect(bytes.readUInt32LE(8)).toBe(bytes.length);
      const end = 20 + bytes.readUInt32LE(12);
      expect(bytes.toString('ascii', 16, 20)).toBe('JSON');
      expect(bytes.toString('ascii', end + 4, end + 8)).toBe('BIN\0');
      expect(end + 8 + bytes.readUInt32LE(end)).toBe(bytes.length);
      const doc = JSON.parse(bytes.toString('utf8', 20, end)) as Glb;
      expect(doc.extensionsRequired).toContain(codec);
      expect(doc.images).toBeUndefined();
      expect(doc.materials.map((m) => m.name)).toEqual(asset.materialSlots);
      const prefix = asset.anchorPlane === 'railTop' ? 'mat_bridge_' : 'mat_stn_';
      expect(asset.materialSlots.every((s) => s.startsWith(prefix))).toBe(true);
      expect(doc.nodes.map((n) => n.name)).toEqual(asset.requiredNodes);
      expect(doc.scenes[0]?.nodes.sort((a, b) => a - b)).toEqual(doc.nodes.map((_, i) => i));
      expect(asset.anchorOrigin).toEqual([0, 0, 0]);
      const low = [Infinity, Infinity, Infinity],
        high = [-Infinity, -Infinity, -Infinity];
      let triangles = 0;
      for (const node of doc.nodes) {
        expect(node.matrix ?? node.rotation ?? node.children).toBeUndefined();
        expect(node.scale ?? [1, 1, 1]).toEqual([1, 1, 1]);
        const sign = node.name === 'door_left' ? -1 : node.name === 'door_right' ? 1 : 0;
        expect(node.translation ?? [0, 0, 0]).toEqual([sign * 0.5, 0, 0]);
        if (sign) {
          expect(node.extras?.slideX).toBe(sign);
        }
        const mesh = doc.meshes[node.mesh];
        if (!mesh) {
          throw new Error(node.name);
        }
        for (const p of mesh.primitives) {
          const stream = p.extensions[codec];
          const view = doc.bufferViews[stream?.bufferView ?? -1];
          const pos = doc.accessors[p.attributes.POSITION ?? -1];
          const indices = doc.accessors[p.indices];
          if (!stream || !view || !pos || !indices) {
            throw new Error(node.name);
          }
          const offset = end + 8 + (view.byteOffset ?? 0);
          expect(view.byteLength).toBeGreaterThan(5);
          expect(offset + view.byteLength).toBeLessThanOrEqual(bytes.length);
          expect(bytes.toString('ascii', offset, offset + 5)).toBe('DRACO');
          expect(stream.attributes.POSITION).toBeDefined();
          expect(indices.count % 3).toBe(0);
          triangles += indices.count / 3;
          for (let i = 0; i < 3; i++) {
            const shift = node.translation?.[i] ?? 0;
            low[i] = Math.min(low[i] ?? Infinity, (pos.min[i] ?? NaN) + shift);
            high[i] = Math.max(high[i] ?? -Infinity, (pos.max[i] ?? NaN) + shift);
          }
          if (/_(back|front)$/.test(node.name)) {
            expect(doc.materials[p.material]?.name).toMatch(/_canvas$/);
            expect(stream.attributes.TEXCOORD_0).toBeDefined();
            expect(doc.accessors[p.attributes.TEXCOORD_0 ?? -1]?.count).toBe(4);
            expect(indices.count).toBe(6);
          }
        }
      }
      expect(triangles).toBe(asset.triangles);
      expect(triangles).toBeLessThanOrEqual(caps[key]);
      expect(low.map((n) => Number(n.toFixed(6)))).toEqual(asset.boundingBoxM.min);
      expect(high.map((n) => Number(n.toFixed(6)))).toEqual(asset.boundingBoxM.max);
      if (asset.anchorPlane === 'hanger') {
        expect(high[1]).toBeCloseTo(0, 5);
        expect(asset.heightAbovePlatformM + asset.boundingBoxM.min[1]).toBeGreaterThan(2.3);
      } else if (asset.anchorPlane === 'platform') {
        expect(low[1]).toBeCloseTo(0, 5);
      }
    });
  }

  it('reserves the sliding unit and forbids placement on track 14', () => {
    const checks = evidence.stationPlatformChecks;
    expect(assets.platformDoor).toMatchObject({
      enabledByDefault: false,
      genericReserveOnly: true,
      requiresVerifiedInstallationAndDoorAlignment: true,
      shinjukuTrack14: { platformDoors: 'none', enabled: false, doorSyncAllowed: false },
      shinOkuboTrack2: { platformDoors: 'installed', enabled: false, doorSyncAllowed: false },
      leafTravelXM: { door_left: -1, door_right: 1 },
    });
    for (const station of ['shinjukuTrack14', 'shinOkuboTrack2'] as const) {
      expect(assets.platformDoor[station].platformDoors).toBe(checks[station].platformDoors.status);
    }
  });

  it('preserves posted clearance even at the low schematic rail heights', () => {
    for (const [id, span] of [
      ['CP-06', assets.oguard],
      ['CP-01', assets.okubo],
    ] as const) {
      const cp = evidence.corridorControlPoints.find((point) => point.id === id);
      const road = cp?.surfaceObservation;
      const elevation = road?.adjacentRoadSurfaceM ?? road?.elevationM;
      const lower = cp?.schematicRailTopRangeM[0];
      if (!lower || !elevation || !road?.roadPostedClearanceM) {
        throw new Error(id);
      }
      expect(lower + span.boundingBoxM.min[1] - elevation).toBeGreaterThanOrEqual(
        road.roadPostedClearanceM,
      );
    }
    expect(assets.pier.boundingBoxM.min[1]).toBe(-8);
    expect(assets.pier.boundingBoxM.max[1]).toBe(assets.oguard.boundingBoxM.min[1]);
  });
});
