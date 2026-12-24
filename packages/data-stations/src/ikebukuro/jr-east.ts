import { names, type Point } from '../hub-kit/hub-builder.ts';
import type { Flight } from '../hub-kit/parts.ts';
import { jr12, jr34, jr56, jr78, jrEast } from './platforms.ts';
import {
  centralPassage,
  northPassage,
  orangeRoad,
  southGateSquare,
  southPassage,
} from './public.ts';
import { paid } from './sources.ts';

/** JR East: three separate halls on B1F and one passage on 2F. They meet only on the platforms. */
const { area, bank, gate, lift } = jrEast;
const zone = paid('jr-east');

const southHall = area(
  'jr-east-south-central-1-hall',
  'B1F',
  zone,
  'concourse',
  names(
    'JR 南改札・中央1改札 改札内',
    'JR hall of the South Gate and Central Gate 1',
    'JR 南检票口·中央1检票口 检票口内',
  ),
  [-4, -20, 21, 8],
  { note: 'The only JR hall with lifts and escalators.' },
);
const central2Hall = area(
  'jr-east-central-2-hall',
  'B1F',
  zone,
  'concourse',
  names('JR 中央2改札 改札内', 'JR hall of Central Gate 2', 'JR 中央2检票口 检票口内'),
  [33, -20, 40, 8],
);
const northHall = area(
  'jr-east-north-hall',
  'B1F',
  zone,
  'concourse',
  names('JR 北改札 改札内', 'JR hall of the North Gate', 'JR 北检票口 检票口内'),
  [43, -20, 50, 8],
);
const metropolitanHall = area(
  'jr-east-metropolitan-passage',
  '2F',
  zone,
  'passage',
  names(
    'JR メトロポリタン改札 改札内',
    'JR passage of the Metropolitan Gate',
    'JR メトロポリタン检票口 检票口内',
  ),
  [-23, -20, -18, 8],
);
const metropolitanOutside = area(
  'jr-east-metropolitan-outside',
  '2F',
  'unpaid',
  'passage',
  names(
    'JR メトロポリタン改札 改札外',
    'JR Metropolitan Gate, outside',
    'JR メトロポリタン检票口 检票口外',
  ),
  [-33, -24, -23, -14],
  { note: 'Leads to the West Exit side only.' },
);

gate(
  'jr-east-south-gate',
  southHall,
  southPassage,
  names('JR 南改札', 'JR South Gate', 'JR 南检票口'),
  [-4, -6],
  true,
  { note: 'Two gate lines on the South Passage. On JR’s step-free line.' },
);
gate(
  'jr-east-central-gate-1',
  southHall,
  centralPassage,
  names(
    'JR 中央1改札（中央通路側）',
    'JR Central Gate 1 (Central Passage)',
    'JR 中央1检票口（中央通道一侧）',
  ),
  [21, -8],
  true,
  { note: 'On JR’s step-free line.' },
);
gate(
  'jr-east-central-gate-1-orange-road',
  southHall,
  orangeRoad,
  names(
    'JR 中央1改札（オレンジロード側）',
    'JR Central Gate 1 (Orange Road)',
    'JR 中央1检票口（Orange Road 一侧）',
  ),
  [16, -20],
  true,
  {
    note: 'Faces the Tobu transfer gate across Orange Road. The two are separate ticket gates with the public road between them.',
  },
);
gate(
  'jr-east-central-gate-2',
  central2Hall,
  centralPassage,
  names('JR 中央2改札', 'JR Central Gate 2', 'JR 中央2检票口'),
  [33, -8],
  null,
  { note: 'Stairs only behind this gate; no source describes the gate line itself.' },
);
gate(
  'jr-east-north-gate',
  northHall,
  northPassage,
  names('JR 北改札', 'JR North Gate', 'JR 北检票口'),
  [50, -8],
  null,
  { note: 'Stairs only behind this gate; no source describes the gate line itself.' },
);
gate(
  'jr-east-metropolitan-gate',
  metropolitanHall,
  metropolitanOutside,
  names('JR メトロポリタン改札', 'JR Metropolitan Gate', 'JR メトロポリタン检票口'),
  [-23, -17],
  null,
  { hoursNote: '7:00～23:00', note: 'Stairs only behind this gate.' },
);
bank(
  'jr-east-metropolitan-square',
  southGateSquare,
  metropolitanOutside,
  names(
    'JR メトロポリタン改札・西口方面',
    'JR Metropolitan Gate to the West Exit side',
    'JR メトロポリタン检票口至西口方向',
  ),
  [-28, -28],
  [-28, -21],
  ['stairs', 'escalator'],
);

