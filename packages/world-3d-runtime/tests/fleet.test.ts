/** Trains of the Phase 4 pack: the written documents, the screens and the formation. */

import { p4FleetLod } from '@senkiro/rail-3d-assets/p4-fleet-lod';
import type { CabTelemetry } from '@senkiro/world-3d-motion';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssetLedger } from '../src/asset-ledger.ts';
import {
  FLEET_SERIES,
  type FleetScreen,
  type FleetSpec,
  fleetModelPath,
  loadFleetSpec,
  type PixelRect,
  packCarFlipped,
} from '../src/fleet.ts';
import { applyPlateSwaps, LETTERING, planPlates } from '../src/fleet-plates.ts';
import { ELEMENT_KINDS, FleetScreens, frameOf, screenPixels } from '../src/fleet-screens.ts';
import { createGlbSource } from '../src/glb-kit.ts';
import type { AlignmentService } from '../src/rail-alignment.ts';
import { type CarModel, loadTrainSet } from '../src/train-models.ts';
import { GlbSkeletonSource, packsInstalled, stubDocument } from './helpers.ts';

// A plain script without types.
const { fleetDocument } = (await import(
  new URL('../scripts/pack-fleet.mjs', import.meta.url).href
)) as { fleetDocument: (series: string) => unknown };

/** The packs that alignments name; a newer one of the same series needs a look at its photos. */
const VERSIONS: Readonly<Record<string, string>> = {
  'hankyu-9300': '2026.12.27-3',
  'jr-east-e233-0': '2026.12.25-1',
  'jr-east-e235-1000': '2026.12.27-1',
};
const KEYS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const within = ([x, y, w, h]: PixelRect, [sw, sh]: readonly [number, number]) =>
  x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= sw && y + h <= sh;

afterEach(() => vi.unstubAllGlobals());

