import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Always runs: checks the per-series parameter files, not the exported GLBs.
interface Pane {
  x: number;
  w: number;
  y: number;
  h: number;
}
interface Bay {
  from: number;
  to: number;
  panes: Pane[];
}
interface Car {
  file: string;
  deck?: string;
  body: { front: number };
  doors: { x: number[]; slide?: number[] };
  sides: { L: Bay[]; R: Bay[] | 'L' };
  audit: { length: number; clear: number[][][]; glazing: number[][] };
}
interface Material {
  paint?: boolean;
  clearcoat?: number;
  clearcoatRoughness?: number;
}
interface Sign {
  w: number;
  h: number;
  case?: [number, number, number];
  material?: string;
}
interface Spec {
  series: string;
  materials?: Record<string, Material>;
  defaults: {
    body: { rear: number };
    doors?: { leaf: number; kind: string };
    sideSign?: Sign | Sign[];
  };
  groups?: Record<string, object>;
  cars: Record<string, Car & { group?: string }>;
}

interface Frame {
  content: Record<string, unknown>;
  seconds: number | null;
  source: string[];
  dots?: string[];
  number?: string;
  text?: { s: string; box: number[]; ink: string }[];
  zones?: { rect: [number, number, number, number] }[];
  elements?: { t: string; s?: string }[];
}
interface Screen {
  nodes: string[];
  material: string;
  dots?: [number, number];
  margin?: [number, number];
  default: string;
  rotation: string[];
  frames: Record<string, Frame>;
}
interface Displays {
  series: string;
  train: Record<string, string>;
  sources: Record<string, { url: string; author: string; licence: string; date: string }>;
  inks: Record<string, string>;
  screens: Record<string, Screen>;
  notPhotographed: string[];
}

const root = new URL('../blender-src/p4-fleet/', import.meta.url);
const text = (path: string) => readFileSync(new URL(path, root), 'utf8');
const folders = readdirSync(root).filter((name) => name !== 'common' && !name.includes('.'));
type Tree = Record<string, unknown>;
const isTree = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
// Same deep merge as build.py: lists and scalars replace, dictionaries are merged key by key.
const merge = (base: Tree, extra: Tree): Tree => {
  const out = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const old = out[key];
    out[key] = isTree(value) && isTree(old) ? merge(old, value) : value;
  }
  return out;
};
const carsOf = ({ defaults, groups = {}, cars }: Spec): [string, Car][] =>
  Object.entries(cars).map(([key, car]) => {
    const group = (groups[car.group ?? ''] ?? {}) as Tree;
    return [key, merge(merge(defaults as Tree, group), car as unknown as Tree) as unknown as Car];
  });

