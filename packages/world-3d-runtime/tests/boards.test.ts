import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { builtinCityPacks } from '@senkiro/city-3d-core';
import { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GUIDE_SIGNS } from '../preview/guide-samples.ts';
import { NAME_SIGNS } from '../preview/name-samples.ts';
import { BOARDS } from '../preview/samples.ts';
import { StationBoard } from '../src/boards/board.ts';
import { dotCells, dotGlyph, thin } from '../src/boards/dot-glyphs.ts';
import {
  BoardingLampBar,
  computePlatformDoorState,
  FIVE_COLOR_BOARDING_LAMPS,
  FOUR_COLOR_BOARDING_LAMPS,
  formatPlatformClock,
  syncStationFacilities,
  updateAnalogClockHands,
} from '../src/boards/facilities.ts';
import type { BoardFields } from '../src/boards/fields.ts';
import {
  BOARD_LAYOUTS,
  GUIDE_SIGN_LAYOUTS,
  type GuideSignFields,
  jrEastGuideSign,
  jrEastNameSign,
  NAME_SIGN_LAYOUTS,
  type NameSignFields,
} from '../src/boards/index.ts';
import type { SignItem, SignPanel } from '../src/boards/layout.ts';
import { createSignFaceMaterial } from '../src/boards/name-sign.ts';
import { contentKey, paintPanel, panelInputs, signText, stateKey } from '../src/boards/painter.ts';
import { stubDocument } from './helpers.ts';

const SRC = fileURLToPath(new URL('../src/boards/', import.meta.url));

/** Files and layouts are named after their operators, some of which are named after their city. */
const OPERATORS = /(?:osaka|sapporo|nagoya|kyoto|tokyo)[- ]?(?:metro|subway)|minatomirai/g;

describe('board sources know no place', () => {
  const terms = new Set(
    '東京 新宿 渋谷 横浜 名古屋 京都 大阪 梅田 難波 なんば 天王寺 神戸 札幌 大通 千歳 栄 osaka kyoto nagoya sapporo yokohama umeda namba'.split(
      ' ',
    ),
  );
  for (const c of builtinCityPacks()) {
    terms.add(c.cityId);
    for (const a of c.stationHeroAnchors) {
      terms.add(a.anchorId).add(a.name.ja).add(a.name.en.toLowerCase());
    }
  }
  const files = readdirSync(SRC);
  it.each(files)('%s names no city or station and holds no coordinate', (file) => {
    const text = readFileSync(`${SRC}${file}`, 'utf8').toLowerCase().replace(OPERATORS, '');
    expect([...terms].filter((t) => text.includes(t.toLowerCase()))).toEqual([]);
    expect(text).not.toMatch(/\b(?:1[2-4]\d|15[0-3])\.\d{3,}\b/);
  });
});

/** Boards whose approach display no photograph shows: they keep their normal rows. */
const NO_APPROACH_PHOTOGRAPH = new Set([
  'minatomirai-left',
  'minatomirai-right',
  'nagoya-subway',
  'meitetsu',
  'sapporo-subway',
]);

function texts(items: readonly SignItem[]): string[] {
  return items.flatMap((item) => {
    if (item.kind === 'row') {
      return texts(item.items);
    }
    return 'text' in item
      ? typeof item.text === 'string'
        ? [item.text]
        : [item.text.ja, item.text.en]
      : [];
  });
}

/** A canvas that writes down what it is told, with every character as wide as it is tall. */
function recorder() {
  const said: string[] = [];
  const context = {
    font: '',
    fillRect: () => undefined,
    beginPath: () => undefined,
    closePath: () => undefined,
    fill: () => undefined,
    stroke: () => undefined,
    ellipse: () => undefined,
    roundRect: () => undefined,
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    measureText: (t: string) => ({
      width: t.length * Number(/(\d+(?:\.\d+)?)px/.exec(context.font)?.[1]),
    }),
    fillText: (t: string) => said.push(t),
  };
  return { said, context: context as unknown as CanvasRenderingContext2D };
}