describe.each(FLEET_SERIES)('%s', (series) => {
  it('is what the generator makes of the sources beside the models', async () => {
    expect(await loadFleetSpec(series)).toEqual(JSON.parse(JSON.stringify(fleetDocument(series))));
  });

  it('describes screens that can be drawn, with one picture already on the models', async () => {
    const spec = await loadFleetSpec(series);
    expect(new Set(spec.screens.map((s) => s.material)).size).toBe(spec.screens.length);
    for (const screen of spec.screens) {
      const { frames, kind } = screen;
      expect(new Set(frames.map((f) => f.id)).size).toBe(frames.length);
      expect(frames.filter((f) => f.baked).length).toBeLessThanOrEqual(1);
      for (const frame of frames) {
        if (frame.baked && frame.rows === undefined && frame.elements === undefined) {
          continue;
        }
        const where = `${screen.material} ${frame.id}`;
        if (kind === 'led') {
          const [w, h] = screen.dots as readonly [number, number];
          expect(frame.rows, where).toHaveLength(h);
          for (const row of frame.rows ?? []) {
            expect(row, where).toHaveLength(w);
            for (const c of row) {
              expect(c === '.' || frame.palette?.[KEYS.indexOf(c)], `${where} ${c}`).toBeTruthy();
            }
          }
        } else {
          expect(frame.elements?.length, where).toBeGreaterThan(0);
          for (const e of frame.elements ?? []) {
            expect(ELEMENT_KINDS.has(e.t), `${where} ${e.t}`).toBe(true);
            expect(e.font === undefined || e.font in spec.fonts, `${where} ${e.font}`).toBe(true);
          }
        }
      }
    }
    const words = JSON.stringify(spec.screens);
    expect(words).not.toMatch(/now stopping|停車致します。/i);
  });

  it('keeps every plate on its sheet and apart from the others', async () => {
    const spec = await loadFleetSpec(series);
    const { width, height, plates } = planPlates(spec);
    const placed = plates.map((p) => [...p.at, p.target[2], p.target[3]] as const);
    for (const [i, p] of plates.entries()) {
      expect(within(p.target, p.sheet)).toBe(true);
      const a = placed[i] as PixelRect;
      expect(within(a, [width, height])).toBe(true);
      const hit = placed.findIndex(
        (b, j) =>
          j > i &&
          a[0] < b[0] + b[2] &&
          b[0] < a[0] + a[2] &&
          a[1] < b[1] + b[3] &&
          b[1] < a[1] + a[3],
      );
      expect(hit).toBe(-1);
    }
  });

  it.skipIf(!packsInstalled(`p4-fleet/${series}/${VERSIONS[series]}`))(
    'puts every car in its place, heads outwards',
    async () => {
      const spec = await loadFleetSpec(series);
      const models = new GlbSkeletonSource();
      const carCount = spec.cars.length;
      const set = await loadTrainSet({
        carCount,
        headCarNumber: 1,
        models,
        fleetPack: { series, version: VERSIONS[series] as string },
      });
      expect(set.cars.map((c) => c.number)).toEqual(spec.cars.map((_, i) => i + 1));
      expect(set.cars.filter((c) => c.flipped).map((c) => c.number)).toEqual([carCount]);
      // Every file once, however many cars it stands for.
      expect(models.loaded).toHaveLength(new Set(spec.cars.map((c) => c.file)).size);
      expect(set.middle.rests.length).toBeGreaterThanOrEqual(12);
      for (const { model } of set.cars) {
        expect(model.exterior.length).toBeGreaterThan(0);
        expect(model.interior.length).toBeGreaterThan(0);
        expect(model.bogie.axles).toHaveLength(2);
      }
      await expect(
        loadTrainSet({
          carCount: carCount - 1,
          headCarNumber: 1,
          models,
          fleetPack: { series, version: VERSIONS[series] as string },
        }),
      ).rejects.toMatchObject({ code: 'ALIGNMENT_INVALID' });
    },
  );

  const lod = p4FleetLod[series];
  it.skipIf(
    !packsInstalled(`p4-fleet/${series}/${VERSIONS[series]}`, `${lod?.packId}/${lod?.version}`),
  )(
    'has the doors and bogies of the original in the same place at every level',
    async () => {
      const spec = await loadFleetSpec(series);
      const { levels, middle } = await loadTrainSet({
        carCount: spec.cars.length,
        headCarNumber: 1,
        models: new GlbSkeletonSource(),
        fleetPack: { series, version: VERSIONS[series] as string },
      });
      expect(middle.rests.length).toBeGreaterThanOrEqual(12);
      const get = (file: string, level: 'near' | 'mid' | 'far') =>
        vi.waitFor(() => {
          const model = levels?.want(file, level);
          expect([levels?.failed(file, level), !model]).toEqual([false, false]);
          return model as CarModel;
        }, 20_000);
      for (const file of new Set(spec.cars.map((c) => c.file))) {
        const [near, mid, far] = await Promise.all([
          get(file, 'near'),
          get(file, 'mid'),
          get(file, 'far'),
        ]);
        expect(mid.rests, file).toEqual(near.rests);
        expect(mid.halfLengthM, file).toBeCloseTo(near.halfLengthM, 2);
        expect([far.rests, far.interior], file).toEqual([[], []]);
        expect(new Set([near, mid, far].map((m) => m.bogie.key)).size, file).toBe(3);
        for (const { bogie } of [near, mid, far]) {
          expect([bogie.frame.length, bogie.wheelset.length], file).toEqual([1, 1]);
        }
        for (const { bogie } of [mid, far]) {
          expect(bogie.x, file).toBeCloseTo(near.bogie.x, 4);
          expect(bogie.wheelY, file).toBeCloseTo(near.bogie.wheelY, 4);
          expect(bogie.axles, file).toEqual(near.bogie.axles);
        }
      }
      levels?.dispose();
      // Up to eleven cars at three levels: about 3 s on a quiet machine, twice that beside a render.
    },
    30_000,
  );
});

describe('formation', () => {
  it('turns the last car against the others, whichever end leads', () => {
    const flipped = (head: number) =>
      [1, 2, 3, 4].filter((number) => packCarFlipped(number, 4, head));
    expect(flipped(1)).toEqual([4]);
    expect(flipped(4)).toEqual([1, 2, 3]);
  });

  it('refuses a train nobody has built', async () => {
    await expect(loadFleetSpec('no-such-train')).rejects.toMatchObject({
      code: 'ALIGNMENT_INVALID',
    });
  });
});

