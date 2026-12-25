import { sector } from './model.ts';
import {
  cityMap,
  jrMap,
  keikyuMap,
  minatomiraiMap,
  names,
  sotetsuMap,
  tokyuMap,
  transferGuide,
} from './sources.ts';

/** Passages owned by the city, JR or the railways together, and the streets at each exit. */
export const passages = sector([
  cityMap.id,
  jrMap.id,
  tokyuMap.id,
  minatomiraiMap.id,
  keikyuMap.id,
  transferGuide.id,
]);

export const southPassage = passages.area(
  'south-passage',
  'B1F',
  'unpaid',
  'passage',
  names('みなみ通路', 'South Passage', '南通道'),
  [-49, -24, -42, 48],
  { manager: 'public-road' },
);
export const centralPassage = passages.area(
  'central-passage',
  'B1F',
  'unpaid',
  'passage',
  names('中央通路', 'Central Passage', '中央通道'),
  [-6, -26, 6, 52],
  { manager: 'railway' },
);
export const northPassage = passages.area(
  'north-passage',
  'B1F',
  'unpaid',
  'passage',
  names('きた通路', 'North Passage', '北通道'),
  [36, -16, 43, 52],
  { manager: 'public-road' },
);
export const keikyuPassage = passages.area(
  'keikyu-passage',
  'B1F',
  'unpaid',
  'passage',
  names('京急連絡通路', 'Keikyu Passage', '京急连接通道'),
  [-42, 40, -6, 44],
);
const northEastPassage = passages.area(
  'north-east-passage',
  'B1F',
  'unpaid',
  'passage',
  names('きた東口B方面 通路', 'Passage to North East Exit B', '北东出口B方向 通道'),
  [24, 45, 36, 50],
);
export const cialFloor = passages.area(
  'cial-floor',
  'B1F',
  'unpaid',
  'concourse',
  names('CIAL横浜 地下1階', 'CIAL Yokohama B1F', 'CIAL横滨 B1F'),
  [6, -16, 22, -6],
  { manager: 'commercial' },
);
/** B2F, straight above the Tokyu and Minatomirai Line gates. */
const linkPassage = passages.area(
  'north-south-passage',
  'B2F',
  'unpaid',
  'passage',
  names('南北連絡通路', 'North–South Passage', '南北连接通道'),
  [-49, -18, 41, -8],
  { manager: 'railway' },
);
export const tokyuSouthFree = passages.area(
  'tokyu-south-free',
  'B3F',
  'unpaid',
  'concourse',
  names(
    '東急・みなとみらい線 南改札前',
    'Tokyu / Minatomirai South Gate lobby',
    '东急・港未来线 南检票口外',
  ),
  [-14, -26, -4, -7],
);
export const tokyuMainFree = passages.area(
  'tokyu-main-free',
  'B3F',
  'unpaid',
  'concourse',
  names(
    '東急・みなとみらい線 正面改札前',
    'Tokyu / Minatomirai Main Gate lobby',
    '东急・港未来线 正面检票口外',
  ),
  [22, -19, 38, -7],
);

export const westPlaza = passages.area(
  'west-plaza',
  '1F',
  'unpaid',
  'concourse',
  names('西口 1階', 'West Exit 1F', '西出口 1F'),
  [-12, -42, 16, -14],
);
const eastPlaza = passages.area(
  'east-plaza',
  '1F',
  'unpaid',
  'concourse',
  names('東口 1階', 'East Exit 1F', '东出口 1F'),
  [-10, 42, 22, 58],
);
const southEastPlaza = passages.area(
  'south-east-plaza',
  '1F',
  'unpaid',
  'concourse',
  names('みなみ東口 1階', 'South East Exit 1F', 'みなみ東口 1F'),
  [-52, 50, -38, 58],
);
const northWestPlaza = passages.area(
  'north-west-plaza',
  '1F',
  'unpaid',
  'concourse',
  names('きた西口 1階', 'North West Exit 1F', '北西出口 1F'),
  [34, -30, 46, -13],
);
const northEastPlazaA = passages.area(
  'north-east-plaza-a',
  '1F',
  'unpaid',
  'concourse',
  names('きた東口A 1階', 'North East Exit A 1F', '北东出口A 1F'),
  [36, 48, 48, 60],
);
const northEastPlazaB = passages.area(
  'north-east-plaza-b',
  '1F',
  'unpaid',
  'concourse',
  names('きた東口B 1階', 'North East Exit B 1F', '北东出口B 1F'),
  [23, 46, 35, 60],
);