describe.each(Object.values(BOARD_LAYOUTS).map((l) => [l.id, l] as const))('%s', (id, layout) => {
  const sample = BOARDS.find((b) => b.layout.id === id);

  it('has sample content in the preview', () => {
    expect(sample).toBeDefined();
  });

  it('never says the wordings that were ruled out', () => {
    for (const text of layout.panels.flatMap((p) => texts(p.items))) {
      expect(text).not.toMatch(/now stopping/i);
      expect(text).not.toMatch(/停車致します/);
    }
  });

  it('tells an approaching train from the others, where a photograph shows how', () => {
    const reacts = layout.panels.some((p) => panelInputs(p).phase);
    expect(reacts).toBe(!NO_APPROACH_PHOTOGRAPH.has(id));
  });

  it('shows no dash when all its content is known', () => {
    for (const phase of ['idle', 'approaching', 'dwelling'] as const) {
      for (const language of ['ja', 'en'] as const) {
        for (const panel of layout.panels.filter((p) => p.kind !== 'led')) {
          const { said, context } = recorder();
          paintPanel(context, panel, { ...sample?.fields, phase } as BoardFields, {
            language,
            phase,
            elapsedS: 0,
          });
          expect(said.filter((t) => t.includes('—'))).toEqual([]);
        }
      }
    }
  });

  it('keeps everything on its panel', () => {
    const inside = (panel: SignPanel, items: readonly SignItem[], dy = 0): void => {
      for (const item of items) {
        if (item.kind === 'row') {
          inside(panel, item.items, dy + item.y);
        } else if (item.kind === 'box' || item.kind === 'rect') {
          expect(item.x).toBeGreaterThanOrEqual(0);
          expect(item.x + item.w).toBeLessThanOrEqual(panel.px[0]);
          expect(dy + item.y).toBeGreaterThanOrEqual(0);
          expect(dy + item.y + item.h).toBeLessThanOrEqual(panel.px[1]);
        } else if (item.kind === 'text') {
          expect(item.x).toBeLessThanOrEqual(panel.px[0]);
          expect(dy + item.y).toBeLessThanOrEqual(panel.px[1]);
        }
      }
    };
    for (const panel of layout.panels) {
      inside(panel, panel.items);
    }
  });
});

describe.each(Object.values(NAME_SIGN_LAYOUTS).map((l) => [l.id, l] as const))(
  'name sign %s',
  (id, { panel }) => {
    const fields = NAME_SIGNS[id] as NameSignFields;
    const say = (content: NameSignFields) => {
      const { said, context } = recorder();
      paintPanel(context, panel, content, { language: 'ja', phase: 'idle', elapsedS: 0 });
      return said;
    };

    it('names the station and both neighbours, with no dash', () => {
      const said = say(fields).join(' ');
      expect(said).not.toContain('—');
      for (const place of [fields, fields.left, fields.right]) {
        const names = [place?.name.ja, place?.name.en, place?.reading, place?.nameCapitals];
        expect(names.some((n) => n && said.includes(n))).toBe(true);
      }
    });

    it('leaves out the neighbour at the end of a line and points either way', () => {
      const { left: _, code: __, ...end } = fields;
      expect(say(end).join('')).not.toContain('—');
      expect(say({ ...fields, towards: 'left' }).join('')).not.toContain('—');
    });
  },
);