describe('screens', () => {
  const frames = [
    { id: 'a', baked: true, next: '桂' },
    { id: 'b', next: '烏丸' },
  ];
  it('takes turns, follows the next stop, or stays dark rather than name a wrong one', () => {
    const turns = Array.from(
      { length: 20 },
      (_, s) => frameOf({ rule: 'rotate', frames }, s, '').id,
    );
    expect(new Set(turns)).toEqual(new Set(['a', 'b']));
    expect(frameOf({ rule: 'next', frames }, 99, '烏丸').id).toBe('b');
    expect(frameOf({ rule: 'next', frames }, 99, '大宮')).toMatchObject({ elements: [] });
    expect(frameOf({ rule: 'speed', frames }, 99, '').id).toBe('a');
  });

  it('gives the models their own picture back', () => {
    vi.stubGlobal('document', stubDocument());
    const screen: FleetScreen = {
      material: 'mat_test',
      kind: 'lcd',
      size: [64, 32],
      rule: 'next',
      frames: [
        frames[0] as never,
        { ...frames[1], elements: [{ t: 'rect', box: [0, 0, 9, 9] }] } as never,
      ],
    };
    const spec = { fonts: {}, screens: [screen] } as unknown as FleetSpec;
    const own = new THREE.Texture();
    const material = new THREE.MeshStandardMaterial({ map: own, emissiveMap: own });
    const screens = new FleetScreens(spec);
    screens.mount('mat_test', material);
    screens.mount('mat_other', new THREE.MeshStandardMaterial());
    const stations = ['桂', '烏丸', '大宮'].map((ja) => ({ anchorId: ja, ja, en: ja, code: null }));
    const heading = (nextStationId: string) =>
      screens.update(0.1, {
        telemetry: { speedKmh: 60, currentStationId: null, nextStationId } as CabTelemetry,
        stations,
        service: {} as AlignmentService,
      });
    heading('烏丸');
    const drawn = material.map;
    expect(drawn).not.toBe(own);
    expect(material.emissiveMap).toBe(drawn);
    heading('桂');
    expect([material.map, material.emissiveMap]).toEqual([own, own]);
    // Coming back to a page paints nothing new; a stop without a page shows neither of them.
    heading('烏丸');
    expect(material.map).toBe(drawn);
    heading('大宮');
    expect([own, drawn]).not.toContain(material.map);
    screens.dispose();
    expect(screenPixels(screen)).toEqual([64, 32]);
  });
});

describe('plates', () => {
  it('replaces lettering on its sheet and lies over the picture of a lit screen', () => {
    const swap = { target: new THREE.Vector4(0, 0, 1, 1), source: new THREE.Vector4(0, 0, 1, 1) };
    const shader = () => ({
      uniforms: {} as Record<string, unknown>,
      vertexShader: '',
      fragmentShader: '#include <common>\n#include <map_fragment>\n#include <emissivemap_fragment>',
    });
    const source = (over: boolean) => {
      const m = new THREE.MeshStandardMaterial({ name: LETTERING });
      applyPlateSwaps(m, new THREE.Texture(), [swap], over);
      const s = shader();
      m.onBeforeCompile(s as never, null as never);
      expect(s.uniforms).toHaveProperty('uSenkPlates');
      return [s.fragmentShader, m.customProgramCacheKey()] as const;
    };
    const [cut, laid] = [source(false), source(true)];
    expect(cut[0]).toContain('senkPlate( texture2D( map');
    expect(laid[0]).toContain('plate.a');
    expect(cut[0]).not.toContain('plate.a');
    // Different programs need different keys, or one would be drawn with the other.
    expect(laid[1]).not.toBe(cut[1]);
    const plain = new THREE.MeshStandardMaterial();
    const key = plain.customProgramCacheKey();
    applyPlateSwaps(plain, new THREE.Texture(), []);
    expect(plain.customProgramCacheKey()).toBe(key);
  });
});

describe('where models are read from', () => {
  it.each([
    [undefined, 'https://site.test/models/p4-fleet/a/1/lead.glb'],
    ['https://packs.test/v1/', 'https://packs.test/v1/p4-fleet/a/1/lead.glb'],
  ])('packs from %s', async (packBaseUrl, expected) => {
    // The decoder is asked for as well; its answer does not matter here.
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    const asked: string[] = [];
    const models = createGlbSource({
      baseUrl: 'https://site.test/models',
      packBaseUrl,
      dracoDecoderUrl: 'https://site.test/draco/',
      fetchFn: async (url) => {
        asked.push(String(url));
        return new Response('missing', { status: 404 });
      },
      ledger: new AssetLedger(),
    });
    await expect(
      models.load(fleetModelPath({ series: 'a', version: '1' }, 'lead')),
    ).rejects.toMatchObject({ code: 'ASSET_MISSING' });
    await expect(models.load('v3-fleet/x.glb')).rejects.toThrow();
    expect(asked).toEqual([expected, 'https://site.test/models/v3-fleet/x.glb']);
    models.dispose();
  });
});
