import type { PlatformTrack } from '@senkiro/contracts';
import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { centralLobby, eastConcourse, nanakumaLobby, westConcourse } from './public.ts';
import { accessGuide, lines, sector, subwayMap, wikipedia, paid as zoneOf } from './sources.ts';

export const subway = sector([subwayMap.id, accessGuide.id]);
const { area, bank, gate, lift } = subway;
const paid = zoneOf('subway');

const doors: NonNullable<PlatformTrack['platformDoors']> = {
  status: 'installed',
  since: null,
  sourceIds: [accessGuide.id],
  note: 'Low platform gates. The source gives no date. Door positions are schematic.',
};
const label = names('地下鉄', 'Subway', '地铁');

/** The Airport Line runs across the JR tracks, below the central concourse. */
const airportPlatform = area(
  'subway-airport-platform-1-2',
  'B3F',
  paid,
  'platform',
  platformNames(label, ['1', '2']),
  [5, -64, 11, 50],
  {
    tracks: [
      track(
        '1',
        'x+',
        [
          {
            railLineId: lines.airport,
            towards: names('福岡空港方面', 'Toward Fukuoka Airport', '往福冈机场'),
          },
        ],
        doors,
      ),
      track(
        '2',
        'x-',
        [{ railLineId: lines.airport, towards: names('天神方面', 'Toward Tenjin', '往天神') }],
        doors,
      ),
    ],
  },
);

const tenjinMinami = [
  {
    railLineId: lines.nanakuma,
    towards: names('天神南方面', 'Toward Tenjin-minami', '往天神南'),
  },
];
const nanakumaPlatform = area(
  'subway-nanakuma-platform-3-4',
  'B5F',
  paid,
  'platform',
  platformNames(label, ['3', '4']),
  [-27, -128, -21, -82],
  {
    tracks: [track('3', 'x+', tenjinMinami, doors), track('4', 'x-', tenjinMinami, doors)],
    terminus: {
      end: 'z+',
      sourceIds: [subwayMap.id, wikipedia.id],
      note: 'The Nanakuma Line ends here; both tracks leave toward Tenjin-minami.',
    },
  },
);

/** Hakata Gate, B1F. The staff corner and the ticket machines are left out. */
const westHall = area(
  'subway-hakata-gate-hall',
  'B1F',
  paid,
  'concourse',
  names('地下鉄 博多改札口 改札内', 'Subway Hakata Gate hall', '地铁 博多检票口内'),
  [-4, -64, 14, -48],
);
gate(
  'subway-hakata-gate',
  westHall,
  westConcourse,
  names('地下鉄 博多改札口', 'Subway Hakata Gate', '地铁 博多检票口'),
  [4, -64],
  true,
);
/** Central Gate, B2F, not to be confused with the JR Central Gate on 1F. */
const centralHall = area(
  'subway-central-gate-hall',
  'B2F',
  paid,
  'concourse',
  names('地下鉄 中央改札口 改札内', 'Subway Central Gate hall', '地铁 中央检票口内'),
  [-2, -58, 16, 0],
);
gate(
  'subway-central-gate',
  centralHall,
  centralLobby,
  names('地下鉄 中央改札口', 'Subway Central Gate', '地铁 中央检票口'),
  [8, 0],
  true,
  { note: 'Subway, B2F. JR’s 中央口 on 1F is a different gate.' },
);
const eastHall = area(
  'subway-chikushi-gate-hall',
  'B1F',
  paid,
  'concourse',
  names('地下鉄 筑紫改札口 改札内', 'Subway Chikushi Gate hall', '地铁 筑紫检票口内'),
  [4, 30, 18, 42],
);
gate(
  'subway-chikushi-gate',
  eastHall,
  eastConcourse,
  names('地下鉄 筑紫改札口', 'Subway Chikushi Gate', '地铁 筑紫检票口'),
  [18, 36],
  true,
);
const eastLiftHall = area(
  'subway-chikushi-lift-hall',
  'B1F',
  paid,
  'concourse',
  names(
    '地下鉄 筑紫改札口 エレベーター側 改札内',
    'Subway Chikushi Gate lift hall',
    '地铁 筑紫检票口 电梯侧 检票口内',
  ),
  [4, 16, 12, 23],
);
gate(
  'subway-chikushi-lift-gate',
  eastLiftHall,
  eastConcourse,
  names(
    '地下鉄 筑紫改札口（エレベーター側）',
    'Subway Chikushi Gate, lift side',
    '地铁 筑紫检票口（电梯侧）',
  ),
  [8, 23],
  true,
  { note: 'A separate short gate line beside the lift; the plan gives it no name of its own.' },
);

/** B4F: the way between the two lines stays inside the gates. */
const transferPassage = area(
  'subway-transfer-passage',
  'B4F',
  paid,
  'passage',
  names('地下鉄 のりかえ通路', 'Subway transfer passage', '地铁 换乘通道'),
  [
    [2, -88, 14, -54],
    [-18, -88, 2, -80],
  ],
  { note: 'With a moving walkway in both directions.' },
);
const nanakumaHall = area(
  'subway-nanakuma-gate-hall',
  'B4F',
  paid,
  'concourse',
  names('地下鉄 七隈線改札口 改札内', 'Subway Nanakuma Line Gate hall', '地铁 七隈线检票口内'),
  [-30, -116, -18, -80],
);
subway.walk('subway-transfer-nanakuma-hall', transferPassage, nanakumaHall, true, undefined, {
  ways: ['moving_walkway'],
});
gate(
  'subway-nanakuma-gate',
  nanakumaHall,
  nanakumaLobby,
  names('地下鉄 七隈線改札口', 'Subway Nanakuma Line Gate', '地铁 七隈线检票口'),
  [-18, -103],
  true,
);

