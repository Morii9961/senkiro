import type { LocalizedNames, StationPlace } from '@senkiro/contracts';
import type { Bounds } from '../hub-kit/hub-model.ts';
import { names } from '../hub-kit/hub-model.ts';
import {
  accessGuide,
  cityMap,
  hankyuMap,
  hanshinMap,
  kaiganMap,
  sector,
  seishinAccess,
  seishinMap,
  wardAccess,
} from './sources.ts';

/** Passages, deck and street outside every gate. */
export const passages = sector([
  cityMap.id,
  hanshinMap.id,
  hankyuMap.id,
  seishinMap.id,
  seishinAccess.id,
  kaiganMap.id,
  accessGuide.id,
  wardAccess.id,
]);
const { area, bank, entrance, lift, walk } = passages;

type OpenKind = 'concourse' | 'passage';
const open = (
  slug: string,
  floor: 'B1F' | '1F' | '2F',
  kind: OpenKind,
  label: LocalizedNames,
  bounds: Bounds,
) => area(slug, floor, 'unpaid', kind, label, bounds);

// Deck and gate floor.
export const hankyuWestLobby = open(
  'hankyu-west-lobby',
  '2F',
  'concourse',
  names('阪急 西改札前', 'Hankyu West Gate lobby', '阪急 西检票口外'),
  [-68, -11, -60, 0],
);
export const hankyuEastLobby = open(
  'hankyu-east-lobby',
  '2F',
  'concourse',
  names('阪急 東改札前', 'Hankyu East Gate lobby', '阪急 东检票口外'),
  [-22, -11, -6, 0],
);
export const jrWestLobby = open(
  'jr-west-lobby',
  '2F',
  'concourse',
  names('JR 西口改札前', 'JR West Gate lobby', 'JR 西口检票口外'),
  [-6, -11, 2, 6],
);
const deck = open(
  'west-deck',
  '2F',
  'passage',
  names(
    '神戸交通センタービル前デッキ',
    'Kobe Kotsu Center Building deck',
    '神戸交通センタービル前天桥',
  ),
  [-28, 0, -6, 14],
);
export const portLinerLobby = open(
  'port-liner-lobby',
  '2F',
  'concourse',
  names('ポートライナー 改札前デッキ', 'Port Liner gate deck', '港湾人工岛线 检票口外天桥'),
  [36, 8, 48, 22],
);
walk(
  'hankyu-jr-west',
  hankyuEastLobby,
  jrWestLobby,
  true,
  { ways: ['steps', 'ramp'] },
  'A slope beside the steps.',
);
walk(
  'jr-west-deck',
  jrWestLobby,
  deck,
  true,
  { ways: ['ramp'] },
  'The ward office describes a slope here.',
);

// Street. The city plan draws the step-free pavements and crossings between these places.
export const jrCentralSquare = open(
  'jr-central-square',
  '1F',
  'concourse',
  names('JR 中央口前', 'JR Central Gate square', 'JR 中央口外'),
  [-8, -11, 8, 8],
);
export const jrEastSquare = open(
  'jr-east-square',
  '1F',
  'concourse',
  names('JR 東口前', 'JR East Gate square', 'JR 东口外'),
  [30, -11, 50, 6],
);
const portLinerStreet = open(
  'port-liner-street',
  '1F',
  'concourse',
  names('ポートライナー三宮駅前 1階', 'Port Liner station front 1F', '港湾人工岛线三宫站前 1F'),
  [8, 6, 50, 24],
);
const worksCorner = open(
  'jr-works-corner',
  '1F',
  'concourse',
  names('JR 工事中仮階段前', 'JR temporary stairs corner', 'JR 施工临时楼梯口'),
  [-8, 8, 8, 20],
);
const hankyuWestStreet = open(
  'hankyu-west-street',
  '1F',
  'concourse',
  names('阪急 西口 1階', 'Hankyu west side 1F', '阪急 西口 1F'),
  [-68, -8, -56, 2],
);
const hankyuEastStreet = open(
  'hankyu-east-street',
  '1F',
  'concourse',
  names('阪急 東口 1階', 'Hankyu east side 1F', '阪急 东口 1F'),
  [-30, -13, -12, 6],
);
const kotsuStreet = open(
  'kotsu-center-street',
  '1F',
  'concourse',
  names('神戸交通センタービル 1階', 'Kobe Kotsu Center Building 1F', '神戸交通センタービル 1F'),
  [-30, 6, -12, 16],
);