describe('sign content', () => {
  const panel: SignPanel = {
    id: 'p',
    kind: 'print',
    px: [10, 10],
    background: '#000000',
    items: [
      { kind: 'text', text: 'to {row.destination}', x: 0, y: 0, size: 1, fill: '$row.typeColour' },
      { kind: 'rect', x: 0, y: 0, w: 1, h: 1, when: { turn: { everyS: 2, of: 2, is: [1] } } },
    ],
  };
  const fields = { rows: [{ destination: { ja: '甲', en: 'A' }, typeColour: '#ffffff' }] };

  it('turns a text with an unknown part into a dash as a whole', () => {
    expect(signText('to {row.destination}', fields, 'en')).toBe('to A');
    expect(signText('{row.destination} {row.cars}', fields, 'en')).toBe('—');
    expect(signText({ ja: '{a.b}', en: 'x' }, {}, 'ja')).toBe('—');
  });

  it('knows what a panel depends on', () => {
    const inputs = panelInputs(panel);
    expect(contentKey(inputs, fields)).toBe('#ffffff|甲/A');
    expect(inputs).toMatchObject({ language: true, phase: false });
    const at = (elapsedS: number) => stateKey(inputs, { language: 'ja', phase: 'idle', elapsedS });
    expect(at(0)).toBe(at(1.9));
    expect(at(1.9)).not.toBe(at(2));
  });
});

describe('clock hands', () => {
  it('point to the time and stay away while it is unknown', () => {
    const tips: [number, number][] = [];
    const { context } = recorder();
    const c = { ...context, lineTo: (x: number, y: number) => tips.push([x, y]) };
    const clock: SignPanel = {
      id: 'c',
      kind: 'print',
      px: [100, 100],
      background: '#ffffff',
      items: [
        {
          kind: 'hands',
          time: 'clock',
          x: 50,
          y: 50,
          hour: [20, 4],
          minute: [40, 2],
          stroke: '#000000',
        },
      ],
    };
    const at = (time: string): object => ({ clock: time });
    const state = { language: 'ja', phase: 'idle', elapsedS: 0 } as const;
    paintPanel(c as unknown as CanvasRenderingContext2D, clock, at('9:00'), state);
    expect(tips.map((t) => t.map(Math.round))).toEqual([
      [30, 50],
      [50, 10],
    ]);
    paintPanel(c as unknown as CanvasRenderingContext2D, clock, {}, state);
    expect(tips).toHaveLength(2);
    expect(contentKey(panelInputs(clock), at('9:05'))).toBe('9:05');
  });
});

describe('dot glyphs', () => {
  it('gives every character a cell and narrows all of them alike', () => {
    expect(dotCells('甲A', 16, 64)).toEqual([
      { character: '甲', x: 0, w: 16 },
      { character: 'A', x: 16, w: 8 },
    ]);
    const cells = dotCells('一二三四五六', 16, 64);
    const last = cells.at(-1);
    expect((last?.x ?? 0) + (last?.w ?? 0)).toBe(64);
    expect(new Set(cells.map((c) => c.w)).size).toBeLessThanOrEqual(2);
  });

  it('draws half-height letters inside their cells', () => {
    for (const w of [3, 4, 5, 6, 8]) {
      for (const letter of 'AMWaimwO0ō') {
        const glyph = dotGlyph(letter, w, 8, 500);
        expect(glyph.lit.length, `${letter} ${w}`).toBeGreaterThan(3);
        expect(Math.max(...glyph.lit)).toBeLessThan(w * 8);
      }
    }
  });

  it('thins a bar to a line', () => {
    const ink = new Uint8Array(20 * 12);
    for (let y = 3; y < 9; y += 1) {
      ink.fill(1, y * 20 + 3, y * 20 + 17);
    }
    thin(ink, 20, 12);
    const perColumn = Array.from({ length: 20 }, (_, x) =>
      Array.from({ length: 12 }, (_, y) => ink[y * 20 + x] as number).reduce((a, b) => a + b),
    );
    expect(Math.max(...perColumn)).toBe(1);
    expect(perColumn.reduce((a, b) => a + b)).toBeGreaterThan(6);
  });
});

