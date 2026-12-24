import type { PlatformTrack } from '@senkiro/contracts';
import { type Bounds, buffer, installed, sector, service, track } from './model.ts';
import {
  marunouchiCentralLobby,
  marunouchiNorthLobby,
  marunouchiSouthLobby,
  marunouchiUnderground,
  northUnderpass,
  yaesuConcourse,
  yaesuUnderground,
} from './public.ts';
import { accessGuide, jrMap, jrMapEn, names } from './sources.ts';

/** JR East conventional lines above ground: tracks 1–10, the 1F passages and the B1F concourses. */
export const jrEast = sector([jrMap.id, jrMapEn.id, accessGuide.id], 'jr-east-tokyo');
const { area, bank, gate, lift, walk } = jrEast;
const paid = 'paid:jr-east';

const chuo = service(
  'jr-east-chuo-rapid',
  names(
    '御茶ノ水・新宿・立川方面',
    'Toward Ochanomizu, Shinjuku and Tachikawa',
    '往御茶之水、新宿、立川',
  ),
);
const keihinNorth = service(
  'jr-east-keihin-tohoku',
  names('上野・大宮方面', 'Toward Ueno and Omiya', '往上野、大宫'),
);
const keihinSouth = service(
  'jr-east-keihin-tohoku',
  names('蒲田・関内方面', 'Toward Kamata and Kannai', '往蒲田、关内'),
);
const yamanoteUeno = service(
  'jr-east-yamanote',
  names('上野・池袋方面', 'Toward Ueno and Ikebukuro', '往上野、池袋'),
);
const yamanoteShinagawa = service(
  'jr-east-yamanote',
  names('品川・渋谷方面', 'Toward Shinagawa and Shibuya', '往品川、涩谷'),
);
const uenoTokyo = [
  service('jr-east-joban', names('上野・水戸方面', 'Toward Ueno and Mito', '往上野、水户')),
  service(
    'jr-east-utsunomiya',
    names('上野・大宮・宇都宮方面', 'Toward Ueno, Omiya and Utsunomiya', '往上野、大宫、宇都宫'),
  ),
  service(
    'jr-east-takasaki',
    names('上野・大宮・高崎方面', 'Toward Ueno, Omiya and Takasaki', '往上野、大宫、高崎'),
  ),
];
const tokaido = service(
  'jr-east-tokaido',
  names(
    '品川・横浜・小田原・熱海・伊東方面',
    'Toward Shinagawa, Yokohama, Odawara, Atami and Ito',
    '往品川、横滨、小田原、热海、伊东',
  ),
);

/** 2F, from Marunouchi (z−) to Yaesu (z+). Every island is 4 units deep with 4 units of track between. */
function island(pair: string, [x0, z0, x1, z1]: Bounds, tracks: PlatformTrack[], south = false) {
  const [a, b] = pair.split('-');
  return area(
    `jr-east-platform-${pair}`,
    '2F',
    paid,
    'platform',
    names(
      `JR東日本 ${a}・${b}番のりば`,
      `JR East Platforms ${a}·${b}`,
      `JR东日本 ${a}·${b} 号站台`,
    ),
    [x0, z0, x1, z1],
    { tracks, ...(south ? { terminus: buffer('x-', jrMap.id) } : {}) },
  );
}
export const islands = {
  '1-2': island(
    '1-2',
    [-44, -36, 50, -32],
    [track('1', 'z-', [chuo]), track('2', 'z+', [chuo])],
    true,
  ),
  '3-4': island(
    '3-4',
    [-50, -28, 44, -24],
    [track('3', 'z-', [keihinNorth], installed()), track('4', 'z+', [yamanoteUeno], installed())],
  ),
  '5-6': island(
    '5-6',
    [-50, -20, 44, -16],
    [
      track('5', 'z-', [yamanoteShinagawa], installed()),
      track('6', 'z+', [keihinSouth], installed()),
    ],
  ),
  '7-8': island(
    '7-8',
    [-50, -12, 44, -8],
    [track('7', 'z-', uenoTokyo), track('8', 'z+', uenoTokyo)],
  ),
  '9-10': island(
    '9-10',
    [-50, -4, 44, 0],
    [track('9', 'z-', [tokaido]), track('10', 'z+', [tokaido])],
  ),
};