describe('P4 fleet template', () => {
  it('keeps series names out of the shared code', () => {
    const files = readdirSync(new URL('common/', root)).filter((name) => /\.(py|ps1)$/.test(name));
    expect(files.length).toBeGreaterThan(8);
    for (const name of files) {
      const code = text(`common/${name}`)
        .replaceAll(/"""[\s\S]*?"""/g, '')
        .replaceAll(/#.*$/gm, '');
      expect(code, name).not.toMatch(/e235|yamanote|yokosuka/i);
    }
  });

  it('lacquers painted bodies within the agreed range and never bare steel', () => {
    const kit = text('common/kit.py');
    const preset = (key: string) =>
      Number(new RegExp(`^PAINT = .*"${key}": ([\\d.]+)`, 'm').exec(kit)?.[1]);
    const files = ['common/paint_sample.json', ...folders.map((name) => `${name}/spec.json`)];
    let painted = 0;
    for (const file of files) {
      const { materials = {} } = JSON.parse(text(file)) as Spec;
      for (const [name, material] of Object.entries(materials)) {
        if (name === 'brushed' || name === 'dull') {
          expect(material.paint, `${file} ${name}`).toBeUndefined();
          expect(material.clearcoat, `${file} ${name}`).toBeUndefined();
        }
        if (!material.paint) {
          continue;
        }
        painted += 1;
        const coat = material.clearcoat ?? preset('clearcoat');
        const rough = material.clearcoatRoughness ?? preset('clearcoatRoughness');
        expect(coat, `${file} ${name}`).toBeGreaterThanOrEqual(0.85);
        expect(coat, `${file} ${name}`).toBeLessThanOrEqual(1);
        expect(rough, `${file} ${name}`).toBeGreaterThanOrEqual(0.05);
        expect(rough, `${file} ${name}`).toBeLessThanOrEqual(0.1);
      }
    }
    expect(painted).toBeGreaterThan(0);
  });

  for (const folder of folders) {
    it(`${folder} spec is complete and its openings do not overlap`, () => {
      const spec = JSON.parse(text(`${folder}/spec.json`)) as Spec;
      expect(spec.series).toMatch(/^[a-z0-9-]+$/);
      const files = Object.values(spec.cars).map((car) => car.file);
      expect(new Set(files).size).toBe(files.length);
      for (const [key, car] of carsOf(spec)) {
        expect(car.file, key).toMatch(/^[a-z0-9-]+\.glb$/);
        expect(car.audit.clear.length, key).toBeGreaterThan(0);
        expect(car.audit.glazing.length, key).toBeGreaterThan(0);
        for (const side of ['L', 'R'] as const) {
          let edge = spec.defaults.body.rear - 0.5;
          const bays = car.sides[side];
          for (const bay of bays === 'L' ? car.sides.L : bays) {
            expect(bay.from, `${key} ${side}`).toBeGreaterThanOrEqual(edge - 1e-6);
            expect(bay.to).toBeGreaterThanOrEqual(bay.from - 1e-6);
            edge = bay.to;
            for (const pane of bay.panes) {
              expect(pane.x - pane.w / 2, `${key} ${side} ${pane.x}`).toBeGreaterThanOrEqual(
                bay.from - 1e-6,
              );
              expect(pane.x + pane.w / 2, `${key} ${side} ${pane.x}`).toBeLessThanOrEqual(
                bay.to + 1e-6,
              );
              expect(pane.h).toBeGreaterThan(0.3);
            }
          }
        }
      }
    });
  }

  for (const folder of folders.filter((name) =>
    existsSync(new URL(`${name}/displays.json`, root)),
  )) {
    const displays = JSON.parse(text(`${folder}/displays.json`)) as Displays;
    const screens = Object.entries(displays.screens);

    it(`${folder} side signs in a case have square dots`, () => {
      const { sideSign = [] } = (JSON.parse(text(`${folder}/spec.json`)) as Spec).defaults;
      for (const sign of [sideSign].flat()) {
        const screen = screens.find(
          ([, { material }]) => material === (sign.material ?? 'side_led'),
        );
        const dots = screen?.[1].dots;
        if (!sign.case || !dots) {
          continue;
        }
        expect(Math.abs((sign.w * dots[1]) / (sign.h * dots[0]) - 1)).toBeLessThan(0.02);
        expect(sign.w).toBeLessThan(sign.case[0]);
        expect(sign.h).toBeLessThan(sign.case[1]);
      }
    });

    it(`${folder} display frames all name their photos`, () => {
      expect(displays.series).toBe(folder);
      for (const [id, source] of Object.entries(displays.sources)) {
        expect(source.url, id).toMatch(/^https:\/\//);
        for (const value of [source.author, source.licence, source.date]) {
          expect(value, id).toBeTruthy();
        }
      }
      expect(new Set(screens.map(([, screen]) => screen.material)).size).toBe(screens.length);
      for (const [name, screen] of screens) {
        expect(screen.nodes.length, name).toBeGreaterThan(0);
        for (const key of [screen.default, ...screen.rotation]) {
          expect(Object.keys(screen.frames), name).toContain(key);
        }
        for (const [i, dots] of (screen.margin ?? []).entries()) {
          expect(Number.isInteger(dots), name).toBe(true);
          if (screen.dots) {
            expect((screen.dots[i] ?? 0) + 2 * dots, name).toBeGreaterThan(0);
          }
        }
        for (const [key, frame] of Object.entries(screen.frames)) {
          const label = `${name}/${key}`;
          for (const { rect } of (screen.dots && frame.zones) || []) {
            const [x, y, w, h] = rect;
            expect(x + w, label).toBeLessThanOrEqual(screen.dots?.[0] ?? 0);
            expect(y + h, label).toBeLessThanOrEqual(screen.dots?.[1] ?? 0);
          }
          expect(frame.source.length, label).toBeGreaterThan(0);
          for (const id of frame.source) {
            expect(Object.keys(displays.sources), label).toContain(id);
          }
          expect(frame.seconds === null || frame.seconds > 0, label).toBe(true);
          if (screen.dots && frame.dots) {
            const [columns, rows] = screen.dots;
            expect(frame.dots.length, label).toBe(rows);
            for (const row of frame.dots) {
              expect(row.length, label).toBe(columns);
              expect(row.replaceAll(/[.a-zA-Z]/g, ''), label).toBe('');
              for (const ink of row.replaceAll('.', '')) {
                expect(displays.inks[ink], label).toBeDefined();
              }
            }
          }
          for (const { box, ink } of (screen.dots && frame.text) || []) {
            const [x, y, w, h] = box as [number, number, number, number];
            expect(x + w, label).toBeLessThanOrEqual(screen.dots?.[0] ?? 0);
            expect(y + h, label).toBeLessThanOrEqual(screen.dots?.[1] ?? 0);
            expect(displays.inks[ink], label).toBeDefined();
          }
        }
      }
    });

    it(`${folder} default frames show one train on every screen`, () => {
      const { train } = displays;
      // Some screens write long vowels with a macron and others do not.
      const plain = (value: unknown) =>
        String(value)
          .normalize('NFD')
          .replaceAll(/\u0304/g, '');
      const shared = 'type typeEn destination destinationEn next station stationNumber time'.split(
        ' ',
      );
      let checked = 0;
      for (const [name, screen] of screens) {
        const frame = screen.frames[screen.default] as Frame;
        for (const key of shared.filter((item) => item in frame.content)) {
          expect(plain(frame.content[key]), `${name} ${key}`).toBe(plain(train[key]));
          checked += 1;
        }
        // What is drawn, not only what the frame says about itself.
        const drawn = [...(frame.text ?? []), ...(frame.elements ?? [])]
          .map((item) => ('s' in item ? item.s : ''))
          .join('');
        for (const key of ['type', 'destination', 'station', 'time'].filter(
          (item) => drawn && typeof frame.content[item] === 'string',
        )) {
          const clock = drawn.replace(/(\d+)時(\d+)分\d+秒/, '$1:$2');
          expect(clock, `${name} draws ${key}`).toContain(train[key]);
        }
        if (frame.number) {
          expect(frame.number, name).toBe(train.number);
          checked += 1;
        }
      }
      expect(checked).toBeGreaterThan(10);
    });

    it(`${folder} display materials exist and carry a texture`, () => {
      const { materials = {} } = JSON.parse(text(`${folder}/spec.json`)) as Spec;
      const known = `${text('common/kit.py')}${Object.keys(materials).map((key) => `"${key}"`)}`;
      for (const [name, screen] of screens) {
        expect(known, name).toContain(`"${screen.material}"`);
      }
    });
  }
});
