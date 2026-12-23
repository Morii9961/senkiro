import type { LocalizedNames, PlatformTrack } from '@senkiro/contracts';
import { names, platformNames, track } from '../nagoya/hub-builder.ts';
import { freePassage } from './public.ts';
import { doors, line, operator, service, station } from './registry.ts';
import { accessGuide, jrMap, jrMapEn, jrTrack3, paid, sector, wikipedia } from './sources.ts';

const owner = 'jr-east';
const zone = paid(owner);

/** IDs shared with the Kanto registry or with other hubs keep the colour used there. */
export const jrEastLines = (
  [
    ['yamanote', names('山手線', 'Yamanote Line', '山手线'), '#7fb62e', 'JY', 'trunk'],
    [
      'keihin-tohoku',
      names('京浜東北線', 'Keihin-Tohoku Line', '京滨东北线'),
      '#00a7db',
      'JK',
      'trunk',
    ],
    ['utsunomiya', names('宇都宮線', 'Utsunomiya Line', '宇都宫线'), '#f68b1e', 'JU', 'trunk'],
    ['takasaki', names('高崎線', 'Takasaki Line', '高崎线'), '#f68b1e', 'JU', 'trunk'],
    ['joban', names('常磐線', 'Joban Line', '常磐线'), '#00a37a', 'JJ', 'trunk'],
    ['tokaido', names('東海道線', 'Tokaido Line', '东海道线'), '#f68b1e', 'JT', 'trunk'],
    [
      'yokosuka',
      names('横須賀・総武快速線', 'Yokosuka–Sobu Rapid Line', '横须贺·总武快速线'),
      '#0067c0',
      'JO',
      'trunk',
    ],
  ] as const
).map(([slug, label, color, prefix, lineClass]) =>
  line(`jr-east-${slug}`, owner, label, color, prefix, lineClass, jrMap.id),
);
export const jrEastOperator = operator(
  owner,
  names('JR東日本', 'JR East', 'JR东日本'),
  'jr',
  '#378640',
  jrMap.id,
);
export const jrEastStation = station(
  owner,
  names('品川駅（JR東日本）', 'Shinagawa Station (JR East)', '品川站（JR东日本）'),
  '004097,004095',
  [139.73844, 35.62927],
  'JY25',
  jrEastLines,
  [jrMap.id],
);

export const jrEast = sector([jrMap.id, jrMapEn.id]);
const { area, bank, gate, lift, walk } = jrEast;

const jr = names('JR', 'JR', 'JR');
const yamanote = (towards: LocalizedNames) => service('jr-east-yamanote', towards);
const keihin = (towards: LocalizedNames) => service('jr-east-keihin-tohoku', towards);
const joban = (towards: LocalizedNames) => service('jr-east-joban', towards);
const sobu = (towards: LocalizedNames) => service('jr-east-yokosuka', towards);

/** Tracks 6 and 7: Ueno-Tokyo Line trains onto two lines, with one direction printed for both. */
const northbound = (() => {
  const towards = names(
    '東京・上野・大宮・宇都宮・高崎方面',
    'Toward Tokyo, Ueno, Omiya, Utsunomiya and Takasaki',
    '往东京、上野、大宫、宇都宫、高崎',
  );
  return [service('jr-east-utsunomiya', towards), service('jr-east-takasaki', towards)];
})();
const kashiwa = names('柏・土浦方面', 'Toward Kashiwa and Tsuchiura', '往柏、土浦');
const yokohama = names('横浜・小田原方面', 'Toward Yokohama and Odawara', '往横滨、小田原');
const installed = (since: string) => doors('installed', since, [accessGuide.id, wikipedia.id]);

/**
 * Stairs and lifts by position from south (x−) to north, as drawn on both sheets.
 * `southEnd`: the corridor at the south end; `south` and `central`: the main concourse on either side of
 * the Central Gate line; `northA` and `northB`: the concourse behind the North Gate. The end that is
 * higher faces the concourse it belongs to.
 */
type Flights = readonly ('stairs' | 'escalator')[];
interface Island {
  id: string;
  z: number;
  /** South and north end of the platform. */
  x: readonly [number, number];
  tracks: PlatformTrack[];
  lift: readonly [letter: string, x: number];
  southEnd?: readonly [low: number, high: number, flights: Flights];
  south?: readonly [low: number, high: number, flights: Flights];
  central: readonly [low: number, high: number, flights: Flights][];
  northA: Flights;
  northB?: readonly [low: number, high: number, flights: Flights];
  note?: string;
}
const stairs: Flights = ['stairs'];
const both: Flights = ['stairs', 'escalator'];