/** Three passages under the tracks, joined by a corridor on each side. All lie on JR East's step-free line. */
const inside = (
  slug: string,
  floor: '1F' | 'B1F',
  kind: 'concourse' | 'passage',
  label: ReturnType<typeof names>,
  bounds: Bounds,
) => area(`jr-east-${slug}`, floor, paid, kind, label, bounds);

const westCorridor = inside(
  'west-corridor',
  '1F',
  'passage',
  names('JR 丸の内側 改札内通路', 'JR Marunouchi-side corridor', 'JR 丸之内侧 检票口内通道'),
  [-40, -44, 34, -40],
);
const southPassage = inside(
  'south-passage',
  '1F',
  'passage',
  names('JR 南通路', 'JR Southern Passage', 'JR 南通道'),
  [-40, -40, -28, 2],
);
const centralPassage = inside(
  'central-passage',
  '1F',
  'passage',
  names('JR 中央通路', 'JR Central Passage', 'JR 中央通道'),
  [-8, -40, 4, 2],
);
const liftPassage = inside(
  'lift-passage',
  '1F',
  'passage',
  names('JR エレベーター前通路', 'JR lift passage', 'JR 电梯前通道'),
  [10, -40, 16, 2],
);
const northPassage = inside(
  'north-passage',
  '1F',
  'passage',
  names('JR 北通路', 'JR Northern Passage', 'JR 北通道'),
  [24, -40, 34, 2],
);
export const eastCorridor = inside(
  'east-corridor',
  '1F',
  'passage',
  names(
    'JR 新幹線のりかえ口前 通路',
    'JR corridor to the Shinkansen gates',
    'JR 新干线换乘口前 通道',
  ),
  [-40, 2, 34, 5],
);
export const yaesuSouthHall = inside(
  'yaesu-south-hall',
  '1F',
  'concourse',
  names('JR 八重洲南口 改札内', 'JR Yaesu South Exit concourse', 'JR 八重洲南口 检票口内'),
  [-40, 5, -30, 46],
);
export const yaesuCentralHall = inside(
  'yaesu-central-hall',
  '1F',
  'concourse',
  names('JR 八重洲中央口 改札内', 'JR Yaesu Central Exit concourse', 'JR 八重洲中央口 检票口内'),
  [-6, 5, 2, 46],
);
const yaesuNorthHall = inside(
  'yaesu-north-hall',
  '1F',
  'concourse',
  names('JR 八重洲北口 改札内', 'JR Yaesu North Exit concourse', 'JR 八重洲北口 检票口内'),
  [26, 5, 34, 46],
);
export const connectingPassage = inside(
  'yaesu-connecting-passage',
  '1F',
  'passage',
  names('JR 八重洲連絡通路', 'JR Yaesu Connecting Passage', 'JR 八重洲连接通道'),
  [-56, 5, -41, 12],
);
for (const [slug, passage, hall] of [
  ['south', southPassage, yaesuSouthHall],
  ['central', centralPassage, yaesuCentralHall],
  ['north', northPassage, yaesuNorthHall],
] as const) {
  walk(`jr-east-west-corridor-${slug}`, westCorridor, passage);
  walk(`jr-east-${slug}-east-corridor`, passage, eastCorridor);
  walk(`jr-east-east-corridor-yaesu-${slug}`, eastCorridor, hall);
}
walk('jr-east-west-corridor-lifts', westCorridor, liftPassage);
walk('jr-east-lifts-east-corridor', liftPassage, eastCorridor);
walk('jr-east-yaesu-south-connecting', yaesuSouthHall, connectingPassage);

