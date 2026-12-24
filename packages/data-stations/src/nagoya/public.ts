import type { StationPlace } from '@senkiro/contracts';
import { type Bounds, names } from '../hub-kit/hub-builder.ts';
import {
  aonamiMap,
  jrMap,
  kintetsuMap,
  kintetsuSubwayRoute,
  meitetsuMap,
  sector,
  subwayMap,
} from './sources.ts';

/** Streets, concourses and underground passages that no operator's gate closes off. */
export const publicWays = sector([jrMap.id, kintetsuMap.id, aonamiMap.id, meitetsuMap.id]);
const { area, entrance, walk } = publicWays;

const free = (
  slug: string,
  floor: '1F' | 'B1F',
  kind: StationPlace['kind'],
  label: [ja: string, en: string, zh: string],
  bounds: Bounds,
  note?: string,
) => area(slug, floor, 'unpaid', kind, names(...label), bounds, note ? { note } : {});

export const centralConcourse = free(
  'central-concourse',
  '1F',
  'concourse',
  ['中央コンコース', 'Central Concourse', '中央大厅'],
  [-7, -22, 7, 56],
);
export const frontConcourse = free(
  'sakuradori-side-concourse',
  '1F',
  'concourse',
  ['桜通口側 1階通路', '1F concourse, Sakuradori side', '樱通口侧 1 层通道'],
  [-46, -30, 46, -22],
);
export const taikoConcourse = free(
  'taiko-dori-side-concourse',
  '1F',
  'concourse',
  ['太閤通口側 1階通路', '1F concourse, Taiko-dori side', '太阁通口侧 1 层通道'],
  [-46, 56, 60, 64],
);
export const taikoSouthConcourse = free(
  'taiko-dori-south-concourse',
  '1F',
  'concourse',
  ['太閤通南口 改札外', 'Taiko-dori South concourse', '太阁通南口 检票口外'],
  [34, 38, 60, 56],
);
export const sakuradoriPlaza = free(
  'sakuradori-plaza',
  '1F',
  'concourse',
  ['桜通口 駅前', 'Sakuradori forecourt', '樱通口 站前'],
  [-26, -58, 24, -30],
);
export const busTerminal = free(
  'bus-terminal',
  '1F',
  'concourse',
  ['市バスターミナル側 1階', '1F, City Bus Terminal side', '市巴士总站侧 1 层'],
  [-46, -53, -26, -30],
  'JR Gate Tower and the bus terminal floor. Only the ways down to the subway are taken from the plans.',
);
export const hirokojiStreet = free(
  'hirokoji-street',
  '1F',
  'passage',
  ['広小路口 駅前', 'Hirokoji forecourt', '広小路口 站前'],
  [46, -38, 62, -10],
);
export const meitetsuWestStreet = free(
  'meitetsu-west-street',
  '1F',
  'passage',
  ['名鉄 南改札口側 1階', 'Meitetsu 1F, South Gate side', '名铁 南检票口侧 1 层'],
  [62, -34, 86, -26],
);
export const meiekiStreet = free(
  'meieki-dori',
  '1F',
  'passage',
  ['名駅通り 西側歩道', 'Meieki-dori, west pavement', '名駅通り 西侧人行道'],
  [26, -58, 100, -52],
);
export const kintetsuStreet = free(
  'kintetsu-front-street',
  '1F',
  'passage',
  ['近鉄 正面改札口側 1階', 'Kintetsu 1F, Front Gate side', '近铁 正面检票口侧 1 层'],
  [88, -52, 98, -22],
);

export const gateWalk = free(
  'gate-walk',
  'B1F',
  'passage',
  ['ゲートウォーク', 'Gate Walk', 'ゲートウォーク'],
  [-50, -57, 46, -51],
);
export const meichika = free(
  'meichika',
  'B1F',
  'passage',
  ['メイチカ', 'Meichika', 'メイチカ'],
  [-30, -69, 46, -63],
);
export const northCross = free(
  'higashiyama-north-cross',
  'B1F',
  'passage',
  [
    '東山線 北・中改札口間の通路',
    'Way between the Higashiyama North and Central Gates',
    '东山线 北、中检票口之间的通道',
  ],
  [-10, -63, -2, -57],
);
export const southCross = free(
  'higashiyama-south-cross',
  'B1F',
  'passage',
  [
    '東山線 中・南改札口間の通路',
    'Way between the Higashiyama Central and South Gates',
    '东山线 中、南检票口之间的通道',
  ],
  [10, -63, 30, -57],
);
export const fashionOne = free(
  'fashion-one',
  'B1F',
  'passage',
  ['ファッションワン', 'Fashion One', 'ファッションワン'],
  [-7, -40, 7, 60],
);
export const exit11Passage = free(
  'exit-11-passage',
  'B1F',
  'passage',
  ['地下鉄 11番出入口 通路', 'Subway Exit 11 passage', '地铁 11 号出入口通道'],
  [-16, -48, 22, -40],
);
export const kintetsuCorridor = free(
  'kintetsu-corridor',
  'B1F',
  'passage',
  ['近鉄 地下通路', 'Kintetsu underground passage', '近铁 地下通道'],
  [36, -26, 46, -20],
);
export const kintetsuLobby = free(
  'kintetsu-lobby',
  'B1F',
  'concourse',
  ['近鉄 地下改札口外', 'Kintetsu Underground Gate lobby', '近铁 地下检票口外'],
  [46, -24, 60, -2],
);