const islands: Island[] = [
  {
    id: '1',
    z: 0,
    x: [-55, 15],
    tracks: [
      track(
        '1',
        'z-',
        [
          yamanote(
            names(
              '東京・上野・駒込方面（内回り）',
              'Toward Tokyo, Ueno and Komagome (Inner Loop)',
              '往东京、上野、驹込（内环）',
            ),
          ),
        ],
        installed('2016-08-11'),
      ),
    ],
    lift: ['A', -26],
    southEnd: [-37, -30.5, both],
    south: [-22, -16, stairs],
    central: [
      [-2, -7, stairs],
      [6, 0.5, both],
    ],
    northA: both,
    note: 'Track 2 on the other face closed on 5 December 2021 and its number is no longer used.',
  },
  {
    id: '3-4',
    z: 8,
    x: [-48, 28],
    tracks: [
      track(
        '3',
        'z-',
        [
          yamanote(
            names(
              '渋谷・新宿・池袋方面（外回り）',
              'Toward Shibuya, Shinjuku and Ikebukuro (Outer Loop)',
              '往涩谷、新宿、池袋（外环）',
            ),
          ),
        ],
        doors(
          'installed',
          null,
          [jrTrack3.id, wikipedia.id],
          'JR East announced doors for this track together with its opening on 5 December 2021. The first day of door operation was not confirmed.',
        ),
      ),
      track(
        '4',
        'z+',
        [keihin(names('東京・大宮方面', 'Toward Tokyo and Omiya', '往东京、大宫'))],
        installed('2020-04-28'),
      ),
    ],
    lift: ['B', -26],
    southEnd: [-37, -30.5, stairs],
    south: [-22, -14, stairs],
    central: [
      [-2, -7, stairs],
      [6, 0.5, both],
    ],
    northA: ['escalator'],
    northB: [26.5, 31.5, stairs],
  },
  {
    id: '5-6',
    z: 16,
    x: [-46, 49],
    tracks: [
      track(
        '5',
        'z-',
        [
          keihin(
            names(
              '大井町・大森・蒲田・横浜・大船方面',
              'Toward Oimachi, Omori, Kamata, Yokohama and Ofuna',
              '往大井町、大森、蒲田、横滨、大船',
            ),
          ),
        ],
        installed('2018-12-15'),
      ),
      track('6', 'z+', northbound),
    ],
    lift: ['C', -26],
    southEnd: [-37, -30.5, stairs],
    central: [
      [-2, -7, stairs],
      [6, 0.5, both],
    ],
    northA: stairs,
  },
  {
    id: '7-8',
    z: 24,
    x: [-43, 61],
    tracks: [track('7', 'z-', northbound), track('8', 'z+', [])],
    lift: ['D', -28.4],
    southEnd: [-37, -30.5, stairs],
    central: [[-2, -7, both]],
    northA: stairs,
    note: 'Track 8 is an extra platform without regular departures on the plan.',
  },
  {
    id: '9-10',
    z: 32,
    x: [-52, 45],
    tracks: [
      track('9', 'z-', [
        joban(names('水戸・いわき方面', 'Toward Mito and Iwaki', '往水户、いわき')),
      ]),
      track('10', 'z+', [joban(kashiwa)]),
    ],
    lift: ['E', -26],
    southEnd: [-37, -30.5, stairs],
    central: [[-2, -7, both]],
    northA: stairs,
    northB: [32.5, 27.5, stairs],
  },
  {
    id: '11-12',
    z: 40,
    x: [-50, 58],
    tracks: [
      track('11', 'z-', [service('jr-east-tokaido', yokohama), joban(kashiwa)]),
      track('12', 'z+', [service('jr-east-tokaido', yokohama)]),
    ],
    lift: ['F', -11.8],
    southEnd: [-20, -26, stairs],
    central: [[-2, -7, both]],
    northA: stairs,
    northB: [32.5, 27.5, stairs],
  },
  {
    id: '13-14',
    z: 48,
    x: [-34, 59],
    tracks: [
      track('13', 'z-', [
        sobu(
          names(
            '錦糸町・船橋・千葉・成田空港方面',
            'Toward Kinshicho, Funabashi, Chiba and Narita Airport',
            '往锦糸町、船桥、千叶、成田机场',
          ),
        ),
      ]),
      track('14', 'z+', [
        sobu(
          names(
            '錦糸町・船橋・千葉方面',
            'Toward Kinshicho, Funabashi and Chiba',
            '往锦糸町、船桥、千叶',
          ),
        ),
      ]),
    ],
    lift: ['G', -9.4],
    south: [-17.5, -12.2, stairs],
    central: [[-2, -6.6, both]],
    northA: stairs,
    northB: [32.5, 27.5, stairs],
  },
  {
    id: '15',
    z: 56,
    x: [-23, 69],
    tracks: [
      track('15', 'z-', [
        sobu(
          names(
            '鎌倉・逗子・久里浜方面',
            'Toward Kamakura, Zushi and Kurihama',
            '往镰仓、逗子、久里滨',
          ),
        ),
      ]),
    ],
    lift: ['H', -9.4],
    central: [[0, -5.6, both]],
    northA: both,
    northB: [28.5, 22.8, both],
  },
];

