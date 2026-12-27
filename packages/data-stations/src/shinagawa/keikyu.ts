import type { StationHubDataset, StationLevel } from '@senkiro/contracts';
import { names, type Point, platformNames, track } from '../hub-kit/hub-builder.ts';
import { mainConcourse } from './jr-east.ts';
import { takanawaHall } from './public.ts';
import { doors, line, operator, service, station } from './registry.ts';
import {
  accessGuide,
  consulted,
  createShinagawaBuilder,
  jrMap,
  officialLink,
  operatorId,
  paid,
  source,
  stationId,
  wikipedia,
} from './sources.ts';

/**
 * Everything about Keikyu stands in this file: floors, records, places, links, sources and open
 * questions. Keikyu is moving the station down to street level with two platforms and four tracks about
 * 100 m further north (planned for fiscal 2030). When that opens, write a new version of this file with
 * the same exports; the rest of the hub only gives it the JR concourse and the Takanawa hall to join.
 */
const owner = 'keikyu';
const zone = paid(owner);

const terms = consulted('https://www.keikyu.co.jp/website-guide.html');
export const keikyuMap = source(
  'keikyu-map',
  '京浜急行電鉄',
  '品川駅（KK01） 駅構内図・駅設備',
  'https://www.keikyu.co.jp/ride/kakueki/KK01.html',
  'Tracks 1–3 with their directions, the Takanawa gate, the JR transfer gate on platform 1, the footbridge, stairs, escalators and lifts, and the step-free route. The plan is dated 26 February 2026 and prints no floor label.',
  terms,
  '2026-02-26',
);
export const keikyuTrackSwitch = source(
  'keikyu-track-switch',
  '京浜急行電鉄',
  '泉岳寺駅～品川駅間仮下り線切替工事のお知らせ',
  'https://www.keikyu.co.jp/report/2026/report2026082601.html',
  'The down line between Sengakuji and Shinagawa moves to a temporary track after the last train on 12 September 2026. Keikyu states that passenger routes at Shinagawa Station are not affected and that the timetable stays as it is.',
  terms,
  '2026-08-26',
);
export const keikyuWorks = source(
  'keikyu-works',
  '京浜急行電鉄',
  '連続立体交差事業（泉岳寺駅～新馬場駅間） 工事の進捗状況',
  'https://www.keikyu.co.jp/shinagawarittaikousa/progress.html',
  'Photographs by quarter. September 2026: the switch to the temporary down line, and a temporary Shinagawa station building going up. December 2026: the old down line being cleared and the down platform being made temporary.',
  terms,
  '2026-12',
);
export const keikyuInvestment = source(
  'keikyu-investment-2026',
  '京浜急行電鉄',
  '2026年度 鉄道事業設備投資計画',
  'https://digitalpr.jp/r/134357',
  'States that Shinagawa Station has fixed platform fences, and that it will become a street-level station with two platforms and four tracks. Read in the press release service; Keikyu carries the same notice.',
  terms,
  '2026-05-11',
);

type KeikyuFloor = '1F' | '2F' | 'keikyu-platform' | 'keikyu-bridge';
const { entity, levelId, sector } = createShinagawaBuilder<KeikyuFloor>();

/**
 * Half floors above 2F. JR East draws steps and a lift going up from 2F to the transfer gate, so the
 * platforms stand higher than 2F; by how much is not published. A fractional ordinal makes the viewer
 * show the names below instead of a floor number, because no operator prints one.
 */