walk('front-central', frontConcourse, centralConcourse);
walk('front-plaza', frontConcourse, sakuradoriPlaza);
walk('front-bus-terminal', frontConcourse, busTerminal);
walk('plaza-bus-terminal', sakuradoriPlaza, busTerminal);
walk('central-taiko', centralConcourse, taikoConcourse);
walk('taiko-taiko-south', taikoConcourse, taikoSouthConcourse);
walk(
  'front-hirokoji',
  frontConcourse,
  hirokojiStreet,
  null,
  'Drawn as one continuous street-level way on the JR, Kintetsu and Aonami plans. None of them says whether it is step-free.',
);
walk(
  'hirokoji-meitetsu-west',
  hirokojiStreet,
  meitetsuWestStreet,
  null,
  'Meitetsu sends JR passengers up to 1F at both ends of this street. No plan says whether it is step-free.',
);
walk('kintetsu-street-meieki', kintetsuStreet, meiekiStreet);
walk('kintetsu-corridor-lobby', kintetsuCorridor, kintetsuLobby);

entrance(
  'sakuradori-exit',
  sakuradoriPlaza,
  names('桜通口', 'Sakuradori Exit', '樱通口'),
  [0, -50],
);
entrance(
  'taiko-dori-exit',
  taikoConcourse,
  names('太閤通口', 'Taiko-dori Exit', '太阁通口'),
  [0, 62],
);
entrance(
  'taiko-dori-south-exit',
  taikoSouthConcourse,
  names('太閤通南口', 'Taiko-dori South Exit', '太阁通南口'),
  [57, 53],
);
entrance(
  'hirokoji-exit',
  hirokojiStreet,
  names('広小路口', 'Hirokoji Exit', '広小路口'),
  [59, -13],
);

/** Vertical links between two public floors, taken from the subway and Kintetsu plans. */
export const publicStairs = sector([subwayMap.id, jrMap.id]);

publicStairs.walk('gate-walk-north-cross', gateWalk, northCross);
publicStairs.walk('meichika-north-cross', meichika, northCross);
publicStairs.walk('gate-walk-south-cross', gateWalk, southCross);
publicStairs.walk('meichika-south-cross', meichika, southCross);
publicStairs.walk(
  'fashion-one-exit-11-passage',
  fashionOne,
  exit11Passage,
  false,
  'Escalator ES16 and stairs climb to the Exit 11 passage within one modelled floor.',
);

const exitName = (number: number) =>
  names(`${number}番出入口`, `Subway Exit ${number}`, `${number} 号出入口`);
const streets = ['B1F', '1F'] as const;

publicStairs.exit('exit-1', gateWalk, streets, exitName(1), [-54, -61], { at: [-49.2, -55] });
publicStairs.exit('exit-3', meichika, streets, exitName(3), [-12, -64.5], { at: [-17, -67.5] });
publicStairs.exit(
  'exit-4',
  meichika,
  streets,
  exitName(4),
  [-4, -64.5],
  { at: [1, -67.5] },
  {
    note: 'Lift in the Dai Nagoya Building beside Exit 4.',
  },
);
publicStairs.exit('exit-5', meichika, streets, exitName(5), [17, -64.5], { at: [12, -67.5] });
publicStairs.exit(
  'exit-6',
  meichika,
  streets,
  exitName(6),
  [25, -64.5],
  { at: [30, -67.5] },
  {
    note: 'Lift in Midland Square beside Exit 6.',
  },
);
publicStairs.exit('exit-7', meichika, streets, exitName(7), [42, -64.5], { at: [37, -67.5] });
publicStairs.exit(
  'exit-10',
  gateWalk,
  streets,
  exitName(10),
  [-47, -55.5],
  { at: [-49.2, -52.4] },
  {
    hoursNote: '07:00–23:00 JST',
    note: 'Lift in Nagoya Lucent Tower beside Exit 10.',
  },
);
publicStairs.exit(
  'ground-lift',
  southCross,
  streets,
  names('地上行きエレベーター（EV.4）', 'Street lift (EV4)', '通往地面的电梯（EV4）'),
  [13, -60],
  null,
  {},
);
publicStairs.exit('exit-13', fashionOne, streets, exitName(13), [1.5, 68], { at: [0, 58] });

