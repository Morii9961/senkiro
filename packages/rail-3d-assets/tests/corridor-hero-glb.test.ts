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
  materials: {
    name: string;
    pbrMetallicRoughness?: { baseColorTexture?: { index: number } };
    emissiveTexture?: { index: number };
  }[];
  images?: { bufferView: number; mimeType: string; uri?: string }[];
  textures?: { source: number }[];
}

// R1 geometry ceilings are separate from the compressed download budgets.
const caps = {
  bench: 10500,
  canopy: 18000,
  column: 1600,
  columnJy16: 1600,
  information: 1200,
  oguard: 35000,
  okubo: 30000,
  pier: 3000,
  platformDoor: 700,
  portal: 7000,
  signal: 4700,
  stairGuard: 6800,
  stopMarker: 400,
  stationSign: 2100,
  stationSignJy16: 2100,
  trackSign: 2600,
  trackSignJy16: 2600,
  wayfinding: 2100,
} as const;
const large = new Set([
  'stationSign',
  'stationSignJy16',
  'trackSign',
  'trackSignJy16',
  'canopy',
  'oguard',
  'okubo',
]);

describe('Corridor hero GLBs / S4 R1', () => {
  it('covers the entire directory and stays within 2.5 MiB', () => {
    const files = readdirSync(new URL('../assets/glb/corridor-hero/', import.meta.url));
    expect(files.sort()).toEqual(
      Object.values(assets)
        .map((a) => `${a.id}.glb`)
        .sort(),
    );
    expect(Object.values(assets).reduce((n, a) => n + a.bytes, 0)).toBeLessThanOrEqual(
      2.5 * 1024 * 1024,
    );
  });

  for (const key of Object.keys(assets) as (keyof typeof assets)[]) {
    const asset = assets[key];
    it(`${key} has a complete Draco payload, rigid nodes and measured bounds`, () => {
      expect(asset.glbPath).toBe(`assets/glb/corridor-hero/${asset.id}.glb`);
      const bytes = readFileSync(new URL(`../${asset.glbPath}`, import.meta.url));
      expect(bytes.length).toBe(asset.bytes);
      expect(bytes.length).toBeLessThanOrEqual(large.has(key) ? 400000 : 250000);
      expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
      expect(bytes.readUInt32LE(4)).toBe(2);
      expect(bytes.readUInt32LE(8)).toBe(bytes.length);
      const end = 20 + bytes.readUInt32LE(12);
      expect(bytes.toString('ascii', 16, 20)).toBe('JSON');
      expect(bytes.toString('ascii', end + 4, end + 8)).toBe('BIN\0');
      expect(end + 8 + bytes.readUInt32LE(end)).toBe(bytes.length);
      const doc = JSON.parse(bytes.toString('utf8', 20, end)) as Glb;
      expect(doc.extensionsRequired).toContain(codec);
      expect(asset.draco).toEqual({ compressionLevel: 8, positionQuantizationBits: 16 });
      const widths = doc.images?.map((image) => {
        expect(image.uri).toBeUndefined();
        expect(image.mimeType).toBe('image/png');
        const view = doc.bufferViews[image.bufferView];
        if (!view) {
          throw new Error(asset.id);
        }
        const offset = end + 8 + (view.byteOffset ?? 0);
        expect(view.byteLength).toBeGreaterThan(24);
        expect(offset + view.byteLength).toBeLessThanOrEqual(bytes.length);
        expect(bytes.toString('hex', offset, offset + 8)).toBe('89504e470d0a1a0a');
        return bytes.readUInt32BE(offset + 16);
      });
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
            const mat = doc.materials[p.material];
            expect(mat?.name).toMatch(/_canvas$/);
            const source =
              doc.textures?.[mat?.pbrMetallicRoughness?.baseColorTexture?.index ?? -1]?.source;
            const width = widths?.[source ?? -1];
            expect(width).toBeGreaterThanOrEqual(208);
            if (/^(station|led|track)_/.test(node.name)) {
              expect(width).toBe(1920);
              expect(doc.textures?.[mat?.emissiveTexture?.index ?? -1]?.source).toBe(source);
            }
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
      } else if ('mount' in asset) {
        expect(asset.mount).toBe('canopy_column');
        expect(low[1]).toBeGreaterThan(0);
        expect(high[1]).toBeLessThan(assets.stationSign.heightAbovePlatformM);
      } else if (asset.anchorPlane === 'platform') {
        expect(low[1]).toBeCloseTo(0, 5);
      }
    });
  }

  it('pairs each double-sided lightbox with the correct column, clock and guidance panel', () => {
    for (const [sign, column, board, stationCode, trackNumber, neighbours] of [
      [
        assets.stationSign,
        assets.column,
        assets.trackSign,
        'JY17',
        '14',
        ['新大久保 Shin-Okubo', '代々木 Yoyogi'],
      ],
      [
        assets.stationSignJy16,
        assets.columnJy16,
        assets.trackSignJy16,
        'JY16',
        '2',
        ['高田馬場 Takadanobaba', '新宿 Shinjuku'],
      ],
    ] as const) {
      expect(sign.stationVariant).toMatchObject({ stationCode, trackNumber, neighbours });
      expect(column.stationVariant).toEqual(sign.stationVariant);
      expect(board.stationVariant).toEqual(sign.stationVariant);
      expect(board).toMatchObject({ guidanceOnly: true, clock: 'static_sample' });
      for (const side of ['front', 'back']) {
        expect(sign.requiredNodes).toContain(`station_${side}`);
        expect(board.requiredNodes).toContain(`clock_${side}`);
        expect(board.requiredNodes).toContain(`led_${side}`);
        expect(board.requiredNodes).toContain(`track_${side}`);
        expect(column.requiredNodes).toContain(`vertical_${side}`);
        expect(assets.information.requiredNodes).toContain(`info_${side}`);
      }
    }
  });

  it('reserves the sliding unit and forbids placement on both platforms', () => {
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