// The guide sends wheelchair users along ramps on the whole Keikyu Passage, about 90 m of it sloping.
passages.walk('south-passage-keikyu-passage', southPassage, keikyuPassage, true, {
  ways: ['ramp'],
});
passages.walk('keikyu-passage-central-passage', keikyuPassage, centralPassage, true, {
  ways: ['ramp'],
});
passages.walk('north-passage-north-east-passage', northPassage, northEastPassage);
passages.walk(
  'central-passage-cial-floor',
  centralPassage,
  cialFloor,
  null,
  { connection: 'inferred' },
  'The JR plan shows the Cial Gate opening onto the shopping floor beside the Central Passage but does not draw the way between them.',
);

// Central Passage: West Exit, B2F and the lifts beside the West Exit stairs.
passages.bank(
  'west-exit',
  centralPassage,
  westPlaza,
  names('西口 大階段', 'West Exit main stairs', '西出口 主楼梯'),
  [0, -20],
  [0, -27],
  ['stairs', 'escalator'],
);
passages.lift(
  'west-lift-b3f',
  names('西口 1F–B3F エレベーター', 'West Exit 1F–B3F lift', '西出口 1F–B3F 电梯'),
  [
    [tokyuSouthFree, 'B3F', -5, -24],
    [centralPassage, 'B1F', -5, -24],
    [westPlaza, '1F', -5, -24],
  ],
  {
    note: 'JR, Tokyu and the accessibility guide give the stops as 1F, B1F and B3F. The Sotetsu plan also draws a B2F stop, which is not modelled.',
  },
);
passages.lift(
  'west-lift-b1f',
  names(
    '西口 1F–B1F エレベーター（南側）',
    'West Exit 1F–B1F lift (south)',
    '西出口 1F–B1F 电梯（南侧）',
  ),
  [
    [centralPassage, 'B1F', -5, -19.5],
    [westPlaza, '1F', -5, -19.5],
  ],
);
passages.lift(
  'west-lift-north',
  names(
    '西口 1F–B1F エレベーター（北側）',
    'West Exit 1F–B1F lift (north)',
    '西出口 1F–B1F 电梯（北侧）',
  ),
  [
    [centralPassage, 'B1F', 4.8, -24],
    [westPlaza, '1F', 4.8, -24],
  ],
  {
    note: 'The city plan shows the same shaft continuing to 3F inside the shopping building; upper stops are outside the model.',
  },
);
passages.bank(
  'central-b2f-south',
  linkPassage,
  centralPassage,
  names('中央通路 南側 B2F連絡', 'Central Passage south to B2F', '中央通道 南侧 通往 B2F'),
  [-9.5, -12],
  [-5, -14],
  ['stairs', 'escalator'],
);
passages.bank(
  'central-b2f-north',
  linkPassage,
  centralPassage,
  names('中央通路 北側 B2F連絡', 'Central Passage north to B2F', '中央通道 北侧 通往 B2F'),
  [9.5, -12],
  [4.8, -14],
  ['stairs', 'escalator'],
);

// Central Passage: East Exit.
passages.bank(
  'east-exit',
  centralPassage,
  eastPlaza,
  names('東口', 'East Exit', '东出口'),
  [4.8, 50],
  [8, 54],
  ['stairs'],
);
passages.lift(
  'east-lift',
  names('東口 エレベーター', 'East Exit lift', '东出口 电梯'),
  [
    [centralPassage, 'B1F', -5, 50],
    [eastPlaza, '1F', -5, 50],
  ],
  { note: 'The city plan and the accessibility guide also list a B2F stop, on the Porta side.' },
);
passages.bank(
  'east-exit-keikyu',
  centralPassage,
  eastPlaza,
  names(
    '京急線 中央改札横 1F連絡',
    'Stairs to 1F beside the Keikyu Central Gate',
    '京急中央检票口旁 通往 1F',
  ),
  [4.8, 41],
  [9, 45],
  ['stairs'],
);

