import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { kintetsuEastHall, kintetsuFront } from './kintetsu.ts';
import {
  exit11Passage,
  frontConcourse,
  gateWalk,
  hirokojiStreet,
  kintetsuCorridor,
  kintetsuLobby,
  meiekiStreet,
  meitetsuWestStreet,
} from './public.ts';
import { kintetsuMap, lines, meitetsuMap, sector, paid as zoneOf } from './sources.ts';

export const meitetsu = sector([meitetsuMap.id]);
const { area, bank, entrance, gate, lift, walk } = meitetsu;
const paid = zoneOf('meitetsu');

const prefix = names('名鉄', 'Meitetsu', '名铁');
const service = (ja: string, en: string, zh: string) => [
  { railLineId: lines.meitetsu, towards: names(ja, en, zh) },
];

const platform1 = area(
  'meitetsu-platform-1',
  'B1F',
  paid,
  'platform',
  platformNames(prefix, ['1']),
  [28, -30, 98, -26.5],
  {
    tracks: [
      track(
        '1',
        'z-',
        service(
          '名鉄岐阜・津島・犬山方面',
          'Toward Meitetsu Gifu, Tsushima and Inuyama',
          '往名铁岐阜、津岛、犬山',
        ),
      ),
    ],
  },
);
const platform23 = area(
  'meitetsu-platform-2-3',
  'B1F',
  paid,
  'platform',
  platformNames(prefix, ['2', '3']),
  [28, -37, 98, -33],
  {
    tracks: [
      track(
        '2',
        'z+',
        service(
          '特別車のりば（下り）',
          'First-class cars, Gifu and Inuyama direction',
          '特别车乘车处（下行）',
        ),
      ),
      track(
        '3',
        'z-',
        service(
          '特別車のりば（上り）',
          'First-class cars, Toyohashi and airport direction',
          '特别车乘车处（上行）',
        ),
      ),
    ],
    note: 'The middle platform: everyone gets off here, and holders of first-class tickets board here.',
  },
);
const platform4 = area(
  'meitetsu-platform-4',
  'B1F',
  paid,
  'platform',
  platformNames(prefix, ['4']),
  [28, -43.5, 98, -40],
  {
    tracks: [
      track(
        '4',
        'z+',
        service(
          '東岡崎・豊橋・碧南・豊田市・西尾・中部国際空港・河和・内海方面',
          'Toward Higashi-Okazaki, Toyohashi, Hekinan, Toyotashi, Nishio, Central Japan Airport, Kowa and Utsumi',
          '往东冈崎、丰桥、碧南、丰田市、西尾、中部国际机场、河和、内海',
        ),
      ),
    ],
  },
);

