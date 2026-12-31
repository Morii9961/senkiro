/**
 * Writes `src/fleet/<series>.json`: what the runtime has to know about a train of the Phase 4 pack
 * that its models do not say. Which file stands for which car, the car numbers a shared file does
 * not carry, and the screens that change while the train runs, copied from `displays.json` beside
 * the Blender sources.
 *
 *   node scripts/pack-fleet.mjs            writes all series
 *   node scripts/pack-fleet.mjs <series>   writes one
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SOURCES = new URL('../../rail-3d-assets/blender-src/p4-fleet/', import.meta.url);
const OUT = new URL('../src/fleet/', import.meta.url);
const KEYS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

const displays = (dir) =>
  JSON.parse(readFileSync(new URL(`${dir}/displays.json`, SOURCES), 'utf8'));

const mix = (from, to, t) =>
  [0, 2, 4]
    .map((i) => {
      const [a, b] = [from, to].map((c) => Number.parseInt(c.slice(i, i + 2), 16));
      return Math.round(a + (b - a) * t)
        .toString(16)
        .padStart(2, '0');
    })
    .join('');

/** Zones, station mark and lit dots of one matrix frame, one colour per dot. */
export function ledRows(screen, frame, inks) {
  const [w, h] = screen.dots;
  const grid = new Array(w * h).fill(null);
  for (const z of frame.zones ?? []) {
    const [x0, y0, zw, zh] = z.rect;
    for (let y = y0; y < y0 + zh; y += 1) {
      grid.fill(
        z.to ? mix(z.color, z.to, (y - y0 + 1) / zh) : z.color,
        y * w + x0,
        y * w + x0 + zw,
      );
    }
  }
  if (frame.symbol) {
    const [sx, sy] = frame.symbol.at;
    const [sw, sh] = frame.symbol.size;
    for (let y = 0; y < sh; y += 1) {
      for (let x = 0; x < sw; x += 1) {
        const [ex, ey] = [Math.min(x, sw - 1 - x), Math.min(y, sh - 1 - y)];
        const edge = Math.min(ex, ey);
        if (ex + ey >= 2) {
          grid[(sy + y) * w + sx + x] =
            edge === 0 || ex + ey === 2 || edge >= 4 ? 'f2f5ff' : '1c58d8';
        }
      }
    }
  }
  frame.dots.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c !== '.') {
        grid[y * w + x] = inks[c] === 'off' ? null : inks[c];
      }
    });
  });
  const palette = [...new Set(grid.filter(Boolean))];
  if (palette.length > KEYS.length) {
    throw new Error('Too many colours in one frame.');
  }
  return {
    palette,
    rows: Array.from({ length: h }, (_, y) =>
      grid
        .slice(y * w, (y + 1) * w)
        .map((c) => (c ? KEYS[palette.indexOf(c)] : '.'))
        .join(''),
    ),
  };
}

/** A matrix whose frames take turns. The first one is what the models already show. */
function led(d, name) {
  const s = d.screens[name];
  return {
    material: `mat_v3_${s.material}`,
    kind: 'led',
    dots: s.dots,
    dotPx: s.dotPx,
    ...(s.margin ? { margin: s.margin } : {}),
    rule: 'rotate',
    frames: turns(s).map((id) =>
      id === s.default ? { id, baked: true } : { id, ...ledRows(s, s.frames[id], d.inks) },
    ),
  };
}

function lcd(d, name, extra = {}) {
  const s = d.screens[name];
  return {
    material: `mat_v3_${s.material}`,
    kind: 'lcd',
    size: s.canvas,
    rule: 'rotate',
    frames: turns(s).map((id) =>
      id === s.default ? { id, baked: true } : { id, elements: s.frames[id].elements },
    ),
    ...extra,
  };
}

/** The frames that take turns, beginning with the one baked into the models. */
const turns = (s) => [s.default, ...s.rotation.filter((id) => id !== s.default)];

/** Lettering as `Write-Label` in artkit.ps1 sets it: x, y of the text cell, size of the em. */
const label = (text, x, y, size, color) => ({ t: 'label', s: text, at: [x, y], size, color });

/** The code on the side of a JR car: kind in small letters, number in large ones. */
const jrCode = (code, [y1, s1], [x2, y2, s2], color) => [
  label(code.slice(0, 2), 14, y1, s1, color),
  label(code.slice(2), x2, y2, s2, color),
];