describe.each(Object.values(GUIDE_SIGN_LAYOUTS).map((l) => [l.id, l] as const))(
  'guide sign %s',
  (id, layout) => {
    const fields = GUIDE_SIGNS[id] as GuideSignFields;

    it('has concrete exit names, zero dashes, zero banned wording, and fits panel bounds', () => {
      expect(fields).toBeDefined();
      expect(fields.exits.length).toBeGreaterThan(0);
      const { said, context } = recorder();
      paintPanel(context, layout.panel, fields, { language: 'ja', phase: 'idle', elapsedS: 0 });
      const joined = said.join(' ');
      expect(joined).not.toContain('—');
      expect(joined).not.toMatch(/now stopping/i);
      expect(joined).not.toMatch(/停車致します/);
      for (const exit of fields.exits) {
        expect(joined).toContain(exit.ja);
      }
      for (const item of layout.panel.items) {
        if (item.kind === 'rect') {
          expect(item.x).toBeGreaterThanOrEqual(0);
          expect(item.x + item.w).toBeLessThanOrEqual(layout.panel.px[0]);
          expect(item.y).toBeGreaterThanOrEqual(0);
          expect(item.y + item.h).toBeLessThanOrEqual(layout.panel.px[1]);
        }
      }
    });

    it('omits optional fields cleanly without dashes', () => {
      const minimal: GuideSignFields = {
        exits: [{ ja: fields.exits[0]?.ja ?? 'A', en: fields.exits[0]?.en ?? 'A' }],
        transfers: [],
      };
      const { said, context } = recorder();
      paintPanel(context, layout.panel, minimal, { language: 'ja', phase: 'idle', elapsedS: 0 });
      expect(said.join(' ')).not.toContain('—');
    });
  },
);

describe('dynamic station facilities', () => {
  it('uses self-lit backlit acrylic material without calling lit() for JR East name/guide signs', () => {
    expect(jrEastNameSign.materialMode).toBe('backlit-acrylic');
    expect(jrEastGuideSign.materialMode).toBe('backlit-acrylic');
    const registry = new GpuResourceRegistry();
    const lit = vi.fn((m: THREE.MeshStandardMaterial) => m);
    const tex = new THREE.CanvasTexture({} as HTMLCanvasElement);
    const mat = createSignFaceMaterial(registry, jrEastNameSign, tex, lit);
    expect(lit).not.toHaveBeenCalled();
    expect(mat.color.getHex()).toBe(0x000000);
    expect(mat.emissiveMap).toBe(tex);
    expect(mat.roughness).toBe(1.0);
    expect(mat.metalness).toBe(0.0);
    expect(mat.envMapIntensity).toBe(0.0);
  });

  it('drives boarding lamp bars with 5-colour and 4-colour palettes and skips unchanged updates', () => {
    expect(FIVE_COLOR_BOARDING_LAMPS.map((l) => l.id)).toEqual([
      'blue',
      'green',
      'aqua',
      'yellow',
      'purple',
    ]);
    expect(FOUR_COLOR_BOARDING_LAMPS.map((l) => l.id)).toEqual(['blue', 'green', 'aqua', 'yellow']);
    const registry = new GpuResourceRegistry();
    const bar = new BoardingLampBar(registry, FIVE_COLOR_BOARDING_LAMPS, (m) => m);
    expect(bar.body().children.length).toBe(6);
    expect(bar.update({ phase: 'idle', activeLampId: null, elapsedS: 0 })).toBe(true);
    expect(bar.update({ phase: 'idle', activeLampId: null, elapsedS: 0.2 })).toBe(false);
    expect(bar.update({ phase: 'approaching', activeLampId: 'green', elapsedS: 0 })).toBe(true);
    expect(bar.update({ phase: 'approaching', activeLampId: 'green', elapsedS: 0.2 })).toBe(false);
    expect(bar.update({ phase: 'approaching', activeLampId: 'green', elapsedS: 0.55 })).toBe(true);
    bar.dispose();
    expect(registry.getCounts()).toMatchObject({ geometries: 0 });
  });

  it('computes honest platform screen door state and synchronises clock + lamps + doors together', () => {
    expect(
      computePlatformDoorState({ installed: false, trainId: 'T1', phase: 'dwelling', progress: 1 }),
    ).toEqual({ status: 'closed', progress: 0, installed: false, syncedTrainId: null });
    expect(
      computePlatformDoorState({
        installed: null,
        trainId: 'T1',
        phase: 'dwelling',
        progress: 0.5,
      }),
    ).toEqual({ status: 'closed', progress: 0, installed: null, syncedTrainId: null });
    expect(
      computePlatformDoorState({
        installed: true,
        trainId: 'T1',
        phase: 'dwelling',
        progress: 0.4,
      }),
    ).toEqual({ status: 'opening', progress: 0.4, installed: true, syncedTrainId: 'T1' });
    expect(
      computePlatformDoorState({
        installed: true,
        trainId: 'T1',
        phase: 'dwelling',
        progress: 0.4,
        closing: true,
      }),
    ).toEqual({ status: 'closing', progress: 0.4, installed: true, syncedTrainId: 'T1' });
    expect(
      computePlatformDoorState({
        installed: true,
        trainId: 'T1',
        phase: 'dwelling',
        progress: 1.4,
      }),
    ).toEqual({ status: 'open', progress: 1, installed: true, syncedTrainId: 'T1' });

    const clock = {
      root: new THREE.Group(),
      hour: new THREE.Object3D(),
      minute: new THREE.Object3D(),
      second: new THREE.Object3D(),
    };
    updateAnalogClockHands(clock, 12.5);
    expect(clock.minute.rotation.z).toBeCloseTo(-Math.PI, 4);
    expect(formatPlatformClock(12.5)).toBe('12:30');

    let seenDoor = '';
    const synced = syncStationFacilities(
      {
        trainId: 'DEMO-1',
        hour: 9.25,
        elapsedS: 1,
        phase: 'dwelling',
        activeLampId: 'blue',
        platformDoorsInstalled: true,
        doorProgress: 1,
      },
      {
        clock,
        doors: {
          applyDoorState: (s) => {
            seenDoor = `${s.status}:${s.progress}:${s.syncedTrainId}`;
          },
        },
      },
    );
    expect(synced.clockTime).toBe('09:15');
    expect(seenDoor).toBe('open:1:DEMO-1');
  });
});