publicStairs.bank(
  'exit-8-access',
  gateWalk,
  sakuradoriPlaza,
  exitName(8),
  [14, -54],
  [14, -49],
  ['stairs'],
);
publicStairs.entrance('exit-8', sakuradoriPlaza, exitName(8), [17, -49]);
publicStairs.bank(
  'exit-9-access',
  gateWalk,
  sakuradoriPlaza,
  exitName(9),
  [-14, -54],
  [-14, -49],
  ['stairs'],
);
publicStairs.entrance('exit-9', sakuradoriPlaza, exitName(9), [-17, -49]);
publicStairs.bank(
  'exit-12-access',
  exit11Passage,
  sakuradoriPlaza,
  exitName(12),
  [18, -41.5],
  [18, -36.5],
  ['stairs'],
);
publicStairs.entrance('exit-12', sakuradoriPlaza, exitName(12), [21, -36.5]);
const exit11Hours = 'First train–24:00 JST';
publicStairs.bank(
  'exit-11-access',
  exit11Passage,
  busTerminal,
  exitName(11),
  [-15, -44],
  [-29, -44],
  [
    { kind: 'stairs', hoursNote: exit11Hours },
    { kind: 'escalator', hoursNote: exit11Hours },
  ],
);
publicStairs.entrance('exit-11', busTerminal, exitName(11), [-33, -44]);
publicStairs.bank(
  'bus-terminal-access',
  gateWalk,
  busTerminal,
  names('市バスターミナル 北改札口側', 'Bus terminal, North Gate side', '市巴士总站 北检票口侧'),
  [-38, -54],
  [-38, -48],
  ['stairs', 'escalator'],
);

publicStairs.bank(
  'fashion-one-sakuradori-side',
  fashionOne,
  centralConcourse,
  names('中央コンコース 桜通口寄り', 'Central Concourse, Sakuradori end', '中央大厅 樱通口侧'),
  [0, -15],
  [0, -9],
  ['stairs', 'escalator'],
);
publicStairs.bank(
  'fashion-one-taiko-side',
  fashionOne,
  centralConcourse,
  names('中央コンコース 太閤通口寄り', 'Central Concourse, Taiko-dori end', '中央大厅 太阁通口侧'),
  [0, 38],
  [0, 44],
  ['stairs', 'escalator'],
);

/** Kintetsu prints this lift and draws the walk between it and the subway in its transfer guide. */
export const transferWays = sector([kintetsuMap.id, kintetsuSubwayRoute.id, subwayMap.id]);
transferWays.lift(
  'kintetsu-lift',
  names('近鉄 地下通路', 'Kintetsu underground passage', '近铁 地下通道'),
  [
    [kintetsuCorridor, 'B1F', [41.5, -24.5]],
    [frontConcourse, '1F', [41.5, -24.5]],
  ],
);
transferWays.lift('gate-tower-lift', names('JRゲートタワー', 'JR Gate Tower', 'JR Gate Tower'), [
  [gateWalk, 'B1F', [-30, -52]],
  [busTerminal, '1F', [-30, -52]],
]);
transferWays.bank(
  'kintetsu-corridor-front',
  kintetsuCorridor,
  frontConcourse,
  names(
    '近鉄 地下通路 桜通線方面',
    'Kintetsu passage, Sakuradori Line side',
    '近铁 地下通道 樱通线方向',
  ),
  [37.5, -21.5],
  [37.5, -27.5],
  ['stairs'],
);
transferWays.bank(
  'kintetsu-corridor-hirokoji',
  kintetsuCorridor,
  hirokojiStreet,
  names(
    '近鉄 地下通路 広小路口方面',
    'Kintetsu passage, Hirokoji side',
    '近铁 地下通道 広小路口方向',
  ),
  [44.8, -21.5],
  [49, -14],
  ['stairs'],
);