function e2330() {
  const d = displays('e233-0');
  const at = {
    mid: [128, 1184],
    'mid-pantograph': [256, 1344],
  };
  const car = (file, number, code) => {
    if (!code) {
      return { file };
    }
    const [row, x] = at[file];
    return {
      file,
      plates: [
        { rect: [0, row, 1024, 128], draw: jrCode(code, [38, 66], [152, 4, 104], '33373b') },
        {
          rect: [x, 0, 156, 156],
          draw: [{ t: 'centered', s: String(number), at: [78, 0], size: 126, color: 'ffffff' }],
        },
      ],
    };
  };
  return {
    series: 'jr-east-e233-0',
    source: 'e233-0/displays.json; formation T24, docs/dispatch/phase-4/research/fleet-batch-1.md',
    noseM: 9.81,
    cabEyeM: [8.437, 2.631, -0.572],
    seatEyeM: [-0.218, 2.297, 1.024],
    partitionM: [7.51, 7.65],
    wallM: [1.41, 1.44],
    cars: [
      car('lead', 1),
      car('mid-pantograph-spare', 2),
      car('mid', 3),
      { file: 'green-4', lampsM: [0.2, 3.95] },
      { file: 'green-5', lampsM: [0.2, 3.95] },
      car('mid-toilet', 6),
      car('mid-pantograph', 7),
      car('mid', 8, 'モハE232-224'),
      car('mid', 9, 'サハE233-24'),
      car('mid-pantograph', 10, 'モハE233-424'),
      car('mid', 11, 'モハE232-424'),
      car('lead-rear', 12),
    ],
    gauges: { mat_v3_speed: 'speed', mat_v3_monitor: 'monitor' },
    fonts: d.fonts,
    screens: [
      led(d, 'front'),
      led(d, 'side'),
      lcd(d, 'doorRight', {
        // Number and 号車 in the white tile at the upper right corner, free in every baked frame.
        carNumber: {
          rect: [1103, 14, 154, 168],
          back: 'f3f7fd',
          radius: 9,
          number: [40, 16, 74, 88],
          unit: { s: '号車', box: [38, 118, 78, 36], font: 'jpm' },
          font: 'enm',
          color: '141d38',
        },
      }),
    ],
  };
}

function e2351000() {
  const d = displays('e235-1000');
  const at = {
    lead: [0, 1024],
    mid: [160, 1184],
    'mid-pantograph': [320, 1344],
  };
  const car = (file, number, code) => {
    if (!code) {
      return { file };
    }
    const [row, x] = at[file];
    const size = number > 9 ? 104 : 124;
    return {
      file,
      plates: [
        { rect: [0, row, 1024, 160], draw: jrCode(code, [52, 76], [172, 8, 124], '2b2f34') },
        {
          rect: [x, 0, 156, 156],
          draw: [
            { t: 'round', box: [0, 0, 156, 156], radius: 10, color: '66727e' },
            { t: 'centered', s: String(number), at: [78, 4], size, color: 'ffffff' },
          ],
        },
      ],
    };
  };
  return {
    series: 'jr-east-e235-1000',
    source:
      'e235-1000/displays.json; formation F-01, docs/dispatch/phase-4/research/fleet-batch-1.md',
    noseM: 9.8,
    cabEyeM: [8.437, 2.631, -0.583],
    seatEyeM: [-0.218, 2.297, 1.024],
    partitionM: [7.51, 7.65],
    wallM: [1.41, 1.44],
    cars: [
      car('lead', 1),
      car('mid', 2, 'モハE234-1301'),
      car('mid-pantograph', 3, 'モハE235-1301'),
      { file: 'green-4', lampsM: [0.2, 3.95], singleLeafM: 0.81 },
      { file: 'green-5', lampsM: [0.2, 3.95], singleLeafM: 0.81 },
      car('mid', 6, 'モハE234-1201'),
      car('mid-pantograph', 7, 'モハE235-1201'),
      car('mid', 8, 'サハE235-1001'),
      car('mid', 9),
      car('mid-pantograph', 10),
      car('lead', 11, 'クハE235-1001'),
    ],
    gauges: { mat_v3_speed: 'speed', mat_v3_monitor: 'monitor' },
    fonts: d.fonts,
    screens: [
      led(d, 'front'),
      led(d, 'side'),
      lcd(d, 'doorRight', {
        carNumber: {
          rect: [1150, 14, 116, 150],
          number: [22, 48, 72, 92],
          unit: { s: '号車', box: [22, 8, 72, 32], font: 'jpr' },
          font: 'enl',
          color: 'ffffff',
        },
      }),
      lcd(d, 'greenEnd'),
    ],
  };
}

