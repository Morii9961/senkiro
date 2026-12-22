import { readdirSync, readFileSync } from 'node:fs';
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
interface Spec {
  series: string;
  materials?: Record<string, Material>;
  defaults: { body: { rear: number }; doors?: { leaf: number; kind: string } };
  cars: Record<string, Car>;
}

const root = new URL('../blender-src/p4-fleet/', import.meta.url);
const text = (path: string) => readFileSync(new URL(path, root), 'utf8');
const folders = readdirSync(root).filter((name) => name !== 'common' && !name.includes('.'));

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
      for (const [key, car] of Object.entries(spec.cars)) {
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
});
