import type { FareZone, LocalizedNames, SkId } from '@senkiro/contracts';
import { type Bounds, names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { lines, odoriMap, odoriSector, subwayPaid, wikipedia } from './sources.ts';
import { directions, nambokuHall, platformDoors } from './subway-sapporo.ts';

/**
 * Odori, from the operator’s drawing in depth. The two Namboku Line platforms face each other, so each
 * one meets the Tozai Line concourse on its own side of the tracks only; the Tozai Line platform below
 * joins the two halves.
 */
export const subwayOdori = odoriSector([odoriMap.id, wikipedia.id]);
const { area, bank, exit, gate, lift, walk } = subwayOdori;
const unpaid = 'unpaid' satisfies FareZone;

const label = (ja: string, en: string, zh: string) =>
  names(`大通 ${ja}`, `Odori, ${en}`, `大通 ${zh}`);
const service = (railLineId: SkId<'line'>, towards: LocalizedNames) => [{ railLineId, towards }];
const lineLabel = {
  namboku: label('南北線', 'Namboku Line', '南北线'),
  tozai: label('東西線', 'Tozai Line', '东西线'),
  toho: label('東豊線', 'Toho Line', '东丰线'),
};

const asabu = area(
  'subway-odori-namboku-platform-2',
  'B2F',
  subwayPaid,
  'platform',
  platformNames(lineLabel.namboku, ['2']),
  [-35, 111, -31.5, 150],
  {
    tracks: [
      track('2', 'x+', service(lines.namboku, directions.asabu), platformDoors('2012-10-14')),
    ],
  },
);
const makomanai = area(
  'subway-odori-namboku-platform-1',
  'B2F',
  subwayPaid,
  'platform',
  platformNames(lineLabel.namboku, ['1']),
  [-24.5, 111, -21, 150],
  {
    tracks: [
      track('1', 'x-', service(lines.namboku, directions.makomanai), platformDoors('2012-10-14')),
    ],
  },
);
const tozai = area(
  'subway-odori-tozai-platform-3-4',
  'B3F',
  subwayPaid,
  'platform',
  platformNames(lineLabel.tozai, ['3', '4']),
  [-56, 128, -3, 132],
  {
    tracks: [
      track(
        '3',
        'z-',
        service(lines.tozai, names('新さっぽろ方面', 'Toward Shin-Sapporo', '往新札幌')),
        platformDoors('2008-12-09'),
      ),
      track(
        '4',
        'z+',
        service(lines.tozai, names('宮の沢方面', 'Toward Miyanosawa', '往宮の沢')),
        platformDoors('2008-12-09'),
      ),
    ],
  },
);
const sakaemachi = area(
  'subway-odori-toho-platform-2',
  'B4F',
  subwayPaid,
  'platform',
  platformNames(lineLabel.toho, ['2']),
  [35, 114, 38.5, 156],
  {
    tracks: [
      track('2', 'x+', service(lines.toho, directions.sakaemachi), platformDoors('2016-12-03')),
    ],
  },
);
const fukuzumi = area(
  'subway-odori-toho-platform-1',
  'B4F',
  subwayPaid,
  'platform',
  platformNames(lineLabel.toho, ['1']),
  [45.5, 114, 49, 156],
  {
    tracks: [
      track('1', 'x-', service(lines.toho, directions.fukuzumi), platformDoors('2016-12-03')),
    ],
  },
);

/** B1: one long public concourse with paid stair heads standing in it. */
const main = area(
  'subway-odori-main-concourse',
  'B1F',
  unpaid,
  'concourse',
  label('地下1階コンコース', 'B1 concourse', '地下 1 层大厅'),
  [
    [-70, 130.5, 64, 133.5],
    [-70, 128, -54, 130.5],
    [-50, 128, -48, 130.5],
    [-38, 128, -16, 130.5],
    [-12, 128, 64, 130.5],
    [-13, 133.5, 0, 139.5],
    [13, 133.5, 18, 139.5],
  ],
);
const northArm = area(
  'subway-odori-namboku-north-lobby',
  'B1F',
  unpaid,
  'concourse',
  label('南北線 北側改札外', 'Namboku Line, outside the north gate', '南北线 北侧检票口外'),
  [
    [-36, 113, -32, 128],
    [-32, 113, -24, 117],
    [-24, 113, -18, 128],
    [-32, 124, -24, 128],
  ],
);
const southArm = area(
  'subway-odori-namboku-south-lobby',
  'B1F',
  unpaid,
  'concourse',
  label('南北線 南側改札外', 'Namboku Line, outside the south gate', '南北线 南侧检票口外'),
  [
    [-36, 133.5, -32, 148],
    [-32, 133.5, -24, 137],
    [-24, 133.5, -20, 148],
    [-32, 144, -24, 148],
  ],
);
const northEastWay = area(
  'subway-odori-nishi2-north-way',
  'B1F',
  unpaid,
  'passage',
  label('西2丁目 北側通路', 'Nishi 2-chome, north passage', '西 2 丁目 北侧通道'),
  [37, 112, 48, 128],
);
const southEastWay = area(
  'subway-odori-nishi2-south-way',
  'B1F',
  unpaid,
  'passage',
  label('西2丁目 南側通路', 'Nishi 2-chome, south passage', '西 2 丁目 南侧通道'),
  [
    [37, 133.5, 47, 158],
    [47, 144, 56, 148],
  ],
);
walk('subway-odori-main-north-arm', main, northArm);
walk('subway-odori-main-south-arm', main, southArm, null);
walk('subway-odori-main-north-east', main, northEastWay, null);
walk('subway-odori-main-south-east', main, southEastWay);

const walkway = area(
  'ekimae-dori-walkway',
  'B1F',
  unpaid,
  'passage',
  names(
    '札幌駅前通地下歩行空間（チ・カ・ホ）',
    'Sapporo Ekimae-dori Underground Walkway',
    '札幌駅前通地下歩行空間（チ・カ・ホ）',
  ),
  [-34, 103, -22, 113],
  {
    note: 'Joins Sapporo and Odori under Ekimae-dori. It is several blocks long and drawn much shorter here; its own exits are outside the model.',
  },
);
walk('ekimae-dori-walkway-north', nambokuHall, walkway, null);
walk('ekimae-dori-walkway-south', walkway, northArm, null);

const paidHall = (
  slug: string,
  floor: 'B1F' | 'B2F' | 'B3F',
  text: LocalizedNames,
  bounds: Parameters<typeof area>[5],
  note?: string,
) =>
  area(`subway-odori-${slug}`, floor, subwayPaid, 'concourse', text, bounds, note ? { note } : {});
const nambokuNorth = paidHall(
  'namboku-north-hall',
  'B1F',
  label('南北線 北側改札内', 'Namboku Line, inside the north gate', '南北线 北侧检票口内'),
  [-32, 117, -24, 124],
);
const nambokuSouth = paidHall(
  'namboku-south-hall',
  'B1F',
  label('南北線 南側改札内', 'Namboku Line, inside the south gate', '南北线 南侧检票口内'),
  [-32, 137, -24, 144],
);
const tozaiWestStairs = paidHall(
  'tozai-west-hall',
  'B1F',
  label('東西線 西改札口内', 'Tozai Line, inside the West Gate', '东西线 西检票口内'),
  [-48, 128, -38, 130.5],
);
const westLiftLobby = paidHall(
  'west-lift-hall',
  'B1F',
  label('西側エレベーター改札内', 'inside the west lift gate', '西侧电梯检票口内'),
  [-54, 128, -50, 130.5],
);
const eastLiftLobby = paidHall(
  'east-lift-hall',
  'B1F',
  label('東側エレベーター改札内', 'inside the east lift gate', '东侧电梯检票口内'),
  [-16, 128, -12, 130.5],
);
const tozaiWest = paidHall(
  'tozai-west-concourse',
  'B2F',
  label('東西線コンコース 西側', 'Tozai Line concourse, west', '东西线大厅 西侧'),
  [-56, 127.5, -35, 132],
);
const tozaiEast = paidHall(
  'tozai-east-concourse',
  'B2F',
  label('東西線コンコース 東側', 'Tozai Line concourse, east', '东西线大厅 东侧'),
  [
    [-21, 127.5, -2, 132],
    [-2, 127.5, 24, 130],
  ],
);
const tohoSouthHall = paidHall(
  'toho-south-concourse',
  'B2F',
  label('東豊線 南改札口内', 'Toho Line, inside the South Gate', '东丰线 南检票口内'),
  [
    [24, 127.5, 38, 134],
    [36, 134, 48, 143],
  ],
);
const tohoNorthHall = paidHall(
  'toho-north-concourse',
  'B3F',
  label('東豊線 北改札口内', 'Toho Line, inside the North Gate', '东丰线 北检票口内'),
  [
    [36, 116, 41, 150],
    [41, 116, 48, 126],
    [41, 138, 48, 150],
  ],
);
const landing = paidHall(
  'toho-south-landing',
  'B3F',
  label('東豊線 南側 踊り場', 'Toho Line, south landing', '东丰线 南侧 楼梯平台'),
  [36, 151, 48, 155],
  'Drawn between B2 and B4 without a floor label or a way to the rest of B3.',
);
const pocket = area(
  'subway-odori-b2-middle-lobby',
  'B2F',
  unpaid,
  'concourse',
  label('地下2階 東西線改札外', 'B2, outside the Tozai Line gates', '地下 2 层 东西线检票口外'),
  [-2, 130, 24, 134],
);
const busCenterWay = area(
  'subway-odori-bus-center-way',
  'B2F',
  unpaid,
  'passage',
  label(
    'バスセンター前駅 連絡通路',
    'passage toward Bus Center-mae Station',
    'バスセンター前站方向 连接通道',
  ),
  [38, 127.5, 68, 132],
);
const tohoLobby = area(
  'subway-odori-toho-north-lobby',
  'B3F',
  unpaid,
  'concourse',
  label('東豊線 北改札口外', 'Toho Line, outside the North Gate', '东丰线 北检票口外'),
  [41, 126, 48, 138],
);

/** Same floor inside the gates; the plan’s barrier-free route runs along B2 between the two lines. */
walk('subway-odori-asabu-tozai-west', asabu, tozaiWest);
walk('subway-odori-makomanai-tozai-east', makomanai, tozaiEast);
walk('subway-odori-tozai-toho', tozaiEast, tohoSouthHall);

const plainGate =
  'The plan prints only the word for a ticket gate here; the name describes its position.';
gate(
  'subway-odori-namboku-north-gate',
  nambokuNorth,
  northArm,
  label('南北線 北側改札', 'Namboku Line north gate', '南北线 北侧检票口'),
  [-28, 124],
  null,
  { note: plainGate },
);
gate(
  'subway-odori-namboku-south-gate',
  nambokuSouth,
  southArm,
  label('南北線 南側改札', 'Namboku Line south gate', '南北线 南侧检票口'),
  [-28, 137],
  null,
  { note: plainGate },
);
gate(
  'subway-odori-tozai-west-gate',
  tozaiWestStairs,
  main,
  label('東西線 西改札口', 'Tozai Line West Gate', '东西线 西检票口'),
  [-43, 130.5],
  null,
);
gate(
  'subway-odori-west-lift-gate',
  westLiftLobby,
  main,
  label('西側エレベーター改札', 'west lift gate', '西侧电梯检票口'),
  [-52, 130.5],
  true,
  { note: plainGate },
);
gate(
  'subway-odori-east-lift-gate',
  eastLiftLobby,
  main,
  label('東側エレベーター改札', 'east lift gate', '东侧电梯检票口'),
  [-14, 130.5],
  true,
  { note: plainGate },
);
gate(
  'subway-odori-b2-west-gate',
  tozaiEast,
  pocket,
  label('地下2階 西側改札', 'B2 west gate', '地下 2 层 西侧检票口'),
  [-2, 131],
  null,
  { note: plainGate },
);
gate(
  'subway-odori-b2-north-gate',
  tozaiEast,
  pocket,
  label('地下2階 北側改札', 'B2 north gate', '地下 2 层 北侧检票口'),
  [5, 130],
  null,
  { note: plainGate },
);
gate(
  'subway-odori-b2-east-gate',
  tohoSouthHall,
  pocket,
  label('地下2階 東側改札', 'B2 east gate', '地下 2 层 东侧检票口'),
  [24, 132],
  null,
  { note: plainGate },
);
gate(
  'subway-odori-toho-south-gate',
  tohoSouthHall,
  busCenterWay,
  label('東豊線 南改札口', 'Toho Line South Gate', '东丰线 南检票口'),
  [38, 130],
  null,
);
gate(
  'subway-odori-toho-north-gate',
  tohoNorthHall,
  tohoLobby,
  label('東豊線 北改札口', 'Toho Line North Gate', '东丰线 北检票口'),
  [41, 132],
  true,
);

/** Namboku Line: stairs only, at both ends of each platform. */
for (const [slug, hall, z, high, ja, en, zh] of [
  ['north', nambokuNorth, 113, 119, '北端', 'north end', '北端'],
  ['south', nambokuSouth, 148, 142, '南端', 'south end', '南端'],
] as const) {
  bank(
    `subway-odori-platform-2-${slug}`,
    asabu,
    hall,
    label(`南北線 2番ホーム ${ja}`, `Namboku Line Platform 2, ${en}`, `南北线 2 号站台 ${zh}`),
    [-33.2, z],
    [-30.5, high],
    ['stairs'],
  );
  bank(
    `subway-odori-platform-1-${slug}`,
    makomanai,
    hall,
    label(`南北線 1番ホーム ${ja}`, `Namboku Line Platform 1, ${en}`, `南北线 1 号站台 ${zh}`),
    [-22.8, z],
    [-25.5, high],
    ['stairs'],
  );
}

const onTozai = (n: number, side: 'west' | 'east') => {
  const [ja, zh] = side === 'west' ? ['西側', '西侧'] : ['東側', '东侧'];
  return label(
    `東西線ホーム ${ja} ${n}`,
    `Tozai Line platform, ${side} ${n}`,
    `东西线站台 ${zh} ${n}`,
  );
};
for (const [index, x] of [-48, -43, -38].entries()) {
  bank(
    `subway-odori-tozai-west-${index + 1}`,
    tozai,
    tozaiWest,
    onTozai(index + 1, 'west'),
    [x, 130],
    [x + 1.5, 129.5],
    ['stairs', 'escalator'],
  );
}
for (const [index, x] of [-19, -14.5, -5].entries()) {
  bank(
    `subway-odori-tozai-east-${index + 1}`,
    tozai,
    tozaiEast,
    onTozai(index + 1, 'east'),
    [x, 130],
    [x + 1.5, 129.5],
    ['stairs', 'escalator'],
  );
}
bank(
  'subway-odori-tozai-west-access',
  tozaiWest,
  tozaiWestStairs,
  label('東西線 西改札口', 'Tozai Line West Gate stairs', '东西线 西检票口'),
  [-45, 131.2],
  [-44, 129],
  ['stairs', 'escalator'],
);

const liftLabel = (ja: string, en: string, zh: string) =>
  label(`${ja}エレベーター`, `${en} lift`, `${zh}电梯`);
lift('subway-odori-west-lift', liftLabel('西側', 'west', '西侧'), [
  [tozai, 'B3F', [-53, 130]],
  [tozaiWest, 'B2F', [-53, 130]],
  [westLiftLobby, 'B1F', [-52, 129]],
]);
lift('subway-odori-east-lift', liftLabel('東側', 'east', '东侧'), [
  [tozai, 'B3F', [-10, 130]],
  [tozaiEast, 'B2F', [-10, 130]],
  [eastLiftLobby, 'B1F', [-14, 129]],
]);
lift(
  'subway-odori-toho-platform-1-lift',
  liftLabel('東豊線 1番ホーム', 'Toho Line Platform 1', '东丰线 1 号站台'),
  [
    [fukuzumi, 'B4F', [46.5, 141]],
    [tohoNorthHall, 'B3F', [46.5, 141]],
    [tohoSouthHall, 'B2F', [46.5, 141]],
  ],
);
lift(
  'subway-odori-toho-platform-2-lift',
  liftLabel('東豊線 2番ホーム', 'Toho Line Platform 2', '东丰线 2 号站台'),
  [
    [sakaemachi, 'B4F', [37.5, 138]],
    [tohoNorthHall, 'B3F', [37.5, 138]],
  ],
);
lift('subway-odori-b1-b2-lift', liftLabel('地下1階・地下2階', 'B1–B2', '地下 1、2 层'), [
  [busCenterWay, 'B2F', [54, 130]],
  [main, 'B1F', [54, 129.5]],
]);

const toho = (ja: string, en: string, zh: string) =>
  label(`東豊線 ${ja}`, `Toho Line, ${en}`, `东丰线 ${zh}`);
bank(
  'subway-odori-toho-b3-b2',
  tohoNorthHall,
  tohoSouthHall,
  toho('北改札内・南改札内 連絡', 'between the two gates', '南北检票口内 连接'),
  [38, 146],
  [37.5, 140],
  ['stairs', 'escalator'],
);
bank(
  'subway-odori-toho-landing-b2',
  landing,
  tohoSouthHall,
  toho('南側 上段', 'south, upper flight', '南侧 上段'),
  [42, 153],
  [41, 141.5],
  ['stairs', 'escalator'],
);
for (const [slug, low, high, from, ja, en, zh, lower] of [
  [
    '2-south',
    [37, 154.5],
    [38, 153],
    landing,
    '2番ホーム 南端',
    'Platform 2, south end',
    '2 号站台 南端',
    sakaemachi,
  ],
  [
    '1-south',
    [47, 154.5],
    [46, 153],
    landing,
    '1番ホーム 南端',
    'Platform 1, south end',
    '1 号站台 南端',
    fukuzumi,
  ],
  [
    '2-middle-1',
    [36.5, 147],
    [38, 143],
    tohoNorthHall,
    '2番ホーム 中央 1',
    'Platform 2, middle 1',
    '2 号站台 中央 1',
    sakaemachi,
  ],
  [
    '2-middle-2',
    [36.5, 134],
    [38, 130],
    tohoNorthHall,
    '2番ホーム 中央 2',
    'Platform 2, middle 2',
    '2 号站台 中央 2',
    sakaemachi,
  ],
  [
    '1-middle',
    [47.5, 147],
    [45, 145],
    tohoNorthHall,
    '1番ホーム 中央',
    'Platform 1, middle',
    '1 号站台 中央',
    fukuzumi,
  ],
  [
    '1-north',
    [47.5, 118],
    [46.5, 121],
    tohoNorthHall,
    '1番ホーム 北端',
    'Platform 1, north end',
    '1 号站台 北端',
    fukuzumi,
  ],
] as const) {
  bank(`subway-odori-toho-${slug}`, lower, from, toho(ja, en, zh), low, high, [
    'stairs',
    'escalator',
  ]);
}
bank(
  'subway-odori-toho-2-north',
  sakaemachi,
  tohoNorthHall,
  toho('2番ホーム 北端', 'Platform 2, north end', '2 号站台 北端'),
  [36.5, 118],
  [38, 121],
  ['stairs'],
);

/** Ways between B1 and the lower public floors. */
const down = (ja: string, en: string, zh: string) =>
  label(`地下1階 ${ja}`, `B1 stairs, ${en}`, `地下 1 层 ${zh}`);
for (const [slug, from, low, high, flights, ja, en, zh] of [
  [
    '18',
    pocket,
    [10, 133],
    [13, 131.5],
    ['stairs', 'escalator'],
    '18番出入口側',
    'near Exit 18',
    '18 号出入口侧',
  ],
  [
    '20',
    pocket,
    [18, 133],
    [25, 131.5],
    ['stairs'],
    '20番出入口側',
    'near Exit 20',
    '20 号出入口侧',
  ],
  [
    '23-west',
    busCenterWay,
    [40, 131],
    [33, 129.5],
    ['stairs', 'escalator'],
    '23番出入口側 1',
    'near Exit 23, first',
    '23 号出入口侧 1',
  ],
  [
    '23-east',
    busCenterWay,
    [43, 128.6],
    [39.5, 129.5],
    ['stairs'],
    '23番出入口側 2',
    'near Exit 23, second',
    '23 号出入口侧 2',
  ],
  [
    '27-west',
    busCenterWay,
    [59, 130],
    [59, 131.5],
    ['stairs', 'escalator'],
    '27番出入口側 1',
    'near Exit 27, first',
    '27 号出入口侧 1',
  ],
  [
    '27-east',
    busCenterWay,
    [64, 130],
    [62.5, 131.5],
    ['stairs'],
    '27番出入口側 2',
    'near Exit 27, second',
    '27 号出入口侧 2',
  ],
] as const) {
  bank(`subway-odori-b1-b2-${slug}`, from, main, down(ja, en, zh), low, high, flights);
}
for (const [slug, low, high, ja, en, zh] of [
  ['24', [44, 134.5], [47, 131.5], '24番出入口側', 'near Exit 24', '24 号出入口侧'],
  ['26', [46, 131], [56.5, 131.5], '26番出入口側', 'near Exit 26', '26 号出入口侧'],
] as const) {
  bank(`subway-odori-b1-b3-${slug}`, tohoLobby, main, down(ja, en, zh), low, high, [
    'stairs',
    'escalator',
  ]);
}

const exitName = (number: string) =>
  names(`大通 ${number}番出入口`, `Odori Exit ${number}`, `大通 ${number} 号出入口`);
const street = ['B1F', '1F'] as const;
/** Longer pavements, drawn for the same reason and with the same gaps as at Sapporo. */
const pavements: Record<string, Bounds> = {
  '1': [-75.4, 127.5, -70.6, 133.5],
  '2': [-66, 122, -50, 125],
  '5': [-44.4, 109, -39.6, 125],
  '6': [-14.4, 113.5, -9.6, 120],
  '10': [-44.4, 130, -39.6, 143],
  '16': [-4.5, 122, 8.4, 125],
  '23': [30.6, 136.5, 40, 139.5],
  '24': [45.5, 136.5, 53.4, 139.5],
  '27': [59.6, 122, 64.4, 131],
  '31': [51.6, 113.5, 56.4, 119.5],
  '34': [50.6, 152, 55.4, 157.5],
};
for (const [number, below, at, low] of [
  ['1', main, [-73, 132], [-68, 132]],
  ['2', main, [-57, 123.5], [-57, 129.2]],
  ['5', northArm, [-42, 121], [-34, 121]],
  ['6', northArm, [-12, 115], [-20, 115]],
  ['10', southArm, [-42, 140], [-34, 140]],
  ['12', southArm, [-15, 145], [-21, 145]],
  ['13', southArm, [-15, 136], [-21, 136]],
  ['15', main, [4.5, 138], [4.5, 132.5]],
  ['16', main, [6, 123.5], [6, 129]],
  ['17', main, [10, 138], [10, 132.7]],
  ['19', main, [21, 138], [21, 132.5]],
  ['20', main, [27, 138], [28, 132.5]],
  ['23', main, [33, 138], [34, 132.5]],
  ['24', main, [51, 138], [51, 132.5]],
  ['26', main, [57, 138], [55, 132.8]],
  ['27', main, [62, 123.5], [62, 129]],
  ['32', southEastWay, [53, 142], [46, 142]],
  ['33', southEastWay, [31, 142], [38, 142]],
  ['34', southEastWay, [53, 156], [46, 155]],
  ['35', southEastWay, [31, 149], [38, 149]],
  ['36', southEastWay, [31, 156], [38, 156]],
] as const) {
  exit(
    `subway-odori-exit-${number}`,
    below,
    street,
    exitName(number),
    at,
    { at: low },
    undefined,
    pavements[number],
  );
}
exit(
  'subway-odori-exit-31',
  northEastWay,
  street,
  exitName('31'),
  [54, 115],
  {
    at: [47, 115],
    flights: ['stairs', 'escalator'],
  },
  undefined,
  pavements['31'],
);
exit('subway-odori-exit-14', main, street, exitName('14'), [-9, 137.5], { at: [-11.5, 134.5] }, {});
exit('subway-odori-exit-14b', main, street, exitName('14B'), [-3, 137.5], null, {});
exit(
  'subway-odori-exit-37',
  southEastWay,
  street,
  exitName('37'),
  [53, 146],
  { at: [48, 146] },
  {},
);

const parkLift = (ja: string, en: string, zh: string) =>
  label(`${ja} 地上エレベーター`, `street lift ${en}`, `${zh} 地面电梯`);
exit(
  'subway-odori-park-west',
  northArm,
  street,
  parkLift('8番出入口付近', 'near Exit 8', '8 号出入口附近'),
  [-21, 122],
  null,
  { note: 'Wikipedia places it in Odori Park, Nishi 3-chome.' },
);

/** Two lifts reach the street from below B1. */
const exit18 = exit('subway-odori-exit-18', main, street, exitName('18'), [15.5, 138], {
  at: [14, 135],
});
lift('subway-odori-exit-18-lift', exitName('18'), [
  [pocket, 'B2F', [14.5, 132]],
  [main, 'B1F', [17, 138]],
  [exit18, '1F', [17, 138]],
]);
const parkEast = area(
  'subway-odori-park-east-street',
  '1F',
  unpaid,
  'passage',
  parkLift('30番出入口付近', 'near Exit 30', '30 号出入口附近'),
  [43, 122.5, 48, 125.5],
);
subwayOdori.entrance(
  'subway-odori-park-east',
  parkEast,
  label('30番出入口付近 地上', 'street near Exit 30', '30 号出入口附近 地面'),
  [44.5, 124],
);
lift(
  'subway-odori-park-east-lift',
  label(
    '東豊線 北改札口 地上エレベーター',
    'Toho Line North Gate street lift',
    '东丰线 北检票口 地面电梯',
  ),
  [
    [tohoLobby, 'B3F', [46.5, 127.5]],
    [northEastWay, 'B1F', [46.5, 124]],
    [parkEast, '1F', [46.5, 124]],
  ],
);