/** A page of the door screen for another next stop, on the photographed layout. */
function hankyuPage(frame, next) {
  const { number } = next;
  const stops = frame.elements.filter((e) => e.t === 'text' && e.rotate !== undefined);
  const discs = frame.elements.filter((e) => e.t === 'disc' && e.color !== '9aa3c0');
  const stopX = new Map(stops.map((e, i) => [e.s, discs[i].at[0]]));
  const names = stops.map((e) => e.s);
  const x = stopX.get(next.ja);
  const before = stopX.get(names[names.indexOf(next.ja) + 1]);
  // The photographed name fills a third of the bar with three letters, each as wide as it is high.
  const width = next.ja.length * 116;
  return frame.elements.map((e) => {
    if (e.s === '高槻市' && e.box) {
      return { ...e, s: next.ja, box: [562 - width / 2, e.box[1], width, e.box[3]] };
    }
    if (e.s === '72') {
      return { ...e, s: number };
    }
    if (e.color === 'e8414c') {
      return { ...e, box: [x, e.box[1], before - x, e.box[3]] };
    }
    if (e.t === 'disc' && e.color !== '9aa3c0') {
      return { ...e, color: e.at[0] === x ? 'e9b93e' : 'f7f7fb' };
    }
    return e;
  });
}

function hankyu9300() {
  const d = displays('hankyu-9300');
  // Every digit but 6 is on the sheet of the models; 6 is the 9 of the same type turned round.
  const cell = {
    9: [0, 0],
    3: [1, 0],
    0: [2, 0],
    4: [3, 0],
    8: [1, 336],
    7: [2, 336],
    5: [6, 336],
  };
  const digits = (number) =>
    [...number].map((c, i) => {
      const [col, y] = cell[c === '6' ? '9' : c];
      return {
        t: 'copy',
        from: [256 * col, y, 256, 326],
        at: [256 * i, 0],
        ...(c === '6' ? { turned: true } : {}),
      };
    });
  const tile = (n) => [1240 + 170 * ((n - 1) % 4), 700 + 170 * Math.floor((n - 1) / 4), 160, 160];
  const shared = (file, own, position, row, number) => ({
    file,
    plates: [
      { rect: row, draw: digits(number) },
      { rect: tile(own), draw: [{ t: 'copy', from: tile(position), at: [0, 0] }] },
    ],
  });
  const door = d.screens.doorRight;
  const page = door.frames[door.default];
  const speed = d.screens.cabSpeed;
  const dial = speed.frames[speed.default].elements;
  const hour = dial.findIndex((e) => e.color === '19d583');
  return {
    series: 'hankyu-9300',
    source:
      'hankyu-9300/displays.json; formation 9304F with its first cars, docs/dispatch/reports/p4-fleet-batch-1.md',
    noseM: 9.21,
    cabEyeM: [8.2, 2.56, -0.85],
    seatEyeM: [2.37, 2.3, 1.1],
    partitionM: [7.67, 7.8],
    wallM: [1.374, 1.384],
    cars: [
      { file: 'lead' },
      { file: 'mid-siv' },
      { file: 'mid' },
      shared('mid', 3, 4, [0, 336, 1024, 326], '9884'),
      shared('mid', 3, 5, [0, 336, 1024, 326], '9894'),
      shared('mid-siv', 2, 6, [1024, 336, 1024, 326], '9864'),
      { file: 'mid-pantograph' },
      { file: 'lead-rear' },
    ],
    gauges: {},
    fonts: d.fonts,
    screens: [
      {
        material: `mat_v3_${door.material}`,
        kind: 'lcd',
        size: door.canvas,
        rule: 'next',
        frames: [
          { id: door.default, baked: true, next: page.content.next },
          ...[
            { ja: '烏丸', number: '85' },
            { ja: '桂', number: '81' },
          ].map((next) => ({
            id: `next-${next.number}`,
            next: next.ja,
            elements: hankyuPage(page, next),
          })),
        ],
      },
      {
        material: `mat_v3_${speed.material}`,
        kind: 'lcd',
        size: speed.canvas,
        rule: 'speed',
        frames: [
          {
            id: speed.default,
            // Blocks and figures light up to the speed; figures in the middle show it.
            elements: dial.map((e, i) => {
              if (e.s === '84') {
                return { ...e, bind: 'speed' };
              }
              if (i >= hour && (e.color === '19d583' || e.color === '7ea797')) {
                return { ...e, color: '7ea797', lit: [10 * ((i - hour) / 2), '19d583'] };
              }
              if (i > hour && e.t === 'text' && (e.color === '0f9a5d' || e.color === '55756a')) {
                return e.s === '速度' ? e : { ...e, color: '55756a', lit: [Number(e.s), '0f9a5d'] };
              }
              return e;
            }),
          },
        ],
      },
    ],
  };
}