const both = ['stairs', 'escalator'] as const;
const stairs = ['stairs'] as const;
type Way = readonly [low: number, high: number, flights: readonly Flight[]];
const south = names('南・中央1改札', 'South Gate and Central Gate 1', '南·中央1检票口');
const central2 = names('中央2改札', 'Central Gate 2', '中央2检票口');
const north = names('北改札', 'North Gate', '北检票口');
const metropolitan = names('メトロポリタン改札', 'Metropolitan Gate', 'メトロポリタン检票口');

/** South to north along each platform: x in the hall, x on the platform. */
const islands: {
  platform: typeof jr12;
  z: number;
  lift: { letter: string; x: number };
  south: readonly Way[];
  central2: Way;
  north: Way;
  metropolitan: readonly Way[];
}[] = [
  {
    platform: jr78,
    z: -16,
    lift: { letter: 'D', x: 11 },
    south: [
      [3, -1, stairs],
      [8.6, 5, both],
      [16.4, 13.4, stairs],
      [19.6, 23.6, stairs],
    ],
    central2: [34.4, 38.4, stairs],
    north: [48.4, 43.4, stairs],
    metropolitan: [[-15, -18.9, stairs]],
  },
  {
    platform: jr56,
    z: -9,
    lift: { letter: 'C', x: 3 },
    south: [
      [-0.6, -4.6, both],
      [8.6, 5.4, both],
      [16.4, 13.4, stairs],
      [19.6, 23.6, stairs],
    ],
    central2: [34.4, 38.4, stairs],
    north: [48.4, 43.4, stairs],
    metropolitan: [[-15, -18.9, stairs]],
  },
  {
    platform: jr34,
    z: -2,
    lift: { letter: 'B', x: 3 },
    south: [
      [-0.6, -4.6, both],
      [8.6, 5.4, both],
      [18, 14, stairs],
    ],
    central2: [34.4, 29.4, stairs],
    north: [48.4, 43.4, stairs],
    metropolitan: [
      [-27, -22.1, stairs],
      [-14, -18.9, stairs],
    ],
  },
  {
    platform: jr12,
    z: 5,
    lift: { letter: 'A', x: 3 },
    south: [
      [-0.6, -4.6, both],
      [6.6, 10, both],
      [13, 17.4, stairs],
    ],
    central2: [37, 32, stairs],
    north: [48.4, 43.4, stairs],
    metropolitan: [
      [-27, -22.1, stairs],
      [-14, -18.9, stairs],
    ],
  },
];

for (const { platform, z, lift: car, ...ways } of islands) {
  const slug = platform.id.replace('sk:place:ikebukuro:jr-east-platform-', 'jr-east-');
  const at = (hall: typeof south, index: number | null) => {
    const n = index === null ? '' : ` ${index + 1}`;
    const on = platform.names;
    return names(
      `${on.ja} ${hall.ja}側${n}`,
      `${on.en}, ${hall.en}${n}`,
      `${on.zh} ${hall.zh}一侧${n}`,
    );
  };
  const point = (x: number): Point => [x, z];
  for (const [index, [low, high, flights]] of ways.south.entries()) {
    bank(
      `${slug}-south-${index + 1}`,
      southHall,
      platform,
      at(south, index),
      point(low),
      point(high),
      flights,
    );
  }
  lift(
    `${slug}-lift-${car.letter.toLowerCase()}`,
    names(
      `${platform.names.ja} エレベーター${car.letter}`,
      `${platform.names.en}, lift ${car.letter}`,
      `${platform.names.zh} ${car.letter} 号梯`,
    ),
    [
      [southHall, 'B1F', point(car.x)],
      [platform, '1F', point(car.x)],
    ],
  );
  for (const [id, hall, label] of [
    ['central2', central2Hall, central2],
    ['north', northHall, north],
  ] as const) {
    const [low, high, flights] = ways[id];
    bank(
      `${slug}-${id === 'north' ? id : 'central-2'}`,
      hall,
      platform,
      at(label, null),
      point(low),
      point(high),
      flights,
    );
  }
  for (const [index, [low, high, flights]] of ways.metropolitan.entries()) {
    bank(
      `${slug}-metropolitan-${index + 1}`,
      platform,
      metropolitanHall,
      at(metropolitan, index),
      point(low),
      point(high),
      flights,
    );
  }
}

/** Read through this module, so that a bundler cannot drop the gates and stairs entered above. */
export const jrEastParts = { places: jrEast.places, links: jrEast.links };