const hall = area(
  'meitetsu-hall',
  'M1F',
  paid,
  'concourse',
  names('名鉄 中央コンコース', 'Meitetsu central concourse', '名铁 中央大厅'),
  [
    [56, -38, 82, -27],
    [77, -43.5, 82, -38],
  ],
  { note: 'The part inside the West Gate is higher: steps, with a ramp beside them.' },
);
const entryHall = area(
  'meitetsu-entry-hall',
  'M1F',
  paid,
  'concourse',
  names(
    '名鉄 中央改札口（入口専用）内',
    'Meitetsu Central Gate (entry only) hall',
    '名铁 中央检票口（仅入口）内',
  ),
  [66, -43.5, 76, -38],
);
const northHall = area(
  'meitetsu-north-hall',
  'M1F',
  paid,
  'concourse',
  names('名鉄 北改札口内', 'Meitetsu North Gate hall', '名铁 北检票口内'),
  [17, -44, 24, -27],
);
const westFront = area(
  'meitetsu-west-front',
  'M1F',
  'unpaid',
  'concourse',
  names('名鉄 西改札口外', 'Meitetsu West Gate lobby', '名铁 西检票口外'),
  [48, -32, 56, -27],
);
const exitFront = area(
  'meitetsu-exit-front',
  'M1F',
  'unpaid',
  'concourse',
  names(
    '名鉄 中央改札口（出口専用）外',
    'Meitetsu Central Gate (exit only) lobby',
    '名铁 中央检票口（仅出口）外',
  ),
  [48, -43.5, 56, -33],
);
const southFront = area(
  'meitetsu-south-front',
  'M1F',
  'unpaid',
  'concourse',
  names('名鉄 南改札口外', 'Meitetsu South Gate lobby', '名铁 南检票口外'),
  [82, -43.5, 90, -27],
);
const lobby = area(
  'meitetsu-lobby',
  'M1F',
  'unpaid',
  'concourse',
  names(
    '名鉄 中央改札口（入口専用）外',
    'Meitetsu Central Gate (entry only) lobby',
    '名铁 中央检票口（仅入口）外',
  ),
  [48, -50, 92, -43.5],
);
const northFront = area(
  'meitetsu-north-front',
  'M1F',
  'unpaid',
  'concourse',
  names('名鉄 北改札口外', 'Meitetsu North Gate lobby', '名铁 北检票口外'),
  [24, -46, 34, -26],
);
const eastFront = area(
  'meitetsu-east-front',
  'B1F',
  'unpaid',
  'concourse',
  names('名鉄 東改札口外', 'Meitetsu East Gate lobby', '名铁 东检票口外'),
  [62, -49, 74, -43.5],
);

walk(
  'meitetsu-entry-hall-hall',
  entryHall,
  hall,
  false,
  'Steps and an escalator climb from the entry hall to the central concourse.',
);
walk('meitetsu-lobby-south-front', lobby, southFront, false, 'Two flights of steps.');
walk('meitetsu-lobby-exit-front', lobby, exitFront, false, 'Two flights of steps.');

gate(
  'meitetsu-west-gate',
  hall,
  westFront,
  names('名鉄 西改札口', 'Meitetsu West Gate', '名铁 西检票口'),
  [56, -29.5],
  true,
);
gate(
  'meitetsu-south-gate',
  hall,
  southFront,
  names('名鉄 南改札口', 'Meitetsu South Gate', '名铁 南检票口'),
  [82, -33],
  null,
);
gate(
  'meitetsu-central-exit-gate',
  hall,
  exitFront,
  names(
    '名鉄 中央改札口（出口専用）',
    'Meitetsu Central Gate (exit only)',
    '名铁 中央检票口（仅出口）',
  ),
  [56, -35.5],
  null,
  { oneWay: true },
);
gate(
  'meitetsu-central-entry-gate',
  lobby,
  entryHall,
  names(
    '名鉄 中央改札口（入口専用）',
    'Meitetsu Central Gate (entry only)',
    '名铁 中央检票口（仅入口）',
  ),
  [71, -43.5],
  null,
  { oneWay: true },
);
gate(
  'meitetsu-north-gate',
  northHall,
  northFront,
  names('名鉄 北改札口', 'Meitetsu North Gate', '名铁 北检票口'),
  [24, -36],
  null,
);
gate(
  'meitetsu-east-gate',
  eastFront,
  platform4,
  names('名鉄 東改札口（入口専用）', 'Meitetsu East Gate (entry only)', '名铁 东检票口（仅入口）'),
  [70, -43.5],
  null,
  { oneWay: true },
);

const flight = (ja: string, en: string, zh: string) =>
  names(`名鉄 ${ja}`, `Meitetsu ${en}`, `名铁 ${zh}`);