function door(slug: string, parent: StationPlace, label: LocalizedNames, x: number, z: number) {
  entrance(
    slug,
    parent,
    names(`${label.ja}（地上）`, `${label.en} (street)`, `${label.zh}（地面）`),
    x,
    z,
  );
}
door('jr-central', jrCentralSquare, names('JR 中央口', 'JR Central Gate', 'JR 中央口'), -6.5, -9.5);
door('jr-east', jrEastSquare, names('JR 東口', 'JR East Gate', 'JR 东口'), 48.5, -9.5);
door(
  'port-liner',
  portLinerStreet,
  names('ポートライナー三宮駅', 'Port Liner Sannomiya Station', '港湾人工岛线三宫站'),
  48.5,
  22.5,
);
door(
  'hankyu-west',
  hankyuWestStreet,
  names('阪急 HW1・HW2出口', 'Hankyu Exits HW1 / HW2', '阪急 HW1・HW2 出口'),
  -66.5,
  0.5,
);
door(
  'hankyu-east',
  hankyuEastStreet,
  names('阪急 HE1出口', 'Hankyu Exit HE1', '阪急 HE1 出口'),
  -28.5,
  -11.5,
);
door(
  'kotsu-center',
  kotsuStreet,
  names('神戸交通センタービル', 'Kobe Kotsu Center Building', '神戸交通センタービル'),
  -28.5,
  14.5,
);

// Underground.
export const seishinWestLobby = open(
  'seishin-west-lobby',
  'B1F',
  'concourse',
  names('西神・山手線 西改札前', 'Seishin-Yamate Line West Gate lobby', '西神・山手线 西检票口外'),
  [-72, -32, -50, -26],
);
const seishinPassage = open(
  'seishin-passage',
  'B1F',
  'passage',
  names(
    '西神・山手線 東西連絡通路',
    'Seishin-Yamate Line gate passage',
    '西神・山手线 东西连接通道',
  ),
  [-50, -32, -38, -26],
);
export const seishinEastLobby = open(
  'seishin-east-lobby',
  'B1F',
  'concourse',
  names('西神・山手線 東改札前', 'Seishin-Yamate Line East Gate lobby', '西神・山手线 东检票口外'),
  [-38, -32, -12, -22],
);
const hankyuConnection = open(
  'hankyu-connection',
  'B1F',
  'concourse',
  names('阪急電車連絡口', 'Hankyu connection', '阪急连接口'),
  [-24, -22, -12, -4],
);
const subwayPassage = open(
  'subway-passage',
  'B1F',
  'passage',
  names('地下鉄連絡通路', 'Subway connecting passage', '地铁连接通道'),
  [-12, -32, -6, 20],
);
const santica = open(
  'santica',
  'B1F',
  'passage',
  names('さんちか', 'Santica', 'Santica'),
  [-12, 20, -4, 64],
);
const kotsuBasement = open(
  'kotsu-center-basement',
  'B1F',
  'concourse',
  names(
    '神戸交通センタービル 地下1階',
    'Kobe Kotsu Center Building B1F',
    '神戸交通センタービル B1F',
  ),
  [-28, 8, -12, 26],
);
export const hanshinWestLobby = open(
  'hanshin-west-lobby',
  'B1F',
  'concourse',
  names('阪神 西改札前', 'Hanshin West Gate lobby', '阪神 西检票口外'),
  [-4, 28, 4, 48],
);
const hanshinPassage = open(
  'hanshin-passage',
  'B1F',
  'passage',
  names('阪神 東西連絡通路', 'Hanshin gate passage', '阪神 东西连接通道'),
  [4, 43, 28, 48],
);
export const hanshinEastLobby = open(
  'hanshin-east-lobby',
  'B1F',
  'concourse',
  names('阪神 東改札前', 'Hanshin East Gate lobby', '阪神 东检票口外'),
  [28, 26, 38, 48],
);
const portLinerPassage = open(
  'port-liner-passage',
  'B1F',
  'passage',
  names('ポートライナー連絡通路', 'Port Liner connecting passage', '港湾人工岛线连接通道'),
  [28, 14, 50, 26],
);
export const kaiganLobby = open(
  'kaigan-lobby',
  'B1F',
  'concourse',
  names('海岸線 改札前', 'Kaigan Line gate lobby', '海岸线 检票口外'),
  [-30, 64, 32, 71],
);