export const mainConcourse = area(
  'jr-east-main-concourse',
  '2F',
  zone,
  'concourse',
  names('JR 中央改札内コンコース', 'JR concourse, Central Gate side', 'JR 中央检票口内大厅'),
  [
    [-24.5, -3, 4, 28],
    [-13, 28, 4, 60],
  ],
  {
    note: 'South half of the paid concourse. ecute shops stand in it; they and the shop floor above are not modelled.',
  },
);
const southCorridor = area(
  'jr-east-south-corridor',
  '2F',
  zone,
  'passage',
  names('JR 南端通路', 'JR south corridor', 'JR 南端通道'),
  [-31.5, -3, -24.5, 43],
);
walk('jr-east-south-corridor-main', southCorridor, mainConcourse);
export const southTransferHall = area(
  'jr-east-shinkansen-south-hall',
  '2F',
  zone,
  'concourse',
  names(
    'JR 新幹線南のりかえ口前',
    'JR hall at the Shinkansen South Transfer Gate',
    'JR 新干线南换乘口前',
  ),
  [-27, 60, -11, 78],
);
walk('jr-east-main-shinkansen-south', mainConcourse, southTransferHall);

const northConcourse = area(
  'jr-east-north-concourse',
  '2F',
  zone,
  'concourse',
  names('JR 北改札内コンコース', 'JR concourse, North Gate side', 'JR 北检票口内大厅'),
  [
    [18, -3, 24, 62],
    [13, 26, 18, 30],
    [24, 6, 33, 10],
    [24, 30, 29, 34],
    [24, 38, 29, 42],
    [24, 46, 29, 50],
  ],
  {
    note: 'North half of the paid concourse, without a lift. It meets the south half on the platforms only.',
  },
);
export const northTransferHall = area(
  'jr-east-shinkansen-north-hall',
  '2F',
  zone,
  'concourse',
  names(
    'JR 新幹線北のりかえ口前',
    'JR hall at the Shinkansen North Transfer Gate',
    'JR 新干线北换乘口前',
  ),
  [18, 62, 28, 72],
);
walk('jr-east-north-shinkansen-north', northConcourse, northTransferHall, null);

gate(
  'jr-east-central-gate',
  mainConcourse,
  freePassage,
  names('JR 中央改札', 'JR Central Gate', 'JR 中央检票口'),
  [4, 4],
  true,
);
gate(
  'jr-east-north-gate',
  northConcourse,
  freePassage,
  names('JR 北改札', 'JR North Gate', 'JR 北检票口'),
  [13, 28],
  null,
  { note: 'No lift behind this gate. JR East sends wheelchair users to the Central Gate.' },
);

export const jrEastPlatforms = islands.map((island) => {
  const { id, z, x, tracks, note } = island;
  const platform = area(
    `jr-east-platform-${id}`,
    '1F',
    zone,
    'platform',
    platformNames(
      jr,
      tracks.map(({ number }) => number),
    ),
    [x[0], z - 2, x[1], z + 2],
    { tracks, ...(note ? { note } : {}) },
  );
  const at = (ja: string, en: string, zh: string) =>
    names(
      `${platform.names.ja} ${ja}`,
      `${platform.names.en}, ${en}`,
      `${platform.names.zh} ${zh}`,
    );

  const [letter, liftX] = island.lift;
  const inCorridor = liftX < -24.5;
  const liftHall = inCorridor ? southCorridor : mainConcourse;
  lift(
    `jr-east-lift-${letter.toLowerCase()}`,
    at(`エレベーター${letter}`, `Lift ${letter}`, `电梯 ${letter}`),
    [
      [platform, '1F', [liftX, z]],
      [liftHall, '2F', [liftX, z]],
    ],
  );
  if (island.southEnd) {
    const [low, high, flights] = island.southEnd;
    bank(
      `jr-east-${id}-south-end`,
      platform,
      southCorridor,
      at('南端', 'south end', '南端'),
      [low, z],
      [high, z],
      flights,
    );
  }
  if (island.south) {
    const [low, high, flights] = island.south;
    bank(
      `jr-east-${id}-south`,
      platform,
      mainConcourse,
      at('南寄り', 'south part', '偏南'),
      [low, z],
      [high, z],
      flights,
    );
  }
  for (const [index, [low, high, flights]] of island.central.entries()) {
    const n = index + 1;
    bank(
      `jr-east-${id}-central-${n}`,
      platform,
      mainConcourse,
      at(`中央改札側 ${n}`, `Central Gate side ${n}`, `中央检票口侧 ${n}`),
      [low, z],
      [high, z],
      flights,
    );
  }
  bank(
    `jr-east-${id}-north-1`,
    platform,
    northConcourse,
    at('北改札側 1', 'North Gate side 1', '北检票口侧 1'),
    [13, z],
    [19.2, z],
    island.northA,
  );
  if (island.northB) {
    const [low, high, flights] = island.northB;
    bank(
      `jr-east-${id}-north-2`,
      platform,
      northConcourse,
      at('北改札側 2', 'North Gate side 2', '北检票口侧 2'),
      [low, z],
      [high, z],
      flights,
    );
  }
  return platform;
});