lift('meitetsu-1-lift', flight('1番線', 'track 1', '1 号站台'), [
  [platform1, 'B1F', [59.5, -28.2]],
  [hall, 'M1F', [59.5, -28.2]],
]);
lift('meitetsu-2-3-lift', flight('2・3番線', 'tracks 2 and 3', '2、3 号站台'), [
  [platform23, 'B1F', [65, -35]],
  [hall, 'M1F', [65, -35]],
]);
lift('meitetsu-4-lift', flight('4番線', 'track 4', '4 号站台'), [
  [platform4, 'B1F', [79.5, -41.7]],
  [hall, 'M1F', [79.5, -41.7]],
]);
bank(
  'meitetsu-1-central',
  platform1,
  hall,
  flight('1番線 中央', 'track 1, central', '1 号站台 中央'),
  [85, -28.2],
  [80, -28.2],
  [{ kind: 'stairs', note: 'Two flights, B and C on the operator’s plan, meet at one landing.' }],
);
bank(
  'meitetsu-2-3-south',
  platform23,
  hall,
  flight('2・3番線 南寄り', 'tracks 2 and 3, south', '2、3 号站台 南侧'),
  [70, -35],
  [74.5, -35],
  ['stairs', 'escalator'],
);
bank(
  'meitetsu-2-3-north',
  platform23,
  hall,
  flight('2・3番線 北寄り', 'tracks 2 and 3, north', '2、3 号站台 北侧'),
  [53, -35],
  [58, -35],
  ['stairs', 'escalator'],
);
bank(
  'meitetsu-4-central',
  platform4,
  entryHall,
  flight('4番線 中央改札口側', 'track 4, Central Gate side', '4 号站台 中央检票口侧'),
  [62.5, -41.7],
  [67.5, -41.7],
  ['stairs'],
);
for (const [id, platform, z, ja, en, zh] of [
  ['1', platform1, -28.2, '1番線 北改札口側', 'track 1, North Gate side', '1 号站台 北检票口侧'],
  [
    '2-3',
    platform23,
    -35,
    '2・3番線 北改札口側',
    'tracks 2 and 3, North Gate side',
    '2、3 号站台 北检票口侧',
  ],
  ['4', platform4, -41.7, '4番線 北改札口側', 'track 4, North Gate side', '4 号站台 北检票口侧'],
] as const) {
  bank(
    `meitetsu-${id}-north-gate`,
    platform,
    northHall,
    flight(ja, en, zh),
    [29.5, z],
    [22.5, z],
    ['stairs'],
  );
}

/** Ways out of the gate floor. */
lift('meitetsu-west-lift', flight('西改札口外', 'West Gate', '西检票口外'), [
  [westFront, 'M1F', [50, -30.5]],
  [hirokojiStreet, '1F', [50, -30.5]],
]);
bank(
  'meitetsu-west-street-access',
  westFront,
  hirokojiStreet,
  flight('西改札口 1階方面', 'West Gate, way up to 1F', '西检票口 往 1 层'),
  [54.5, -30.8],
  [58.5, -30.8],
  ['stairs', 'escalator'],
);
bank(
  'meitetsu-exit-street-access',
  exitFront,
  hirokojiStreet,
  flight(
    '中央改札口（出口専用） 1階方面',
    'Central Gate (exit only), way up to 1F',
    '中央检票口（仅出口） 往 1 层',
  ),
  [50, -36],
  [55, -36],
  ['stairs'],
);
bank(
  'meitetsu-south-street-access',
  southFront,
  meitetsuWestStreet,
  flight(
    '南改札口 名鉄バスセンター・JR線方面',
    'South Gate, way to the bus centre and JR',
    '南检票口 往名铁巴士中心、JR',
  ),
  [87, -30],
  [82, -30],
  ['stairs'],
);
bank(
  'meitetsu-lobby-meieki-access',
  lobby,
  meiekiStreet,
  flight('中央改札口 名駅通り方面', 'Central Gate, way to Meieki-dori', '中央检票口 往名駅通り'),
  [72, -48.5],
  [72, -54],
  ['stairs', 'escalator'],
);
entrance(
  'meitetsu-meieki-exit',
  meiekiStreet,
  flight('名駅通り側出入口', 'Meieki-dori Entrance', '名駅通り侧出入口'),
  [66, -55],
);
bank(
  'meitetsu-east-gate-access',
  eastFront,
  lobby,
  flight('東改札口方面', 'way to the East Gate', '往东检票口'),
  [63.5, -47],
  [58, -47],
  ['stairs'],
);
bank(
  'meitetsu-lobby-gate-walk-access',
  gateWalk,
  lobby,
  flight(
    '中央改札口 地下鉄・JR線方面',
    'Central Gate, way to the subway and JR',
    '中央检票口 往地铁、JR',
  ),
  [44.5, -53],
  [49.5, -48],
  ['stairs'],
);
bank(
  'meitetsu-north-jr-access',
  northFront,
  frontConcourse,
  flight('北改札口 JR線方面', 'North Gate, way to JR', '北检票口 往 JR'),
  [25.2, -28],
  [25.2, -23.5],
  ['stairs'],
);
bank(
  'meitetsu-north-meieki-access',
  northFront,
  meiekiStreet,
  flight('北改札口 名駅通り方面', 'North Gate, way to Meieki-dori', '北检票口 往名駅通り'),
  [32.5, -45],
  [32.5, -53.5],
  ['stairs'],
);
bank(
  'meitetsu-north-sakuradori-access',
  exit11Passage,
  northFront,
  flight('北改札口 桜通線方面', 'North Gate, way to the Sakuradori Line', '北检票口 往樱通线'),
  [20.8, -44],
  [25.2, -41],
  ['stairs'],
);
bank(
  'meitetsu-north-higashiyama-access',
  gateWalk,
  northFront,
  flight('北改札口 東山線方面', 'North Gate, way to the Higashiyama Line', '北检票口 往东山线'),
  [28.5, -52.5],
  [28.5, -45],
  ['stairs'],
);