const ground = 'Street-level route on the city plan.';
const crossing = `${ground} It crosses a road at a signal.`;
walk('jr-central-port-liner', jrCentralSquare, portLinerStreet, true, {}, ground);
walk('jr-east-port-liner', jrEastSquare, portLinerStreet, true, {}, ground);
walk('jr-works-crossing', worksCorner, jrCentralSquare, true, {}, crossing);
walk('kotsu-jr-crossing', kotsuStreet, jrCentralSquare, true, {}, crossing);
walk('hankyu-kotsu-street', hankyuEastStreet, kotsuStreet, true, {}, ground);
walk(
  'hankyu-west-east-street',
  hankyuWestStreet,
  hankyuEastStreet,
  null,
  { connection: 'inferred' },
  'Public streets run beside the Hankyu viaduct. No plan draws them, so the way is inferred.',
);
walk('seishin-west-passage', seishinWestLobby, seishinPassage);
walk('seishin-east-passage', seishinPassage, seishinEastLobby);
walk('seishin-hankyu', seishinEastLobby, hankyuConnection);
walk('seishin-subway-passage', seishinEastLobby, subwayPassage);
walk(
  'subway-passage-santica',
  subwayPassage,
  santica,
  null,
  {},
  'Both subway plans mark a step-free way towards this passage, but neither draws its middle.',
);
walk('kotsu-santica', kotsuBasement, santica);
walk('santica-hanshin', santica, hanshinWestLobby);
walk(
  'santica-kaigan',
  santica,
  kaiganLobby,
  null,
  { ways: ['ramp'] },
  'Slopes at the Kaigan Line end; Santica itself is not on the subway plan.',
);
walk('hanshin-west-passage', hanshinWestLobby, hanshinPassage);
walk(
  'hanshin-east-passage',
  hanshinPassage,
  hanshinEastLobby,
  false,
  {},
  'Several short flights of steps.',
);
walk('hanshin-port-liner', hanshinEastLobby, portLinerPassage);

// Ways between the floors outside the gates.
const flights = ['stairs', 'escalator'] as const;
const kotsu = names('神戸交通センタービル', 'Kobe Kotsu Center Building', '神戸交通センタービル');
lift(
  'kotsu-lift',
  kotsu,
  [
    [kotsuBasement, -24, 11.5],
    [kotsuStreet, -24, 11.5],
    [deck, -24, 11.5],
  ],
  { hoursNote: '07:00–23:00 JST', note: 'City lift 1.' },
);
bank(
  'kotsu-basement',
  kotsuBasement,
  kotsuStreet,
  names(
    '神戸交通センタービル 地下側',
    'Kobe Kotsu Center Building, underground side',
    '神戸交通センタービル 地下侧',
  ),
  [-16, 22],
  [-20, 14.5],
  ['stairs', { kind: 'escalator', hoursNote: '06:00–24:00 JST' }],
);
bank(
  'kotsu-deck',
  kotsuStreet,
  deck,
  names(
    '神戸交通センタービル デッキ側',
    'Kobe Kotsu Center Building, deck side',
    '神戸交通センタービル 天桥侧',
  ),
  [-15, 9],
  [-9, 9],
  flights,
);
lift(
  'hankyu-building-lift',
  names('神戸三宮阪急ビル', 'Hankyu Building', '神戸三宮阪急ビル'),
  [
    [hankyuConnection, -17, -7],
    [hankyuEastStreet, -17, -7],
    [hankyuEastLobby, -17, -7],
  ],
  { note: 'City lift 4. It also runs to 7F.' },
);
bank(
  'hankyu-he3',
  hankyuEastStreet,
  hankyuEastLobby,
  names('阪急 HE3出口', 'Hankyu Exit HE3', '阪急 HE3 出口'),
  [-18, -2],
  [-12, -2],
  flights,
);
bank(
  'hankyu-he2',
  hankyuConnection,
  hankyuEastStreet,
  names('阪急 HE2出口', 'Hankyu Exit HE2', '阪急 HE2 出口'),
  [-21, -11],
  [-25, -11],
  flights,
);
bank(
  'hankyu-hw',
  hankyuWestStreet,
  hankyuWestLobby,
  names('阪急 西口', 'Hankyu west side', '阪急 西口'),
  [-59, -3],
  [-64, -3],
  flights,
);
lift(
  'port-liner-lift',
  names('ポートライナー駅前', 'Port Liner station front', '港湾人工岛线站前'),
  [
    [portLinerPassage, 45, 18],
    [portLinerStreet, 45, 18],
    [portLinerLobby, 45, 18],
  ],
  { hoursNote: '04:35–24:55 JST', note: 'City lift 9.' },
);
bank(
  'port-liner-basement',
  portLinerPassage,
  portLinerStreet,
  names(
    'ポートライナー駅前 地下側',
    'Port Liner station front, underground side',
    '港湾人工岛线站前 地下侧',
  ),
  [36, 20],
  [31, 20],
  ['stairs', { kind: 'escalator', hoursNote: '07:00–23:00 JST' }],
);
bank(
  'jr-east-port-liner',
  jrEastSquare,
  portLinerLobby,
  names('JR東口・ポートライナー', 'JR East Gate / Port Liner', 'JR 东口・港湾人工岛线'),
  [41, 3],
  [41, 10],
  flights,
);
bank(
  'jr-works-stairs',
  hanshinWestLobby,
  worksCorner,
  names('JR 工事中仮階段', 'JR temporary stairs', 'JR 施工临时楼梯'),
  [0, 30],
  [0, 17],
  [
    {
      kind: 'stairs',
      note: 'Temporary stairs during the JR station-building works, as of 31 December 2025.',
    },
  ],
);