const levels: StationLevel[] = [
  {
    floor: 'keikyu-platform',
    ordinal: 1.5,
    text: 'KK',
    label: names('京急ホーム', 'Keikyu platforms', '京急站台'),
    note: 'Elevated Keikyu platforms and the JR transfer gate. Printed floor label: null. JR East draws steps going up from its 2F concourse to the gate, so the model places them half a floor above 2F. The position is schematic.',
  },
  {
    floor: 'keikyu-bridge',
    ordinal: 2.5,
    text: 'KK bridge',
    label: names('京急跨線橋', 'Keikyu footbridge', '京急天桥'),
    note: 'Footbridge between the two Keikyu platforms. Printed floor label: null. Keikyu draws stairs going up to it from both platforms. The position is schematic.',
  },
].map(({ floor, ordinal, text, label, note }) => ({
  ...entity(levelId(floor as KeikyuFloor), label, [keikyuMap.id, jrMap.id]),
  complexId: mainConcourse.complexId,
  label: text,
  ordinal,
  elevation: ordinal * 4,
  elevationNote: `${note} Schematic elevation in model units.`,
  stationId: stationId(owner),
  operatorId: operatorId(owner),
}));

const railLine = line(
  'keikyu-main',
  owner,
  names('京急本線', 'Keikyu Main Line', '京急本线'),
  '#e8334a',
  'KK',
  'private',
  keikyuMap.id,
);

const keikyuSector = sector([keikyuMap.id]);
const { area, bank, gate } = keikyuSector;
const transferSector = sector([keikyuMap.id, jrMap.id]);

const main = (ja: string, en: string, zh: string) => [service('keikyu-main', names(ja, en, zh))];
const fence = doors(
  'none',
  null,
  [keikyuInvestment.id],
  'Keikyu states that the station has fixed platform fences.',
);
const prefix = names('京急線', 'Keikyu Line', '京急线');

export const keikyuPlatform1 = area(
  'keikyu-platform-1',
  'keikyu-platform',
  zone,
  'platform',
  platformNames(prefix, ['1']),
  [-38, -12, 8, -8],
  {
    tracks: [
      track(
        '1',
        'z-',
        main(
          '羽田空港・横浜・三浦海岸方面',
          'Toward Haneda Airport, Yokohama and Miurakaigan',
          '往羽田机场、横滨、三浦海岸',
        ),
        fence,
      ),
    ],
  },
);
export const keikyuPlatform23 = area(
  'keikyu-platform-2-3',
  'keikyu-platform',
  zone,
  'platform',
  platformNames(prefix, ['2', '3']),
  [-38, -26, 8, -20],
  {
    tracks: [
      track(
        '2',
        'z+',
        main(
          '新橋・日本橋・成田空港方面',
          'Toward Shimbashi, Nihombashi and Narita Airport',
          '往新桥、日本桥、成田机场',
        ),
        fence,
      ),
      {
        ...track(
          '3',
          'z-',
          main('横浜・横須賀中央方面', 'Toward Yokohama and Yokosuka-Chuo', '往横滨、横须贺中央'),
          fence,
        ),
        terminus: {
          end: 'x+',
          sourceIds: [keikyuMap.id, wikipedia.id],
          note: 'Closed at the Sengakuji end. The buffer is schematic.',
        },
      },
    ],
    note: 'Track 3 ends here on the Sengakuji (north) side; track 2 runs through. Evening Wing trains board at track 3.',
  },
);
const gateHall = area(
  'keikyu-takanawa-hall',
  '1F',
  zone,
  'concourse',
  names('京急線 高輪口改札内', 'Keikyu Takanawa Gate hall', '京急线 高轮口检票口内'),
  [-22, -30, 2, -9],
);
const bridge = area(
  'keikyu-footbridge',
  'keikyu-bridge',
  zone,
  'passage',
  names('京急線 跨線橋', 'Keikyu footbridge', '京急线 天桥'),
  [-27, -26, -21.8, -8],
);

gate(
  'keikyu-takanawa-gate',
  gateHall,
  takanawaHall,
  names('京急線 高輪口改札', 'Keikyu Takanawa Gate', '京急线 高轮口检票口'),
  [2, -22],
  true,
);

const at = (ja: string, en: string, zh: string) =>
  names(`京急線 ${ja}`, `Keikyu ${en}`, `京急线 ${zh}`);