/** Where the two private railways meet. Both draw each of these ways on their own plan. */
export const privateTransfer = sector([meitetsuMap.id, kintetsuMap.id]);
privateTransfer.gate(
  'meitetsu-kintetsu-transfer-gate',
  platform1,
  kintetsuEastHall,
  names('名鉄・近鉄 連絡改札口', 'Meitetsu–Kintetsu Transfer Gate', '名铁–近铁换乘检票口'),
  [63, -26.5],
  null,
  {
    gateKind: 'transfer',
    note: 'Meitetsu calls it 近鉄線のりかえ口, Kintetsu 名鉄線連絡改札口. Neither plan draws steps here or marks the gate step-free.',
  },
);
privateTransfer.bank(
  'meitetsu-west-kintetsu-access',
  kintetsuLobby,
  westFront,
  names(
    '名鉄 西改札口・近鉄 地下改札口間',
    'Meitetsu West Gate–Kintetsu Underground Gate',
    '名铁 西检票口–近铁 地下检票口',
  ),
  [53, -22.5],
  [53, -28],
  ['stairs'],
);
privateTransfer.bank(
  'meitetsu-north-kintetsu-access',
  kintetsuCorridor,
  northFront,
  names(
    '名鉄 北改札口・近鉄 地下通路間',
    'Meitetsu North Gate–Kintetsu passage',
    '名铁 北检票口–近铁 地下通道',
  ),
  [37.5, -24.8],
  [32.8, -28],
  [
    {
      kind: 'stairs',
      note: 'Kintetsu draws these stairs toward the Higashiyama Line; Meitetsu marks the way toward Kintetsu from the same hall.',
    },
    'escalator',
  ],
);
const southWay = privateTransfer.area(
  'meitetsu-kintetsu-passage',
  'M1F',
  'unpaid',
  'passage',
  names(
    '名鉄・近鉄 正面改札口間の通路',
    'Way between Meitetsu and the Kintetsu Front Gate',
    '名铁–近铁正面检票口通道',
  ),
  [92, -50, 98, -27],
);
privateTransfer.walk(
  'meitetsu-lobby-kintetsu-passage',
  lobby,
  southWay,
  false,
  'Steps on both plans.',
);
privateTransfer.walk('kintetsu-front-meitetsu-passage', southWay, kintetsuFront, null);
