import type { PlatformSide } from '@senkiro/contracts';
import { type Bounds, names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doors,
  metroMap,
  sector,
  service,
  tokyuMap,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';
import { b2fEast, b2fNorth, b2fWest, b3fRing } from './underground.ts';

/**
 * The underground station: Den-en-toshi, Hanzomon, Toyoko and Fukutoshin Lines behind one set of gates.
 * Tokyu manages all of it, so the places carry Tokyu's station ID; the tracks name the lines, which is
 * how Tokyo Metro's two lines are found.
 */
export const tokyu = sector([tokyuMap.id, metroMap.id, accessGuide.id, wikipedia.id]);
const { area, bank, gate, lift } = tokyu;
const paid = zoneOf('tokyu');

const denentoshiDoors = doors('installed', '2019-03-23', [accessGuide.id, wikipedia.id]);
/** The guide lists the doors on tracks 3 to 6 without a date. */
const toyokoDoors = doors('installed', null, [accessGuide.id]);

export const denentoshiPlatform = area(
  'tokyu-platform-1-2',
  'B3F',
  paid,
  'platform',
  platformNames(
    names('田園都市線・半蔵門線', 'Den-en-toshi / Hanzomon Line', '田园都市线·半藏门线'),
    ['1', '2'],
  ),
  [-86, -3, 36, 3],
  {
    tracks: [
      track(
        '1',
        'z+',
        [
          service(
            'tokyu-denentoshi',
            names(
              '二子玉川・長津田・中央林間方面',
              'Toward Futako-tamagawa, Nagatsuta, Chuo-rinkan',
              '往二子玉川、长津田、中央林间',
            ),
          ),
        ],
        denentoshiDoors,
      ),
      track(
        '2',
        'z-',
        [
          service(
            'tokyo-metro-hanzomon',
            names(
              '表参道・大手町・押上方面',
              'Toward Omote-sando, Otemachi, Oshiage',
              '往表参道、大手町、押上',
            ),
          ),
        ],
        denentoshiDoors,
      ),
    ],
  },
);

const toyoko = [
  service(
    'tokyu-toyoko',
    names('横浜・元町・中華街方面', 'Toward Yokohama, Motomachi-Chukagai', '往横滨、元町·中华街'),
  ),
];
const fukutoshin = [
  service(
    'tokyo-metro-fukutoshin',
    names(
      '新宿三丁目・池袋・和光市方面',
      'Toward Shinjuku-sanchome, Ikebukuro, Wakoshi',
      '往新宿三丁目、池袋、和光市',
    ),
  ),
];

function island(
  slug: string,
  prefix: ReturnType<typeof names>,
  services: typeof toyoko,
  [west, east]: readonly [string, string],
  bounds: Bounds,
) {
  const face = (number: string, side: PlatformSide) => track(number, side, services, toyokoDoors);
  return area(slug, 'B5F', paid, 'platform', platformNames(prefix, [east, west]), bounds, {
    tracks: [face(east, 'x+'), face(west, 'x-')],
  });
}

/** Numbered from the east: 3 and 4 toward Yokohama, 5 and 6 toward Shinjuku-sanchome. */
export const toyokoPlatform = island(
  'tokyu-platform-3-4',
  names('東横線', 'Toyoko Line', '东横线'),
  toyoko,
  ['4', '3'],
  [34, -42, 40, 76],
);
export const fukutoshinPlatform = island(
  'tokyu-platform-5-6',
  names('副都心線', 'Fukutoshin Line', '副都心线'),
  fukutoshin,
  ['6', '5'],
  [22, -42, 28, 76],
);

/** B2F and B3F: the halls behind the six gates. The two Hachiko Gates of Shibuya belong to different
 * companies, so every gate name starts with its operator. */
const dogenzakaHall = area(
  'tokyu-dogenzaka-hall',
  'B2F',
  paid,
  'concourse',
  names('東急 道玄坂改札内', 'Tokyu Dogenzaka Gate hall', '东急 道玄坂检票口内'),
  [-82, -3, -60, 6],
);
const hachikoHall = area(
  'tokyu-hachiko-hall',
  'B2F',
  paid,
  'concourse',
  names('東急 ハチ公改札内', 'Tokyu Hachiko Gate hall', '东急 八公检票口内'),
  [-42, -6, -25, 3],
);
const miyamasuzakaHall = area(
  'tokyu-miyamasuzaka-hall',
  'B2F',
  paid,
  'concourse',
  names('東急 宮益坂改札内', 'Tokyu Miyamasuzaka Gates hall', '东急 宫益坂检票口内'),
  [
    [24, -16, 36, 27],
    [5, -4, 24, 4],
  ],
);
const hikarie1Hall = area(
  'tokyu-hikarie-1-hall',
  'B3F',
  paid,
  'concourse',
  names('東急 渋谷ヒカリエ1改札内', 'Tokyu Hikarie 1 Gate hall', '东急 涩谷 Hikarie 1 检票口内'),
  [24, 22, 38, 42],
);
const hikarie2Hall = area(
  'tokyu-hikarie-2-hall',
  'B3F',
  paid,
  'concourse',
  names('東急 渋谷ヒカリエ2改札内', 'Tokyu Hikarie 2 Gate hall', '东急 涩谷 Hikarie 2 检票口内'),
  [24, 56, 38, 74],
);
const transferHall = area(
  'tokyu-b4f-transfer-hall',
  'B4F',
  paid,
  'concourse',
  names('東急 地下4階 乗り換えコンコース', 'Tokyu B4F transfer hall', '东急 地下 4 层换乘大厅'),
  [
    [24, -46, 38, -6],
    [-8, -6, 40, 6],
    [24, 6, 40, 74],
  ],
  {
    note: 'Joins the Den-en-toshi / Hanzomon Line and the Toyoko / Fukutoshin Line inside the gates.',
  },
);

for (const [slug, outside, inside, label, at] of [
  [
    'dogenzaka-gate-west',
    b2fWest,
    dogenzakaHall,
    names(
      '東急 道玄坂改札（西側）',
      'Tokyu Dogenzaka Gate, west side',
      '东急 道玄坂检票口（西侧）',
    ),
    [-82, 1.5],
  ],
  [
    'dogenzaka-gate-north',
    b2fWest,
    dogenzakaHall,
    names(
      '東急 道玄坂改札（北側）',
      'Tokyu Dogenzaka Gate, north side',
      '东急 道玄坂检票口（北侧）',
    ),
    [-65, -3],
  ],
  [
    'hachiko-gate-west',
    b2fWest,
    hachikoHall,
    names('東急 ハチ公改札（西側）', 'Tokyu Hachiko Gate, west side', '东急 八公检票口（西侧）'),
    [-42, -1.5],
  ],
  [
    'hachiko-gate-east',
    b2fEast,
    hachikoHall,
    names('東急 ハチ公改札（東側）', 'Tokyu Hachiko Gate, east side', '东急 八公检票口（东侧）'),
    [-25, -1.5],
  ],
  [
    'miyamasuzaka-central-gate',
    b2fEast,
    miyamasuzakaHall,
    names('東急 宮益坂中央改札', 'Tokyu Miyamasuzaka Central Gate', '东急 宫益坂中央检票口'),
    [24, 8],
  ],
  [
    'miyamasuzaka-east-gate',
    b2fNorth,
    miyamasuzakaHall,
    names('東急 宮益坂東改札', 'Tokyu Miyamasuzaka East Gate', '东急 宫益坂东检票口'),
    [36, 0],
  ],
  [
    'hikarie-1-gate',
    b3fRing,
    hikarie1Hall,
    names('東急 渋谷ヒカリエ1改札', 'Tokyu Shibuya Hikarie 1 Gate', '东急 涩谷 Hikarie 1 检票口'),
    [31, 42],
  ],
  [
    'hikarie-2-gate',
    b3fRing,
    hikarie2Hall,
    names('東急 渋谷ヒカリエ2改札', 'Tokyu Shibuya Hikarie 2 Gate', '东急 涩谷 Hikarie 2 检票口'),
    [31, 56],
  ],
] as const) {
  gate(`tokyu-${slug}`, outside, inside, label, at, true, {
    note: 'The plan marks a wide gate on this line and draws no steps beside it.',
  });
}

const up = { kind: 'escalator', direction: 'forward' } as const;
const both = ['stairs', 'escalator'] as const;

/** Den-en-toshi and Hanzomon Line platform, west to east. */
const den = (ja: string, en: string, zh: string) =>
  names(`1・2番のりば ${ja}`, `Platforms 1·2, ${en}`, `1·2 号站台 ${zh}`);
bank(
  'tokyu-1-2-dogenzaka',
  denentoshiPlatform,
  dogenzakaHall,
  den('道玄坂改札', 'Dogenzaka Gate', '道玄坂检票口'),
  [-77, 0],
  [-72.5, 2],
  ['stairs', up],
);
bank(
  'tokyu-1-2-hachiko-west',
  denentoshiPlatform,
  hachikoHall,
  den('ハチ公改札 西寄り', 'Hachiko Gate, west', '八公检票口 偏西'),
  [-40, 0],
  [-36.5, -1.5],
  ['stairs', up],
);
bank(
  'tokyu-1-2-hachiko-east',
  denentoshiPlatform,
  hachikoHall,
  den('ハチ公改札 東寄り', 'Hachiko Gate, east', '八公检票口 偏东'),
  [-26, 0],
  [-30, -1.5],
  ['stairs', up],
);
bank(
  'tokyu-1-2-transfer',
  transferHall,
  denentoshiPlatform,
  den(
    '東横線・副都心線 乗り換え',
    'change to the Toyoko and Fukutoshin Lines',
    '换乘东横线·副都心线',
  ),
  [-1, 0],
  [-7, 0],
  both,
);
bank(
  'tokyu-1-2-miyamasuzaka-west',
  denentoshiPlatform,
  miyamasuzakaHall,
  den('宮益坂改札 西寄り', 'Miyamasuzaka Gates, west', '宫益坂检票口 偏西'),
  [8, 0],
  [12, 0],
  ['stairs'],
);
bank(
  'tokyu-1-2-miyamasuzaka-east',
  denentoshiPlatform,
  miyamasuzakaHall,
  den('宮益坂改札 東寄り', 'Miyamasuzaka Gates, east', '宫益坂检票口 偏东'),
  [32, 0],
  [28, 0],
  ['stairs', up],
);

/** B4F, upward. */
bank(
  'tokyu-b4f-miyamasuzaka',
  transferHall,
  miyamasuzakaHall,
  names('東急 地下4階〜宮益坂改札', 'Tokyu B4F–Miyamasuzaka Gates', '东急 地下 4 层至宫益坂检票口'),
  [31, -20],
  [31, -13],
  both,
);
bank(
  'tokyu-b4f-hikarie-1',
  transferHall,
  hikarie1Hall,
  names(
    '東急 地下4階〜渋谷ヒカリエ1改札',
    'Tokyu B4F–Hikarie 1 Gate',
    '东急 地下 4 层至涩谷 Hikarie 1 检票口',
  ),
  [31, 31],
  [31, 36],
  ['escalator'],
);
bank(
  'tokyu-b4f-hikarie-2',
  transferHall,
  hikarie2Hall,
  names(
    '東急 地下4階〜渋谷ヒカリエ2改札',
    'Tokyu B4F–Hikarie 2 Gate',
    '东急 地下 4 层至涩谷 Hikarie 2 检票口',
  ),
  [31, 67],
  [31, 62],
  ['stairs', up],
);
bank(
  'tokyu-b3f-b2f',
  hikarie1Hall,
  miyamasuzakaHall,
  names(
    '東急 渋谷ヒカリエ1改札〜宮益坂改札',
    'Tokyu Hikarie 1 Gate–Miyamasuzaka Gates',
    '东急 涩谷 Hikarie 1 检票口至宫益坂检票口',
  ),
  [31, 27],
  [31, 21],
  both,
);

/** Toyoko and Fukutoshin Line platforms, north to south: [B4F z, B5F z]. */
const morning = 'Weekdays from the first train to about 10:00';
for (const [slug, ja, en, zh, top, bottom, kinds, fukutoshinNote] of [
  ['north', '北端', 'north end', '北端', -41, -36, both, null],
  ['north-middle', '北寄り', 'north', '偏北', -12, -7, both, `${morning} it runs downward.`],
  ['middle', '中央', 'middle', '中部', 8, 13, ['escalator'], null],
  [
    'south-middle',
    '南寄り',
    'south',
    '偏南',
    34,
    39,
    ['escalator'],
    `${morning} both of them run upward.`,
  ],
  ['south', '南端', 'south end', '南端', 61, 56, both, null],
] as const) {
  for (const [numbers, platform, x, note] of [
    ['3・4', toyokoPlatform, 36.5, null],
    ['5・6', fukutoshinPlatform, 25.5, fukutoshinNote],
  ] as const) {
    const latin = numbers.replace('・', '·');
    bank(
      `tokyu-${numbers.replace('・', '-')}-${slug}`,
      platform,
      transferHall,
      names(`${numbers}番のりば ${ja}`, `Platforms ${latin}, ${en}`, `${latin} 号站台 ${zh}`),
      [x, bottom],
      [x, top],
      kinds.map((kind) => ({ kind, ...(kind === 'escalator' && note ? { note } : {}) })),
    );
  }
}

const liftName = (letter: string) =>
  names(`東急 エレベーター${letter}`, `Tokyu lift ${letter}`, `东急 ${letter} 号电梯`);
lift('tokyu-lift-a', liftName('A'), [
  [denentoshiPlatform, 'B3F', [-63.5, 0]],
  [dogenzakaHall, 'B2F', [-63.5, 0]],
]);
lift('tokyu-lift-b', liftName('B'), [
  [transferHall, 'B4F', [16, 0]],
  [denentoshiPlatform, 'B3F', [16, 0]],
]);
for (const [letter, platform, x] of [
  ['C', toyokoPlatform, 35],
  ['D', fukutoshinPlatform, 26],
] as const) {
  lift(`tokyu-lift-${letter.toLowerCase()}`, liftName(letter), [
    [platform, 'B5F', [x, 25]],
    [transferHall, 'B4F', [x, 25]],
    [hikarie1Hall, 'B3F', [x, 25]],
    [miyamasuzakaHall, 'B2F', [x, 25]],
  ]);
}
for (const [letter, platform, x] of [
  ['E', toyokoPlatform, 35],
  ['F', fukutoshinPlatform, 26],
] as const) {
  lift(`tokyu-lift-${letter.toLowerCase()}`, liftName(letter), [
    [platform, 'B5F', [x, 72]],
    [transferHall, 'B4F', [x, 72]],
    [hikarie2Hall, 'B3F', [x, 72]],
  ]);
}
