import type { FareZone } from '@senkiro/contracts';
import { type Bounds, names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { southEast, southWest } from './public.ts';
import {
  accessGuide,
  jrTohoWay,
  lines,
  sapporoMap,
  sector,
  subwayPaid,
  transferGuide,
  wikipedia,
} from './sources.ts';

export const subwaySapporo = sector([sapporoMap.id, transferGuide.id, wikipedia.id]);
const { area, bank, entrance, exit, gate, lift, walk } = subwaySapporo;
const unpaid = 'unpaid' satisfies FareZone;

export const platformDoors = (since: string) => ({
  status: 'installed' as const,
  since,
  sourceIds: [wikipedia.id, accessGuide.id],
  note: 'First day of operation. Door positions are schematic.',
});
export const directions = {
  asabu: names('麻生方面', 'Toward Asabu', '往麻生'),
  makomanai: names('真駒内方面', 'Toward Makomanai', '往真駒内'),
  sakaemachi: names('栄町方面', 'Toward Sakaemachi', '往栄町'),
  fukuzumi: names('福住方面', 'Toward Fukuzumi', '往福住'),
};

const namboku = area(
  'subway-sapporo-namboku-platform-1-2',
  'B2F',
  subwayPaid,
  'platform',
  platformNames(names('さっぽろ 南北線', 'Sapporo, Namboku Line', '札幌 南北线'), ['1', '2']),
  [-30.5, 62, -26.5, 104],
  {
    tracks: [
      track(
        '1',
        'x+',
        [{ railLineId: lines.namboku, towards: directions.makomanai }],
        platformDoors('2012-09-27'),
      ),
      track(
        '2',
        'x-',
        [{ railLineId: lines.namboku, towards: directions.asabu }],
        platformDoors('2012-09-27'),
      ),
    ],
    note: 'A second platform is being built; the city plans to give this one to trains for Asabu.',
  },
);
const toho = area(
  'subway-sapporo-toho-platform-1-2',
  'B2F',
  subwayPaid,
  'platform',
  platformNames(names('さっぽろ 東豊線', 'Sapporo, Toho Line', '札幌 东丰线'), ['1', '2']),
  [40, 62, 44, 104],
  {
    tracks: [
      track(
        '1',
        'x+',
        [{ railLineId: lines.toho, towards: directions.fukuzumi }],
        platformDoors('2016-12'),
      ),
      track(
        '2',
        'x-',
        [{ railLineId: lines.toho, towards: directions.sakaemachi }],
        platformDoors('2016-12'),
      ),
    ],
  },
);

export const nambokuHall = area(
  'subway-sapporo-namboku-concourse',
  'B1F',
  unpaid,
  'concourse',
  names(
    'さっぽろ 南北線 改札外コンコース',
    'Sapporo, Namboku Line concourse',
    '札幌 南北线 检票口外大厅',
  ),
  [
    [-37, 57, -19, 63],
    [-37, 63, -33, 98],
    [-24, 63, -19, 71],
    [-33, 71, -19, 86],
    [-23, 86, -19, 98],
    [-37, 98, -19, 103],
  ],
);
const nambokuNorth = area(
  'subway-sapporo-namboku-north-hall',
  'B1F',
  subwayPaid,
  'concourse',
  names(
    'さっぽろ 南北線 北改札口内',
    'Sapporo, Namboku Line North Gate hall',
    '札幌 南北线 北检票口内',
  ),
  [-33, 63, -24, 71],
);
const nambokuSouth = area(
  'subway-sapporo-namboku-south-hall',
  'B1F',
  subwayPaid,
  'concourse',
  names(
    'さっぽろ 南北線 南改札口内',
    'Sapporo, Namboku Line South Gate hall',
    '札幌 南北线 南检票口内',
  ),
  [-33, 86, -23, 98],
);
const corridor = area(
  'subway-sapporo-corridor',
  'B1F',
  unpaid,
  'passage',
  names(
    'さっぽろ 南北線・東豊線 連絡通路',
    'Sapporo, Namboku–Toho corridor',
    '札幌 南北线–东丰线 连接通道',
  ),
  [
    [-19, 92.5, 37, 96.5],
    [4, 90, 8, 92.5],
    [23, 86.5, 31, 92.5],
    [22, 96.5, 29, 101.5],
  ],
  { note: 'A long, gentle slope without steps.' },
);
const tohoHall = area(
  'subway-sapporo-toho-concourse',
  'B1F',
  unpaid,
  'concourse',
  names(
    'さっぽろ 東豊線 改札外コンコース',
    'Sapporo, Toho Line concourse',
    '札幌 东丰线 检票口外大厅',
  ),
  [
    [37, 52, 48, 67.5],
    [37, 67.5, 39.5, 99],
    [44, 67.5, 48, 75],
    [39.5, 75, 48, 86.5],
    [45, 86.5, 48, 99],
    [37, 99, 48, 102],
    [48, 78.5, 56, 81.5],
  ],
);
const tohoNorthWay = area(
  'subway-sapporo-toho-north-way',
  'B1F',
  unpaid,
  'passage',
  names('さっぽろ 東豊線 北側通路', 'Sapporo, Toho Line north passage', '札幌 东丰线 北侧通道'),
  [
    [42, 38, 47, 52],
    [47, 38, 55, 42.5],
  ],
);
const tohoNorth = area(
  'subway-sapporo-toho-north-hall',
  'B1F',
  subwayPaid,
  'concourse',
  names(
    'さっぽろ 東豊線 北改札口内',
    'Sapporo, Toho Line North Gate hall',
    '札幌 东丰线 北检票口内',
  ),
  [39.5, 67.5, 44, 75],
);
const tohoSouth = area(
  'subway-sapporo-toho-south-hall',
  'B1F',
  subwayPaid,
  'concourse',
  names(
    'さっぽろ 東豊線 南改札口内',
    'Sapporo, Toho Line South Gate hall',
    '札幌 东丰线 南检票口内',
  ),
  [39.5, 86.5, 45, 99],
);
walk('subway-sapporo-corridor-west', nambokuHall, corridor);
walk('subway-sapporo-corridor-east', corridor, tohoHall, true, undefined, { ways: ['ramp'] });
walk('subway-sapporo-toho-north', tohoHall, tohoNorthWay);

/** The plan’s barrier-free route leads to the South Gates; only stairs lie behind the North Gates. */
gate(
  'subway-sapporo-namboku-north-gate',
  nambokuNorth,
  nambokuHall,
  names('さっぽろ 南北線 北改札口', 'Sapporo, Namboku Line North Gate', '札幌 南北线 北检票口'),
  [-28.5, 63],
  null,
);
gate(
  'subway-sapporo-namboku-south-gate',
  nambokuSouth,
  nambokuHall,
  names('さっぽろ 南北線 南改札口', 'Sapporo, Namboku Line South Gate', '札幌 南北线 南检票口'),
  [-23, 94],
  true,
  { note: 'Holds three of the yellow transfer machines for paper tickets.' },
);
gate(
  'subway-sapporo-toho-north-gate',
  tohoNorth,
  tohoHall,
  names('さっぽろ 東豊線 北改札口', 'Sapporo, Toho Line North Gate', '札幌 东丰线 北检票口'),
  [41.7, 67.5],
  null,
);
gate(
  'subway-sapporo-toho-south-gate',
  tohoSouth,
  tohoHall,
  names('さっぽろ 東豊線 南改札口', 'Sapporo, Toho Line South Gate', '札幌 东丰线 南检票口'),
  [39.5, 94],
  true,
  { note: 'Holds three of the yellow transfer machines for paper tickets.' },
);

const onNamboku = (ja: string, en: string, zh: string) =>
  names(
    `さっぽろ 南北線ホーム ${ja}`,
    `Sapporo, Namboku Line platform, ${en}`,
    `札幌 南北线站台 ${zh}`,
  );
const onToho = (ja: string, en: string, zh: string) =>
  names(
    `さっぽろ 東豊線ホーム ${ja}`,
    `Sapporo, Toho Line platform, ${en}`,
    `札幌 东丰线站台 ${zh}`,
  );
bank(
  'subway-sapporo-namboku-north',
  namboku,
  nambokuNorth,
  onNamboku('北改札口', 'North Gate', '北检票口'),
  [-28.5, 73],
  [-28.5, 68],
  ['stairs'],
);
bank(
  'subway-sapporo-namboku-south-1',
  namboku,
  nambokuSouth,
  onNamboku('南改札口 1', 'South Gate 1', '南检票口 1'),
  [-28.5, 85.5],
  [-28.5, 90.5],
  ['stairs'],
);
bank(
  'subway-sapporo-namboku-south-2',
  namboku,
  nambokuSouth,
  onNamboku('南改札口 2', 'South Gate 2', '南检票口 2'),
  [-28.5, 100],
  [-28.5, 95.5],
  ['stairs', 'escalator'],
);
lift('subway-sapporo-namboku-lift', onNamboku('南改札口', 'South Gate', '南检票口'), [
  [namboku, 'B2F', [-28.5, 88]],
  [nambokuSouth, 'B1F', [-28.5, 88]],
]);
bank(
  'subway-sapporo-toho-north',
  toho,
  tohoNorth,
  onToho('北改札口', 'North Gate', '北检票口'),
  [41.7, 77],
  [41.7, 72],
  ['stairs', 'escalator'],
);
bank(
  'subway-sapporo-toho-south-1',
  toho,
  tohoSouth,
  onToho('南改札口 1', 'South Gate 1', '南检票口 1'),
  [41.7, 84.5],
  [41.7, 89.5],
  ['stairs', 'escalator'],
);
bank(
  'subway-sapporo-toho-south-2',
  toho,
  tohoSouth,
  onToho('南改札口 2', 'South Gate 2', '南检票口 2'),
  [41.7, 101.5],
  [41.7, 97],
  ['stairs', 'escalator'],
);
lift('subway-sapporo-toho-lift', onToho('南改札口', 'South Gate', '南检票口'), [
  [toho, 'B2F', [41.7, 93.3]],
  [tohoSouth, 'B1F', [41.7, 93.3]],
]);

const exitName = (number: string) =>
  names(`さっぽろ ${number}番出入口`, `Sapporo Exit ${number}`, `札幌 ${number} 号出入口`);
const street = ['B1F', '1F'] as const;
/**
 * Pavement drawn longer than the default patch, so that the 1F plan stays one drawing. Position and
 * length are schematic. A gap always remains between two patches and no link joins them.
 */
const pavements: Record<string, Bounds> = {
  '9': [-14.4, 90, -9.6, 109],
  '10': [-44.4, 88, -39.6, 104],
  '13': [-5, 83.5, 19, 86.5],
  '16': [50.6, 49, 55.4, 62],
  '19': [29.6, 70.5, 34.4, 79.5],
  '21': [50.6, 89, 55.4, 97.5],
  '22': [50.6, 102.5, 55.4, 109],
  '23': [50.6, 67, 55.4, 84],
  '24': [22.6, 95, 27.4, 101],
};

/** Exits 2 and 18 lead into the shops under the JR station, not to the street. */
entrance('subway-sapporo-exit-2', southWest, exitName('2'), [-30.5, 57]);
bank(
  'subway-sapporo-exit-2-access',
  nambokuHall,
  southWest,
  exitName('2'),
  [-24, 60],
  [-24, 56],
  ['stairs'],
);
lift('subway-sapporo-exit-2-lift', exitName('2'), [
  [nambokuHall, 'B1F', [-33, 59]],
  [southWest, 'M1F', [-33, 59]],
]);
entrance('subway-sapporo-exit-18', southEast, exitName('18'), [34, 61]);

for (const [number, at, low, flights] of [
  ['3', [-42, 68], [-35.5, 68], ['stairs']],
  ['6', [-42, 75], [-35.5, 75], ['stairs']],
  ['8', [-42, 82], [-35.5, 82], ['stairs']],
  ['10', [-42, 101], [-35.5, 101], ['stairs']],
  ['9', [-12, 101], [-20, 101], ['stairs']],
] as const) {
  exit(
    `subway-sapporo-exit-${number}`,
    nambokuHall,
    street,
    exitName(number),
    at,
    { at: low, flights },
    undefined,
    pavements[number],
  );
}
exit(
  'subway-sapporo-exit-13',
  corridor,
  street,
  exitName('13'),
  [6, 85],
  { at: [6, 91.2] },
  undefined,
  pavements['13'],
);
exit('subway-sapporo-exit-14', corridor, street, exitName('14'), [27, 88.5], { at: [25, 91] }, {});
exit(
  'subway-sapporo-exit-24',
  corridor,
  street,
  exitName('24'),
  [25, 99.5],
  null,
  {},
  pavements['24'],
);
exit(
  'subway-sapporo-exit-15',
  tohoNorthWay,
  street,
  exitName('15'),
  [52, 40],
  { at: [46, 43] },
  {},
);
exit('subway-sapporo-exit-15b', tohoNorthWay, street, exitName('15B'), [43.5, 47], {
  at: [43.5, 48],
});
for (const [number, at, low, flights] of [
  ['16', [53, 50.5], [46.5, 54], ['stairs', 'escalator']],
  ['17', [32, 54], [38.2, 54], ['stairs', 'escalator']],
  ['19', [32, 72], [38.2, 72], ['stairs']],
  ['20', [33.5, 86], [38.2, 87], ['stairs']],
  ['21', [53, 96], [46.5, 96], ['stairs', 'escalator']],
  ['22', [53, 104], [46.5, 100.5], ['stairs']],
] as const) {
  exit(
    `subway-sapporo-exit-${number}`,
    tohoHall,
    street,
    exitName(number),
    at,
    { at: low, flights },
    undefined,
    pavements[number],
  );
}
exit(
  'subway-sapporo-exit-23',
  tohoHall,
  street,
  exitName('23'),
  [53, 80],
  { at: [47, 77.5] },
  {},
  pavements['23'],
);

/** Exit 18: the way JR and the city opened on 15 May 2024. */
export const jrTohoLink = sector([sapporoMap.id, jrTohoWay.id]);
jrTohoLink.bank(
  'subway-sapporo-exit-18-access',
  tohoHall,
  southEast,
  exitName('18'),
  [38.2, 62],
  [34, 65],
  ['stairs', 'escalator'],
);