// B2F passage: both Tokyu / Minatomirai lobbies below, South and North passages above.
passages.bank(
  'tokyu-south-b2f',
  tokyuSouthFree,
  linkPassage,
  names('東急 南改札前 B2F連絡', 'Tokyu South Gate lobby to B2F', '东急 南检票口外 通往 B2F'),
  [-12, -10],
  [-16, -12],
  ['stairs', 'escalator'],
);
passages.bank(
  'tokyu-main-b2f-south',
  tokyuMainFree,
  linkPassage,
  names(
    '東急 正面改札前 B2F連絡（南側）',
    'Tokyu Main Gate lobby to B2F (south)',
    '东急 正面检票口外 通往 B2F（南侧）',
  ),
  [25, -10],
  [20, -12],
  ['stairs', 'escalator'],
);
passages.bank(
  'tokyu-main-b2f-north',
  tokyuMainFree,
  linkPassage,
  names(
    '東急 正面改札前 B2F連絡（北側）',
    'Tokyu Main Gate lobby to B2F (north)',
    '东急 正面检票口外 通往 B2F（北侧）',
  ),
  [33, -10],
  [28, -12],
  ['stairs', 'escalator'],
);
passages.lift(
  'north-lift-b3f',
  names('きた通路 B1F–B3F エレベーター', 'North Passage B1F–B3F lift', '北通道 B1F–B3F 电梯'),
  [
    [tokyuMainFree, 'B3F', 37, -9.5],
    [linkPassage, 'B2F', 37, -9.5],
    [northPassage, 'B1F', 37, -9.5],
  ],
);
passages.bank(
  'north-b2f',
  linkPassage,
  northPassage,
  names('きた通路 B2F連絡', 'North Passage to B2F', '北通道 通往 B2F'),
  [37, -15],
  [41.5, -8],
  ['stairs', 'escalator'],
);
passages.bank(
  'south-b2f',
  linkPassage,
  southPassage,
  names('みなみ通路 B2F連絡', 'South Passage to B2F', '南通道 通往 B2F'),
  [-38, -11],
  [-43.5, -6.5],
  ['stairs', 'escalator'],
);
passages.lift(
  'south-lift-b2f',
  names('みなみ通路 B1F–B2F エレベーター', 'South Passage B1F–B2F lift', '南通道 B1F–B2F 电梯'),
  [
    [linkPassage, 'B2F', -43.5, -12],
    [southPassage, 'B1F', -43.5, -12],
  ],
);

// The other exits.
passages.bank(
  'south-east-exit',
  southPassage,
  southEastPlaza,
  names('みなみ東口', 'South East Exit', 'みなみ東口'),
  [-45.5, 46.5],
  [-45.5, 53],
  ['stairs'],
);
passages.bank(
  'north-west-exit',
  northPassage,
  northWestPlaza,
  names('きた西口', 'North West Exit', '北西出口'),
  [41.5, -14.5],
  [41.5, -21],
  ['stairs', 'escalator'],
);
passages.lift(
  'north-west-lift',
  names('きた西口 エレベーター', 'North West Exit lift', '北西出口 电梯'),
  [
    [northPassage, 'B1F', 37, -14.5],
    [northWestPlaza, '1F', 37, -14.5],
  ],
  {
    note: 'The city plan and the accessibility guide also list a 2F stop; where it leads is not stated.',
  },
);
passages.bank(
  'north-east-exit-a',
  northPassage,
  northEastPlazaA,
  names('きた東口A', 'North East Exit A', '北东出口A'),
  [41.5, 49],
  [41.5, 55],
  ['stairs', 'escalator'],
);
passages.lift(
  'north-east-lift-a',
  names('きた東口A エレベーター', 'North East Exit A lift', '北东出口A 电梯'),
  [
    [northPassage, 'B1F', 37, 49.5],
    [northEastPlazaA, '1F', 37, 49.5],
  ],
);
passages.bank(
  'north-east-exit-b',
  northEastPassage,
  northEastPlazaB,
  names('きた東口B', 'North East Exit B', '北东出口B'),
  [27, 48],
  [27, 55],
  ['stairs'],
);
passages.lift(
  'north-east-lift-b',
  names('きた東口B エレベーター', 'North East Exit B lift', '北东出口B 电梯'),
  [
    [northEastPassage, 'B1F', 31, 48],
    [northEastPlazaB, '1F', 31, 48],
  ],
  { note: 'The city plan also lists a B2F stop at North East Exit C, which is not modelled.' },
);