/** Airport Line. */
bank(
  'subway-hakata-gate-k1',
  airportPlatform,
  westHall,
  names('地下鉄 博多改札口 K1階段', 'Subway Hakata Gate stairs K1', '地铁 博多检票口 K1 楼梯'),
  [6, -56],
  [1, -58],
  ['stairs'],
);
bank(
  'subway-hakata-gate-escalator',
  airportPlatform,
  westHall,
  names(
    '地下鉄 博多改札口・空港線ホーム直通',
    'Subway Hakata Gate to the Airport Line platform',
    '地铁 博多检票口至机场线站台直达',
  ),
  [8, -46],
  [11.5, -53],
  [{ kind: 'escalator', note: 'Passes B2F without a landing there.' }],
);
bank(
  'subway-hakata-gate-central-hall',
  centralHall,
  westHall,
  names(
    '地下鉄 博多改札口・地下2階連絡',
    'Subway Hakata Gate to the B2F hall',
    '地铁 博多检票口至地下 2 层',
  ),
  [4, -45],
  [4, -52],
  ['stairs', 'escalator'],
);
lift(
  'subway-hakata-gate-hall-lift',
  names(
    '地下鉄 博多改札口・地下2階',
    'Subway Hakata Gate and B2F hall',
    '地铁 博多检票口、地下 2 层',
  ),
  [
    [centralHall, 'B2F', [-1, -54]],
    [westHall, 'B1F', [-1, -54]],
  ],
);
lift(
  'subway-hakata-gate-lift',
  names(
    '地下鉄 博多改札口・空港線・七隈線',
    'Subway Hakata Gate, Airport and Nanakuma Lines',
    '地铁 博多检票口、机场线、七隈线',
  ),
  [
    [transferPassage, 'B4F', [8, -61]],
    [airportPlatform, 'B3F', [8, -61]],
    [westHall, 'B1F', [8, -61]],
  ],
  { note: 'Does not stop at B2F.' },
);
bank(
  'subway-transfer-airport',
  transferPassage,
  airportPlatform,
  names(
    '地下鉄 のりかえ通路・空港線ホーム',
    'Subway transfer passage to the Airport Line',
    '地铁 换乘通道至机场线站台',
  ),
  [10, -66],
  [10, -60],
  ['stairs', 'escalator'],
);
lift(
  'subway-central-gate-lift',
  names('地下鉄 中央改札口 エレベーター', 'Subway Central Gate lift', '地铁 中央检票口 电梯'),
  [
    [airportPlatform, 'B3F', [8, -36]],
    [centralHall, 'B2F', [8, -36]],
  ],
);
for (const [number, low, high] of [
  [1, -22, -27],
  [2, -8, -13],
] as const) {
  bank(
    `subway-central-gate-platform-${number}`,
    airportPlatform,
    centralHall,
    names(
      `地下鉄 中央改札口・空港線ホーム連絡${number}`,
      `Subway Central Gate to the Airport Line, stairs ${number}`,
      `地铁 中央检票口至机场线站台 连接 ${number}`,
    ),
    [8, low],
    [8, high],
    ['stairs', 'escalator'],
  );
}
bank(
  'subway-chikushi-gate-platform',
  airportPlatform,
  eastHall,
  names(
    '地下鉄 筑紫改札口・空港線ホーム連絡',
    'Subway Chikushi Gate to the Airport Line',
    '地铁 筑紫检票口至机场线站台',
  ),
  [8, 29],
  [8, 34],
  ['stairs', 'escalator'],
);
lift(
  'subway-chikushi-gate-lift',
  names('地下鉄 筑紫改札口 エレベーター', 'Subway Chikushi Gate lift', '地铁 筑紫检票口 电梯'),
  [
    [airportPlatform, 'B3F', [8, 19]],
    [eastLiftHall, 'B1F', [8, 19]],
  ],
);

/** Nanakuma Line. */
for (const [number, high, flights] of [
  [1, -111, ['stairs', 'escalator']],
  [2, -97, ['stairs', 'escalator']],
  [3, -83, ['escalator']],
] as const) {
  bank(
    `subway-nanakuma-${number}`,
    nanakumaPlatform,
    nanakumaHall,
    names(
      `地下鉄 七隈線ホーム連絡${number}`,
      `Subway Nanakuma Line platform, way ${number}`,
      `地铁 七隈线站台 连接 ${number}`,
    ),
    [-24, high - 5],
    [-24, high],
    flights,
  );
}
lift(
  'subway-nanakuma-lift',
  names(
    '地下鉄 七隈線ホーム エレベーター',
    'Subway Nanakuma Line platform lift',
    '地铁 七隈线站台 电梯',
  ),
  [
    [nanakumaPlatform, 'B5F', [-24, -106]],
    [nanakumaHall, 'B4F', [-24, -106]],
  ],
);