const both = ['stairs', 'escalator'] as const;
type Hall = typeof gateHall;
const vertical: [
  string,
  Hall,
  Hall,
  ReturnType<typeof names>,
  Point,
  Point,
  readonly ('stairs' | 'escalator' | 'elevator')[],
][] = [
  [
    'keikyu-1-lift',
    gateHall,
    keikyuPlatform1,
    at('1番線・高輪口間', 'Track 1 to Takanawa Gate, lift side', '1 号站台与高轮口之间（电梯）'),
    [1, -10],
    [1, -10],
    ['elevator'],
  ],
  [
    'keikyu-1-stairs',
    gateHall,
    keikyuPlatform1,
    at('1番線・高輪口間 階段側', 'Track 1 to Takanawa Gate', '1 号站台与高轮口之间'),
    [-3.8, -10],
    [-9.4, -10],
    both,
  ],
  [
    'keikyu-2-3-lift',
    gateHall,
    keikyuPlatform23,
    at(
      '2・3番線・高輪口間',
      'Tracks 2 and 3 to Takanawa Gate, lift side',
      '2·3 号站台与高轮口之间（电梯）',
    ),
    [-7, -21.4],
    [-7, -21.4],
    ['elevator'],
  ],
  [
    'keikyu-2-3-stairs',
    gateHall,
    keikyuPlatform23,
    at('2・3番線・高輪口間 階段側', 'Tracks 2 and 3 to Takanawa Gate', '2·3 号站台与高轮口之间'),
    [-2, -24.8],
    [-9.6, -24.8],
    both,
  ],
  [
    'keikyu-bridge-1',
    keikyuPlatform1,
    bridge,
    at('跨線橋・1番線間', 'footbridge to Track 1', '天桥与 1 号站台之间'),
    [-17, -10],
    [-22.6, -10],
    both,
  ],
  [
    'keikyu-bridge-2-3-north',
    keikyuPlatform23,
    bridge,
    at(
      '跨線橋・2・3番線間 泉岳寺寄り',
      'footbridge to Tracks 2 and 3, Sengakuji side',
      '天桥与 2·3 号站台之间 泉岳寺侧',
    ),
    [-17, -23],
    [-22.6, -23],
    both,
  ],
  [
    'keikyu-bridge-2-3-south',
    keikyuPlatform23,
    bridge,
    at(
      '跨線橋・2・3番線間 横浜寄り',
      'footbridge to Tracks 2 and 3, Yokohama side',
      '天桥与 2·3 号站台之间 横滨侧',
    ),
    [-31.8, -23],
    [-26.2, -23],
    both,
  ],
];
for (const [slug, low, high, label, from, to, kinds] of vertical) {
  bank(
    slug,
    low,
    high,
    label,
    from,
    to,
    slug === 'keikyu-2-3-stairs'
      ? kinds.map((kind) => ({ kind, note: 'Two flights with a landing between them.' }))
      : kinds,
  );
}

/** JR paid area at the top of the steps. It shares the height of the Keikyu platforms, not of 2F. */
const transferLanding = transferSector.area(
  'jr-east-keikyu-transfer-landing',
  'keikyu-platform',
  paid('jr-east'),
  'concourse',
  names(
    'JR 京急線のりかえ専用改札前',
    'JR landing at the Keikyu transfer gate',
    'JR 京急换乘检票口前',
  ),
  [-15, -8, -7.5, -1.2],
);
const transferSteps = names(
  'JR 京急線のりかえ専用改札 階段側',
  'JR to the Keikyu transfer gate',
  'JR 与京急换乘检票口之间',
);
transferSector.bank(
  'jr-east-keikyu-transfer-stairs',
  mainConcourse,
  transferLanding,
  transferSteps,
  [-12.8, -1.8],
  [-12.8, -5.6],
  ['stairs'],
);
transferSector.bank(
  'jr-east-keikyu-transfer-lift',
  mainConcourse,
  transferLanding,
  names(
    'JR 京急線のりかえ専用改札 エレベーター側',
    'JR to the Keikyu transfer gate, lift side',
    'JR 与京急换乘检票口之间（电梯）',
  ),
  [-9.2, -2],
  [-9.2, -2],
  ['elevator'],
);
transferSector.gate(
  'keikyu-jr-transfer-gate',
  transferLanding,
  keikyuPlatform1,
  names(
    '京急線のりかえ専用改札（JR連絡口）',
    'Transfer to Keikyu Line (JR transfer gate)',
    '京急线换乘专用检票口（JR 联络口）',
  ),
  [-11, -8],
  true,
  {
    gateKind: 'transfer',
    note: 'Two rows of gates on either side of a machine room, both straight onto platform 1.',
  },
);