/* B1F */
export const marunouchiHall = inside(
  'marunouchi-underground-hall',
  'B1F',
  'concourse',
  names('JR 丸の内地下 改札内', 'JR Marunouchi underground concourse', 'JR 丸之内地下 检票口内'),
  [-30, -55, 24, -41],
);
const centralUnderpass = inside(
  'central-underpass',
  'B1F',
  'passage',
  names('JR 中央地下通路', 'JR Central Underpass', 'JR 中央地下通道'),
  [-8, -41, 1, 5],
);
const gransta = inside(
  'gransta',
  'B1F',
  'concourse',
  names(
    'JR グランスタ東京 スクエア ゼロ',
    'JR Gransta Tokyo, Square Zero',
    'JR GRANSTA 东京 SQUARE ZERO',
  ),
  [2, -30, 24, 5],
);
const luggageHall = inside(
  'luggage-hall',
  'B1F',
  'concourse',
  names('JR 手荷物預り所 前', 'JR baggage room hall', 'JR 行李寄存处前'),
  [-22, -22, -9, -8],
);
const silverBell = inside(
  'silver-bell',
  'B1F',
  'concourse',
  names('JR 銀の鈴広場', 'JR Gin-no-suzu Square', 'JR 银铃广场'),
  [-8, 5.5, 1, 32],
);
walk(
  'jr-east-marunouchi-central-underpass',
  marunouchiHall,
  centralUnderpass,
  true,
  { ways: ['ramp'] },
  'JR East draws a slope between the two; both are marked B1F.',
);
walk('jr-east-central-underpass-gransta', centralUnderpass, gransta);
walk(
  'jr-east-central-underpass-luggage',
  centralUnderpass,
  luggageHall,
  null,
  {},
  'The JR East step-free line does not enter this side hall.',
);
walk('jr-east-central-underpass-silver-bell', centralUnderpass, silverBell);

/** Ticket gates of the conventional lines. Names follow the JR East plan. */
const gates = [
  [
    'marunouchi-south',
    marunouchiSouthLobby,
    westCorridor,
    '丸の内南口',
    'Marunouchi South Exit',
    '丸之内南口',
    -30,
    -44,
  ],
  [
    'marunouchi-central',
    marunouchiCentralLobby,
    westCorridor,
    '丸の内中央口',
    'Marunouchi Central Exit',
    '丸之内中央口',
    -2,
    -44,
    'IC cards only.',
  ],
  [
    'marunouchi-north',
    marunouchiNorthLobby,
    westCorridor,
    '丸の内北口',
    'Marunouchi North Exit',
    '丸之内北口',
    28,
    -44,
  ],
  [
    'yaesu-south',
    yaesuConcourse,
    yaesuSouthHall,
    '八重洲南口',
    'Yaesu South Exit',
    '八重洲南口',
    -35,
    46.5,
  ],
  [
    'yaesu-central',
    yaesuConcourse,
    yaesuCentralHall,
    '八重洲中央口',
    'Yaesu Central Exit',
    '八重洲中央口',
    -2,
    46.5,
  ],
  [
    'yaesu-north',
    yaesuConcourse,
    yaesuNorthHall,
    '八重洲北口',
    'Yaesu North Exit',
    '八重洲北口',
    30,
    46.5,
  ],
  [
    'marunouchi-underground-south',
    marunouchiUnderground,
    marunouchiHall,
    '丸の内地下南口',
    'Marunouchi South Exit (Underground)',
    '丸之内地下南口',
    -25,
    -55.5,
    'JR East asks wheelchair users to call from the intercom at this gate.',
  ],
  [
    'marunouchi-underground-central',
    marunouchiUnderground,
    marunouchiHall,
    '丸の内地下中央口',
    'Marunouchi Central Exit (Underground)',
    '丸之内地下中央口',
    -2,
    -55.5,
  ],
  [
    'marunouchi-underground-north',
    marunouchiUnderground,
    marunouchiHall,
    '丸の内地下北口',
    'Marunouchi North Exit (Underground)',
    '丸之内地下北口',
    20,
    -55.5,
  ],
  [
    'gransta-north',
    northUnderpass,
    gransta,
    'グランスタ地下北口',
    'GRANSTA Underground North Exit',
    'GRANSTA 地下北口',
    26,
    -10,
    'IC cards only.',
  ],
  [
    'yaesu-underground-central',
    yaesuUnderground,
    silverBell,
    '八重洲地下中央口',
    'Yaesu Central Exit (Underground)',
    '八重洲地下中央口',
    -3,
    32.5,
  ],
] as const;
for (const [slug, outside, hall, ja, en, zh, x, z, note] of gates) {
  gate(
    `jr-east-${slug}-gate`,
    outside,
    hall,
    names(`JR東日本 ${ja} 改札`, `JR East ${en} gate`, `JR东日本 ${zh} 检票口`),
    { x, z },
    true,
    note ? { note } : {},
  );
}