passages.entrance('west-exit', westPlaza, names('西口', 'West Exit', '西出口'), 2, -39);
passages.entrance('east-exit', eastPlaza, names('東口', 'East Exit', '东出口'), 6, 56.5);
passages.entrance(
  'south-east-exit',
  southEastPlaza,
  names('みなみ東口', 'South East Exit', 'みなみ東口'),
  -45,
  56.5,
);
passages.entrance(
  'north-west-exit',
  northWestPlaza,
  names('きた西口', 'North West Exit', '北西出口'),
  40,
  -28.5,
);
passages.entrance(
  'north-east-exit-a',
  northEastPlazaA,
  names('きた東口A', 'North East Exit A', '北东出口A'),
  44,
  58.5,
);
passages.entrance(
  'north-east-exit-b',
  northEastPlazaB,
  names('きた東口B', 'North East Exit B', '北东出口B'),
  29,
  58.5,
);

/** JOINUS, the Sotetsu building: 1F street, 2F gate lobby and the South West Exit. */
export const joinus = sector([sotetsuMap.id, cityMap.id, jrMap.id, transferGuide.id]);

export const joinus1f = joinus.area(
  'joinus-1f',
  '1F',
  'unpaid',
  'concourse',
  names('ジョイナス 1階通路', 'JOINUS 1F walkway', 'JOINUS 1F 通道'),
  [-48, -44, -12, -18],
  { manager: 'commercial' },
);
export const sotetsuLobby = joinus.area(
  'sotetsu-2f-lobby',
  '2F',
  'unpaid',
  'concourse',
  names('相鉄線 2階改札前', 'Sotetsu 2F Gate lobby', '相铁线 2F 检票口外'),
  [-27, -36, -6, -14],
);
/** Where the Sotetsu 1F gate opens, with the subway’s Exit 5 stairs and lift. */
export const southWestPlaza = joinus.area(
  'south-west-plaza',
  '1F',
  'unpaid',
  'concourse',
  names('みなみ西口 1階', 'South West Exit 1F', 'みなみ西口 1F'),
  [-62, -56, -30, -44],
);
export const gobangai = joinus.area(
  'gobangai-street',
  '1F',
  'unpaid',
  'concourse',
  names('五番街口前', 'Street at the Gobangai Gate', '五番街口外'),
  [-70, -40, -64, -24],
  { manager: 'public-road' },
);

joinus.walk('joinus-1f-west-plaza', joinus1f, westPlaza);
joinus.walk('joinus-1f-south-west-plaza', joinus1f, southWestPlaza);
joinus.walk(
  'gobangai-street-south-west-plaza',
  gobangai,
  southWestPlaza,
  null,
  { connection: 'inferred' },
  'Both are at street level on the south-west side; no plan draws the pavement between them.',
);
joinus.bank(
  'south-passage-joinus',
  southPassage,
  joinus1f,
  names('みなみ通路 1F連絡', 'South Passage to 1F', '南通道 通往 1F'),
  [-46.8, -20.5],
  [-44, -28],
  [
    'stairs',
    {
      kind: 'escalator',
      note: 'Runs down only from the first train to 09:30 on weekdays, both ways at other times.',
    },
  ],
);
joinus.bank(
  'south-passage-sotetsu',
  southPassage,
  sotetsuLobby,
  names('みなみ通路 相鉄線2F連絡', 'South Passage to Sotetsu 2F', '南通道 通往相铁线 2F'),
  [-43.5, -17],
  [-25, -16],
  ['stairs', 'escalator'],
  ['B1F', '2F'],
);
joinus.bank(
  'central-passage-sotetsu',
  centralPassage,
  sotetsuLobby,
  names('中央通路 相鉄線2F連絡', 'Central Passage to Sotetsu 2F', '中央通道 通往相铁线 2F'),
  [-5, -8],
  [-16, -16],
  ['stairs', 'escalator'],
  ['B1F', '2F'],
);
joinus.bank(
  'west-plaza-sotetsu',
  westPlaza,
  sotetsuLobby,
  names('西口 相鉄線2F連絡', 'West Exit to Sotetsu 2F', '西出口 通往相铁线 2F'),
  [-3, -33],
  [-8, -33],
  ['stairs', 'escalator'],
);
joinus.lift(
  'joinus-lift',
  names('ジョイナス エレベーター', 'JOINUS lift', 'JOINUS 电梯'),
  [
    [joinus1f, '1F', -16, -24],
    [sotetsuLobby, '2F', -16, -24],
  ],
  { hoursNote: '07:00–23:00 JST' },
);
joinus.entrance(
  'south-west-exit',
  southWestPlaza,
  names('みなみ西口（相鉄口）', 'South West Exit (Sotetsu)', 'みなみ西口（相鉄口）'),
  -36,
  -54.5,
);