describe('station boards', () => {
  beforeEach(() => {
    vi.stubGlobal('document', stubDocument());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('draws again only when something it shows has changed, and frees what it made', () => {
    const registry = new GpuResourceRegistry();
    for (const { layout, fields } of BOARDS) {
      const content: BoardFields = { ...fields, phase: 'idle' };
      const board = new StationBoard(registry, layout, content, (m) => m);
      expect(board.redraws).toBe(layout.panels.length);
      board.update(0.016, content);
      board.update(0.016, { ...content });
      expect(board.redraws).toBe(layout.panels.length);
      board.update(0.016, { ...content, phase: 'approaching' });
      const reacts = layout.panels.filter((p) => panelInputs(p).phase).length;
      expect(board.redraws).toBe(layout.panels.length + reacts);
      expect(board.faces().children).toHaveLength(2);
      board.dispose();
    }
    expect(registry.getCounts()).toMatchObject({ geometries: 0, textures: 0 });
  });

  it('does zero redraws when 16 simultaneous boards receive unchanged frames', () => {
    const registry = new GpuResourceRegistry();
    const pool = Array.from({ length: 16 }, (_, i) => {
      const sample = BOARDS[i % BOARDS.length] as (typeof BOARDS)[number];
      const fields: BoardFields = { ...sample.fields, phase: 'idle' };
      return { board: new StationBoard(registry, sample.layout, fields, (m) => m), fields };
    });
    const base = pool.reduce((sum, x) => sum + x.board.redraws, 0);
    for (let frame = 0; frame < 60; frame += 1) {
      for (const item of pool) {
        item.board.update(0.016, item.fields);
      }
    }
    expect(pool.reduce((sum, x) => sum + x.board.redraws, 0)).toBe(base);
    for (const item of pool) {
      item.board.dispose();
    }
    expect(registry.getCounts()).toMatchObject({ geometries: 0, textures: 0 });
  });
});