/** Street corners without a surveyed way to the other exits stand alone. */
function corner(slug: string, label: LocalizedNames, bounds: Bounds, x: number, z: number) {
  const place = open(`${slug}-street`, '1F', 'concourse', label, bounds);
  door(slug, place, label, x, z);
  return place;
}
const subwayExit = (ja: string, en: string, zh: string) =>
  names(`西神・山手線 ${ja}`, `Seishin-Yamate Line ${en}`, `西神・山手线 ${zh}`);
const west1 = corner(
  'seishin-west-1',
  subwayExit('西出口1', 'West Exit 1', '西出口1'),
  [-74, -24, -65, -16],
  -72.5,
  -17.5,
);
const east3 = corner(
  'seishin-east-3',
  subwayExit('東出口3', 'East Exit 3', '东出口3'),
  [-22, -36, -8, -26],
  -9.5,
  -34.5,
);
const east7 = corner(
  'seishin-east-7',
  subwayExit('東出口7', 'East Exit 7', '东出口7'),
  [-39, -28, -31, -18],
  -32.5,
  -19.5,
);
const east8 = corner(
  'seishin-east-8',
  subwayExit('東出口8', 'East Exit 8', '东出口8'),
  [-51, -36, -41, -26],
  -49.5,
  -34.5,
);
const hanshinSouth = corner(
  'hanshin-east',
  names('阪神 東口 南側', 'Hanshin East Gate, south side', '阪神 东口 南侧'),
  [28, 40, 38, 50],
  29.5,
  48.5,
);
const kaigan1 = corner(
  'kaigan-1',
  names(
    '海岸線 出口1・神戸国際会館',
    'Kaigan Line Exit 1 / Kobe Kokusai Kaikan',
    '海岸线 1 号出口・神戸国際会館',
  ),
  [3, 59, 17, 70],
  4.5,
  60.5,
);
const kaigan3 = corner(
  'kaigan-3',
  names(
    '海岸線 出口3・三宮ビル南館',
    'Kaigan Line Exit 3 / Sannomiya Building South',
    '海岸线 3 号出口・三宮ビル南館',
  ),
  [22, 57, 32, 67],
  30.5,
  58.5,
);

walk('east-3-jr', east3, jrCentralSquare, true, {}, ground);
walk('east-3-hankyu', east3, hankyuEastStreet, true, {}, crossing);

for (const [slug, from, to, x, z, note, hoursNote] of [
  ['seishin-east-3', seishinEastLobby, east3, -18, -29, 'City lift 7.', undefined],
  ['seishin-east-7', seishinEastLobby, east7, -35, -26, 'City lift 5.', '09:30–23:30 JST'],
  [
    'seishin-east-8',
    seishinPassage,
    east8,
    -45,
    -30,
    'City lift 6. A slope leads to it.',
    undefined,
  ],
  ['hanshin-east', hanshinEastLobby, hanshinSouth, 32, 45, 'City lift 10.', '04:35–24:55 JST'],
  [
    'kaigan-1',
    kaiganLobby,
    kaigan1,
    7,
    67,
    'The plan calls its upper stop the entrance.',
    undefined,
  ],
] as const) {
  lift(
    `${slug}-lift`,
    to.names,
    [
      [from, x, z],
      [to, x, z],
    ],
    { ...(hoursNote ? { hoursNote } : {}), note },
  );
}
for (const [slug, from, to, low, high, devices] of [
  ['seishin-west-1', seishinWestLobby, west1, [-68, -28], [-68, -22], ['stairs']],
  ['seishin-east-3', seishinEastLobby, east3, [-15, -25], [-13, -30], flights],
  ['seishin-east-7', seishinEastLobby, east7, [-34, -30], [-34, -23], ['stairs']],
  ['seishin-east-8', seishinPassage, east8, [-41, -28], [-43, -33], ['stairs']],
  ['hanshin-east', hanshinEastLobby, hanshinSouth, [36, 46], [36, 42], ['stairs']],
  ['kaigan-1', kaiganLobby, kaigan1, [14, 69], [14, 63], flights],
  ['kaigan-3', kaiganLobby, kaigan3, [28, 68], [26, 63], ['stairs']],
] as const) {
  bank(slug, from, to, to.names, low, high, devices);
}