type Island = keyof typeof islands;
/** Centre line of each island. */
const centre: Record<Island, number> = {
  '1-2': -34,
  '3-4': -26,
  '5-6': -18,
  '7-8': -10,
  '9-10': -2,
};
const spots = {
  south: names('南通路側', 'Southern Passage', '南通道侧'),
  'south-centre': names('中央通路 南側', 'Central Passage, south side', '中央通道 南侧'),
  'north-centre': names('中央通路 北側', 'Central Passage, north side', '中央通道 北侧'),
  lifts: names('エレベーター前通路側', 'lift passage', '电梯前通道侧'),
  north: names('北通路側', 'Northern Passage', '北通道侧'),
  'far-north': names('北端', 'north end', '北端'),
};
type Spot = keyof typeof spots;
const label = (island: Island, spot: ReturnType<typeof names>) =>
  names(
    `JR ${island.replace('-', '・')}番線 ${spot.ja}`,
    `JR Tracks ${island.replace('-', '·')} ${spot.en}`,
    `JR ${island.replace('-', '·')} 号线 ${spot.zh}`,
  );
type Stairway = readonly [
  spot: Spot,
  low: number,
  high: number,
  flights: readonly ('stairs' | 'escalator')[],
  offset?: number,
];
const both = ['stairs', 'escalator'] as const;
/** 1F to 2F. M2F lies under the Shinkansen only, so every flight declares its span. */
const flights: Record<Island, readonly Stairway[]> = {
  '1-2': [
    ['south', -29, -20.5, ['escalator']],
    ['south-centre', -7, -15.5, ['escalator']],
    ['north-centre', 3, 9.5, ['escalator']],
    ['lifts', 15, 21.5, ['escalator']],
    ['north', 33, 41, ['escalator'], -1],
    ['far-north', 33, 44, ['stairs'], 1],
  ],
  '3-4': [
    ['south', -29, -20.5, ['stairs']],
    ['south-centre', -7, -15.5, both],
    ['north-centre', 3, 9.5, both],
    ['north', 25, 18, both],
  ],
  '5-6': [
    ['south', -29, -20.5, ['stairs']],
    ['south-centre', -7, -15.5, both],
    ['north-centre', 3, 9.5, both],
    ['north', 25, 18, both],
  ],
  '7-8': [
    ['south', -29, -20.5, both],
    ['south-centre', -7, -15.5, both],
    ['north-centre', 3, 9.5, both],
    ['north', 25, 18, ['escalator']],
    ['far-north', 33, 41.5, ['stairs']],
  ],
  '9-10': [
    ['south', -29, -20.5, both],
    ['south-centre', -7, -15.5, both],
    ['north', 25, 18, ['escalator']],
    ['far-north', 33, 41.5, ['stairs']],
  ],
};
const foot: Record<Spot, typeof southPassage> = {
  south: southPassage,
  'south-centre': centralPassage,
  'north-centre': centralPassage,
  lifts: liftPassage,
  north: northPassage,
  'far-north': northPassage,
};
for (const island of Object.keys(islands) as Island[]) {
  for (const [spot, low, high, kinds, offset = 0] of flights[island]) {
    const z = centre[island] + offset;
    bank(
      `jr-east-${island}-${spot}`,
      foot[spot],
      islands[island],
      label(island, spots[spot]),
      [low, z],
      [high, z],
      kinds,
      ['1F', '2F'],
    );
  }
}