/** The one drawn way through a third company here: from the Shinkansen over the JR concourse. */
const paidAreaWays: NonNullable<StationHubDataset['paidAreaWays']> = [
  {
    fareZone: paid('jr-east'),
    gateIds: [
      'sk:link:shinagawa:jr-central-south-transfer-gate',
      'sk:link:shinagawa:keikyu-jr-transfer-gate',
    ],
    sourceIds: [jrMap.id],
    note: 'JR East draws one step-free line from the Shinkansen South Transfer Gate to the Keikyu transfer gate. Which tickets the two gates accept in a row was not checked. The way outside has no more gates, so the router takes that one.',
  },
];

export const keikyu = {
  sectors: [keikyuSector, transferSector],
  levels,
  paidAreaWays,
  lines: [railLine],
  operator: operator(
    owner,
    names('京浜急行電鉄', 'Keikyu Railway', '京滨急行电铁'),
    'private',
    '#e8334a',
    keikyuMap.id,
  ),
  station: station(
    owner,
    names('品川駅（京急）', 'Shinagawa Station (Keikyu)', '品川站（京急）'),
    '004101',
    [139.73799, 35.62774],
    'KK01',
    [railLine],
    [keikyuMap.id],
  ),
  sources: [keikyuMap, keikyuTrackSwitch, keikyuWorks, keikyuInvestment],
  externalLinks: [
    officialLink(
      owner,
      keikyuMap,
      'official_floor_map',
      names('京急 品川駅 構内図', 'Keikyu Shinagawa Station map', '京急 品川站站内图'),
    ),
  ],
  unconfirmed: [
    {
      subject: '京急線の階表記と高さ',
      reason:
        'Keikyu prints no floor label and no operator gives a height. The label is recorded as null in the floor notes. JR East draws steps and a lift going up from 2F to the transfer gate, so the platforms are drawn half a floor above 2F and the footbridge one floor above them.',
      sourceIds: [keikyuMap.id, jrMap.id],
    },
    {
      subject: '京急 仮下り線切替（2026-09-12）後の構内図',
      reason:
        'Keikyu’s plan is dated 26 February 2026, before the switch. Keikyu’s own notice of 26 August 2026 says that passenger routes at the station do not change, so the plan is used as it is. No newer plan was found.',
      sourceIds: [keikyuTrackSwitch.id, keikyuMap.id, keikyuWorks.id],
    },
    {
      subject: '京急 品川駅の仮駅舎',
      reason:
        'Photographs of September and December 2026 show a temporary station building and temporary platform parts being built. No notice says that a gate, stair or lift has moved, and none gives a date for it. The model keeps the plan of 26 February 2026; check it again when Keikyu prints a new one.',
      sourceIds: [keikyuWorks.id, keikyuMap.id],
    },
    {
      subject: '京急 地平化後の駅',
      reason:
        'Keikyu plans a street-level station with two platforms and four tracks. No plan of its gates, stairs or lifts is published. The elevated station of today is modelled and nothing of the new one.',
      sourceIds: [keikyuInvestment.id, wikipedia.id],
    },
    {
      subject: '京急 2・3番線ホームへの階段の向き',
      reason:
        'The plan shows two flights and a landing between the gate hall and platform 2·3 without saying how high the landing is. The model draws one flight and says so in the note.',
      sourceIds: [keikyuMap.id],
    },
    {
      subject: '京急線ホームの固定柵の位置',
      reason:
        'Keikyu says that the station has fixed fences, not on which part of which platform. All three tracks are recorded as having no platform doors; the fences are not drawn.',
      sourceIds: [keikyuInvestment.id, accessGuide.id],
    },
  ],
};