function west323() {
  const d = displays('323');
  // art.ps1 prints a representative number per file. LS21 uses different numbers in cars 2–7.
  const car = (file, row, code) => ({
    file,
    plates: [{ rect: [0, 128 * row, 768, 128], draw: [label(code, 14, 14, 84, '262a2e')] }],
  });
  // The baked LCDs announce Osaka → Temma, car 1. Use a line page valid on both tracks.
  const linePage = (name) =>
    lcd(d, name, {
      frames: [
        {
          id: 'loop',
          elements: [
            { t: 'rect', box: [0, 0, 1280, 720], color: 'f7f8fa' },
            { t: 'rect', box: [0, 0, 1280, 120], color: 'dd1f38' },
            { t: 'text', box: [48, 26, 148, 68], s: d.train.type },
            { t: 'text', box: [240, 36, 148, 52], s: d.train.typeEn, font: 'en' },
            { t: 'text', box: [210, 232, 860, 156], s: d.train.line, color: '18202a' },
            {
              t: 'text',
              box: [278, 460, 724, 76],
              s: d.train.destinationEn,
              font: 'en',
              color: '18202a',
            },
          ],
        },
      ],
    });
  return {
    series: 'jr-west-323',
    source:
      '323/spec.json, displays.json and art.ps1; LS21, docs/dispatch/reports/p4-city-trains.md',
    noseM: 9.82,
    cabEyeM: [8.36, 2.66, -0.58],
    seatEyeM: [2.355, 2.3, 1.1],
    partitionM: [8.02, 8.14],
    wallM: [1.36, 1.43],
    cars: [
      { file: 'lead' },
      car('mid-pantograph-spare', 1, 'モハ323-42'),
      car('mid', 2, 'モハ322-84'),
      car('mid-women', 3, 'モハ322-83'),
      car('mid-pantograph', 4, 'モハ323-541'),
      car('mid', 2, 'モハ322-82'),
      car('mid', 2, 'モハ322-81'),
      { file: 'lead-rear' },
    ],
    gauges: {},
    fonts: d.fonts,
    screens: [linePage('doorLcdLeft'), linePage('endLcd')],
  };
}

const SERIES = {
  'jr-west-323': west323,
  'jr-east-e233-0': e2330,
  'jr-east-e235-1000': e2351000,
  'hankyu-9300': hankyu9300,
};

/** The document of one series, as written to its file. */
export function fleetDocument(series) {
  return { schema: 'senkiro.fleet/1', ...SERIES[series]() };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  mkdirSync(OUT, { recursive: true });
  const wanted = process.argv.slice(2);
  const files = Object.keys(SERIES)
    .filter((s) => wanted.length === 0 || wanted.includes(s))
    .map((series) => {
      const file = fileURLToPath(new URL(`${series}.json`, OUT));
      writeFileSync(file, `${JSON.stringify(fleetDocument(series), null, 2)}\n`);
      return file;
    });
  const biome = fileURLToPath(
    new URL('../../../node_modules/@biomejs/biome/bin/biome', import.meta.url),
  );
  execFileSync(process.execPath, [biome, 'format', '--write', ...files], { stdio: 'inherit' });
}