/** Lifts keep the letters printed on the JR East plan. */
for (const [letter, island] of [
  ['A', '1-2'],
  ['B', '3-4'],
  ['D', '5-6'],
  ['F', '7-8'],
] as const) {
  lift(`jr-east-lift-${letter.toLowerCase()}`, label(island, names(letter, letter, letter)), [
    [southPassage, '1F', -36, centre[island]],
    [islands[island], '2F', -36, centre[island]],
  ]);
}
for (const [letter, island, hall, passage, x] of [
  ['C', '3-4', gransta, liftPassage, 13],
  ['E', '5-6', gransta, liftPassage, 13],
  ['G', '7-8', gransta, liftPassage, 13],
  ['H', '9-10', centralUnderpass, centralPassage, 0],
] as const) {
  lift(`jr-east-lift-${letter.toLowerCase()}`, label(island, names(letter, letter, letter)), [
    [hall, 'B1F', x, centre[island]],
    [passage, '1F', x, centre[island]],
    [islands[island], '2F', x, centre[island]],
  ]);
}
lift(
  'jr-east-marunouchi-central-lift',
  names(
    'JR 丸の内中央口 改札内',
    'JR Marunouchi Central, inside the gates',
    'JR 丸之内中央口 检票口内',
  ),
  [
    [marunouchiHall, 'B1F', 8, -42],
    [westCorridor, '1F', 8, -42],
  ],
);
lift(
  'jr-east-shinkansen-gate-lift',
  names('JR 新幹線改札前', 'JR Shinkansen gates', 'JR 新干线检票口前'),
  [
    [gransta, 'B1F', 10, 3.5],
    [eastCorridor, '1F', 10, 3.5],
  ],
);

/* B1F to 1F inside the gates */
for (const [slug, lower, upper, text, low, high, kinds] of [
  [
    'central-passage-stairs',
    marunouchiHall,
    westCorridor,
    names('JR 中央通路階段', 'JR Central Passage Stairway', 'JR 中央通道楼梯'),
    [-2, -43],
    [4, -42],
    both,
  ],
  [
    'central-passage-escalator',
    centralUnderpass,
    centralPassage,
    names('JR 中央通路 地下1階', 'JR Central Passage to B1F', 'JR 中央通道 B1F'),
    [-2, -15],
    [-2, -22],
    ['escalator'],
  ],
  [
    'gransta-west-stairs',
    gransta,
    liftPassage,
    names('JR グランスタ 丸の内側', 'JR Gransta, Marunouchi side', 'JR GRANSTA 丸之内侧'),
    [6, -22],
    [11.5, -22],
    ['stairs'],
  ],
  [
    'gransta-escalator',
    gransta,
    liftPassage,
    names('JR グランスタ 中央', 'JR Gransta, centre', 'JR GRANSTA 中央'),
    [21, -22],
    [15, -22],
    ['escalator'],
  ],
  [
    'gransta-east-stairs',
    gransta,
    liftPassage,
    names('JR グランスタ 八重洲側', 'JR Gransta, Yaesu side', 'JR GRANSTA 八重洲侧'),
    [6, -6],
    [11.5, -6],
    ['stairs'],
  ],
  [
    'north-passage-stairs',
    gransta,
    northPassage,
    names('JR 北通路 丸の内側', 'JR Northern Passage, Marunouchi side', 'JR 北通道 丸之内侧'),
    [19, -14],
    [25, -14],
    ['stairs'],
  ],
  [
    'north-passage-escalator',
    gransta,
    northPassage,
    names('JR 北通路 八重洲側', 'JR Northern Passage, Yaesu side', 'JR 北通道 八重洲侧'),
    [19, -6],
    [25, -6],
    ['escalator'],
  ],
  [
    'luggage-stairs',
    luggageHall,
    centralPassage,
    names('JR 手荷物預り所 方面', 'JR baggage room way', 'JR 行李寄存处方向'),
    [-13, -14],
    [-7, -14],
    both,
  ],
  [
    'silver-bell-stairs',
    silverBell,
    yaesuCentralHall,
    names('JR 銀の鈴 方面', 'JR Gin-no-suzu way', 'JR 银铃方向'),
    [-2, 28],
    [-2, 35],
    both,
  ],
] as const) {
  bank(`jr-east-${slug}`, lower, upper, text, low, high, kinds);
}
