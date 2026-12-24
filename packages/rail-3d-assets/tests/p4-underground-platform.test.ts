import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseResourcePackIndex } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  undergroundPlatformKit as kit,
  type UndergroundSection,
  undergroundProfile,
} from '../src/manifests/p4-underground-platform.ts';
import { v3BaySockets } from '../src/manifests/v3-fleet-station.ts';

// Packs live outside Git. Without them the GLB tests are reported as skipped.
const packs =
  process.env.SENKIRO_PACKS_DIR ??
  resolve(fileURLToPath(new URL('../../../', import.meta.url)), '../../SENKIRO-packs');
const folder = join(packs, kit.packId, kit.version);
const HALF = kit.pitchM / 2;
const section = (id: string) => {
  const found = kit.sections.find((s) => s.id === id);
  if (!found) {
    throw new Error(id);
  }
  return found;
};
const signedArea = (points: readonly (readonly [number, number])[]) =>
  points.reduce((sum, [u, v], i) => {
    const [p, q] = points[(i + 1) % points.length] as readonly [number, number];
    return sum + u * q - p * v;
  }, 0) / 2;

describe('underground platform manifest', () => {
  it('names the pack and lists every module once', () => {
    expect(kit.packId).toBe('p4-station-kit/underground');
    expect(kit.version).toMatch(/^\d{4}\.\d{2}\.\d{2}-\d+$/);
    for (const [key, module] of Object.entries(kit.modules)) {
      expect(module.file).toBe(`jp-ug-${key}.glb`);
      expect(module.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(module.triangles).toBeGreaterThan(0);
      expect(module.sweptNodes.length + module.placedNodes.length).toBeGreaterThan(0);
      expect(module.sweptNodes).toEqual(
        [
          ...new Set(
            kit.sections
              .filter((s) => (s.modules as readonly string[]).includes(key))
              .map((s) => s.node),
          ),
        ].sort(),
      );
    }
  });

  it('keeps the socket names of the elevated bay', () => {
    const names = Object.keys(kit.modules['island-bay'].sockets);
    for (const name of Object.keys(v3BaySockets)) {
      // The cable rack hangs over the track here: see `cable_runs` in the trackway.
      if (name !== 'socket_rack') {
        expect(names, name).toContain(name);
      }
    }
    for (const name of ['socket_guide_exit', 'socket_guide_transfer']) {
      expect(names).toContain(name);
      const y = kit.modules['island-bay'].sockets[name]?.at[1] as number;
      expect(y - 0.4).toBeCloseTo(kit.clearHeightM.underGuideSign);
    }
  });

  it('lays an unbroken surface from the platform edge to the paving', () => {
    const line = [
      'edge-nosing',
      'edge-stone',
      'edge-drain',
      'edge-band',
      'tactile-blocks',
      'tactile-inner-line',
    ];
    let at: number = kit.platformEdgeM;
    for (const id of line) {
      const points = undergroundProfile(section(id));
      if (id !== 'edge-nosing') {
        expect(points[0]?.[0], id).toBeCloseTo(at, 6);
      }
      const last = points.at(-1) as [number, number];
      expect(last[1], id).toBe(kit.platformHeightM);
      at = last[0];
    }
    // Tactile blocks 0.8 to 1.1 m from the edge, then the inner line.
    expect(section('tactile-blocks').points[0]).toBeCloseTo(kit.platformEdgeM + 0.8);
    const paving = undergroundProfile(section('paving'));
    expect(paving[1]?.[0]).toBeCloseTo(kit.islandWidthM / 2 - (at - kit.platformEdgeM), 6);
  });

  it('widens the platform without stretching the edge', () => {
    const width = (points: readonly (readonly [number, number])[]) =>
      Math.max(...points.map((p) => p[0])) - Math.min(...points.map((p) => p[0]));
    const paving = section('paving');
    expect(width(undergroundProfile(paving, { extraWidthM: 2 }))).toBeCloseTo(
      width(undergroundProfile(paving)) + 2,
    );
    const side = section('side-paving');
    expect(width(undergroundProfile(side, { extraWidthM: 1.5 }))).toBeCloseTo(
      width(undergroundProfile(side)) + 1.5,
    );
    const vault = section('ceiling-vault');
    expect(undergroundProfile(vault, { extraWidthM: 2 })).toEqual(undergroundProfile(vault));
    const outer = undergroundProfile(section('ceiling-outer'), { extraWidthM: 2 });
    expect(Math.max(...outer.map((p) => p[0]))).toBeCloseTo(kit.islandWidthM / 2 + 1);
  });

  it('lists closed sections clockwise and keeps that when mirrored', () => {
    const closed = kit.sections.filter((s) => s.closed);
    expect(closed.length).toBeGreaterThan(10);
    for (const s of closed) {
      expect(signedArea(undergroundProfile(s)), s.id).toBeLessThan(0);
      expect(signedArea(undergroundProfile(s, { mirror: true })), s.id).toBeLessThan(0);
    }
  });

  it('gives every section a material, and a scale to every textured one', () => {
    for (const s of kit.sections as readonly UndergroundSection[]) {
      expect(s.material).toMatch(/^mat_ug_/);
      expect(s.points.length % 2).toBe(0);
      expect(s.points.length).toBeGreaterThanOrEqual(4);
      if (s.textureRepeatM) {
        expect(Math.min(...s.textureRepeatM)).toBeGreaterThan(0);
        // Whole repeats in one bay, so the straight runs join without a step in the pattern.
        expect((kit.pitchM / (s.textureRepeatM[1] as number)) % 1, s.id).toBeCloseTo(0, 6);
      }
    }
    // One finish for the whole floor.
    expect(section('paving').material).toBe(section('edge-band').material);
    expect(section('paving').material).toBe(section('side-paving').material);
  });

  it('keeps the train envelope free', () => {
    for (const s of kit.sections.filter((k) => k.frame === 'track')) {
      const double = s.modules.some((m) => m === 'trackway-double' || m === 'tunnel-box');
      const centres = double ? [-2.2, 2.2] : [0];
      for (const [u, v] of undergroundProfile(s)) {
        for (const c of centres) {
          const inside = Math.abs(u - c) < kit.trainHalfWidthM && v > 0.12 && v < 3.75;
          expect(inside, `${s.id} ${u} ${v}`).toBe(false);
        }
      }
    }
  });

  it('opens the ceiling over the stairs, not the floor', () => {
    const stair = kit.openings['island-stair'];
    expect(stair.floor).toBeNull();
    const ceiling = undergroundProfile(section('ceiling-stair'));
    expect(Math.min(...ceiling.map((p) => p[0]))).toBeCloseTo(stair.ceiling?.halfWidthM as number);
    // At least 0.4 m of walkway remains between the enclosure and the tactile line on both sides.
    expect(kit.islandWidthM / 2 - 1.2 - (stair.footprint?.halfWidthM as number)).toBeGreaterThan(
      0.4,
    );
  });

  it('pairs the door leaves', () => {
    for (const key of ['psd-half', 'psd-full'] as const) {
      const [left, right] = kit.modules[key].moving;
      expect(left?.strokeX).toBeCloseTo(-(right?.strokeX as number));
      expect(Math.abs(left?.strokeX as number) * 2).toBeGreaterThan(1.9);
    }
    expect(kit.modules['island-lift'].moving.map((m) => m.node)).toEqual([
      'lift_door_L',
      'lift_door_R',
    ]);
  });
});

interface Doc {
  readonly extensionsRequired: readonly string[];
  readonly nodes: readonly {
    readonly name: string;
    readonly mesh?: number;
    readonly translation?: readonly number[];
  }[];
  readonly meshes: readonly {
    readonly primitives: readonly {
      readonly attributes: { readonly POSITION: number };
      readonly indices: number;
      readonly material: number;
    }[];
  }[];
  readonly accessors: readonly {
    readonly min: readonly number[];
    readonly max: readonly number[];
    readonly count: number;
  }[];
  readonly materials: readonly {
    readonly name: string;
    readonly occlusionTexture?: object;
    readonly normalTexture?: object;
    readonly emissiveFactor?: readonly number[];
    readonly pbrMetallicRoughness?: { readonly metallicRoughnessTexture?: object };
  }[];
}

describe.skipIf(!existsSync(folder))('underground platform pack', () => {
  const index = existsSync(folder)
    ? parseResourcePackIndex(JSON.parse(readFileSync(join(folder, 'pack-index.json'), 'utf8')))
    : null;
  const read = (name: string) => {
    const file = readFileSync(join(folder, name));
    const end = file.readUInt32LE(12) + 20;
    return { file, doc: JSON.parse(file.toString('utf8', 20, end)) as Doc };
  };
  /** Bounds of one node, in GLB coordinates. */
  const bounds = (doc: Doc, name: string) => {
    const node = doc.nodes.find((n) => n.name === name);
    const parts = doc.meshes[node?.mesh as number]?.primitives ?? [];
    const at = node?.translation ?? [0, 0, 0];
    const pick = (side: 'min' | 'max', i: number) =>
      Math[side](
        ...parts.map(
          (p) => (doc.accessors[p.attributes.POSITION]?.[side][i] as number) + (at[i] as number),
        ),
      );
    return { min: [0, 1, 2].map((i) => pick('min', i)), max: [0, 1, 2].map((i) => pick('max', i)) };
  };

  it('matches the index and the manifest', () => {
    expect(index?.kind).toBe('station-kit');
    expect(index?.files.map((f) => f.path).sort()).toEqual(
      Object.values(kit.modules)
        .map((m) => m.file)
        .sort(),
    );
    for (const module of Object.values(kit.modules)) {
      const { file, doc } = read(module.file);
      expect(file.length).toBe(module.bytes);
      expect(createHash('sha256').update(file).digest('hex')).toBe(module.sha256);
      expect(doc.extensionsRequired).toContain('KHR_draco_mesh_compression');
      expect(
        doc.nodes
          .filter((n) => !n.name.startsWith('socket_'))
          .map((n) => n.name)
          .sort(),
      ).toEqual([...module.sweptNodes, ...module.placedNodes].sort());
    }
  });

  it('holds a straight run that ends exactly at the bay ends', () => {
    for (const key of [
      'island-bay',
      'side-bay',
      'trackway-single',
      'trackway-double',
      'tunnel-circle',
      'tunnel-box',
    ] as const) {
      const { doc } = read(kit.modules[key].file);
      for (const name of kit.modules[key].sweptNodes) {
        const box = bounds(doc, name);
        expect(box.min[0], `${key} ${name}`).toBeCloseTo(-HALF, 2);
        expect(box.max[0], `${key} ${name}`).toBeCloseTo(HALF, 2);
      }
    }
  });

  it('builds the straight runs from the published sections', () => {
    for (const key of ['trackway-single', 'tunnel-circle'] as const) {
      const { doc } = read(kit.modules[key].file);
      for (const name of kit.modules[key].sweptNodes) {
        const points = kit.sections
          .filter((s) => s.node === name && (s.modules as readonly string[]).includes(key))
          .flatMap((s) => undergroundProfile(s));
        const box = bounds(doc, name);
        expect(box.min[2], `${key} ${name}`).toBeCloseTo(Math.min(...points.map((p) => p[0])), 2);
        expect(box.max[2], `${key} ${name}`).toBeCloseTo(Math.max(...points.map((p) => p[0])), 2);
        expect(box.min[1], `${key} ${name}`).toBeCloseTo(Math.min(...points.map((p) => p[1])), 2);
        expect(box.max[1], `${key} ${name}`).toBeCloseTo(Math.max(...points.map((p) => p[1])), 2);
      }
    }
  });

  it('names finishes, lamps and the accent so the runtime can find them', () => {
    const bay = read(kit.modules['island-bay'].file).doc.materials;
    const named = new Map(bay.map((m) => [m.name, m]));
    const floor = named.get('mat_ug_paving');
    expect(floor?.normalTexture).toBeDefined();
    expect(floor?.occlusionTexture).toBeDefined();
    expect(floor?.pbrMetallicRoughness?.metallicRoughnessTexture).toBeDefined();
    expect(Math.max(...(named.get('mat_ug_lamp_line')?.emissiveFactor ?? [0]))).toBeGreaterThan(
      0.5,
    );
    const all = new Set(
      Object.values(kit.modules).flatMap((m) => read(m.file).doc.materials.map((k) => k.name)),
    );
    for (const name of [
      ...kit.lampMaterials,
      kit.accentMaterial,
      ...kit.sections.map((s) => s.material),
    ]) {
      expect(all, name).toContain(name);
    }
  });

  it('is at least as detailed as the elevated bay', () => {
    const { modules } = kit;
    const bay = modules['island-bay'].triangles + 2 * modules['trackway-single'].triangles;
    expect(bay).toBeGreaterThanOrEqual(349_736);
  });
});
