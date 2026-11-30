import { sector } from './model.ts';
import {
  busMap,
  names,
  portaMap,
  stationBuilding,
  subwayMap,
  westAccess,
  westMap,
} from './sources.ts';

export const publicArea = sector([
  stationBuilding.id,
  westMap.id,
  westAccess.id,
  subwayMap.id,
  portaMap.id,
  busMap.id,
]);
const { area, bank, entrance, walk } = publicArea;
const unpaid = 'unpaid';

const portaWest = area(
  'porta-west',
  'B1F',
  unpaid,
  'passage',
  names('京都ポルタ 西通路', 'Porta west passage', '京都 Porta 西通道'),
  [-53, -36, -23, -25],
);
const undergroundCentral = area(
  'underground-central-concourse',
  'B1F',
  unpaid,
  'concourse',
  names('地下中央コンコース', 'Underground central concourse', '地下中央站厅'),
  [-23, -36, 5, -25],
);
const portaEast = area(
  'porta-east',
  'B1F',
  unpaid,
  'passage',
  names('京都ポルタ 東通路', 'Porta east passage', '京都 Porta 东通道'),
  [5, -36, 37, -25],
);
const karasumaUnderpass = area(
  'karasuma-underpass',
  'B1F',
  unpaid,
  'passage',
  names('烏丸地下道', 'Karasuma Underpass', '乌丸地下道'),
  [37, -36, 50, -25],
);
export const kotochika = area(
  'kotochika',
  'B1F',
  unpaid,
  'concourse',
  names('コトチカ京都', 'Kotochika Kyoto', 'Kotochika 京都'),
  [23, -25, 35, -14],
);
export const subwayPublic = area(
  'subway-public-concourse',
  'B1F',
  unpaid,
  'passage',
  names('地下鉄 改札外連絡通路', 'Subway public passage', '地铁闸外连接通道'),
  [23, -14, 35, 15],
);
export const hachijoUnderpass = area(
  'hachijo-underpass',
  'B1F',
  unpaid,
  'passage',
  names('八条口地下連絡通路', 'Hachijo underground passage', '八条口地下通道'),
  [23, 15, 35, 25],
);
const hachijoUndergroundExit = area(
  'hachijo-underpass-east',
  'B1F',
  unpaid,
  'concourse',
  names('八条口地下 地上連絡部', 'Hachijo underground exit hall', '八条口地下出入口厅'),
  [23, 25, 51, 32],
);

const northWest = area(
  'karasuma-hall-west',
  '1F',
  unpaid,
  'concourse',
  names('烏丸コンコース 西', 'Karasuma concourse west', '乌丸站厅西侧'),
  [-50, -28, -24, -20],
);
export const northCentral = area(
  'karasuma-central-concourse',
  '1F',
  unpaid,
  'concourse',
  names('烏丸中央コンコース', 'Karasuma central concourse', '乌丸中央站厅'),
  [-24, -28, 19, -20],
);
const northEast = area(
  'karasuma-hall-east',
  '1F',
  unpaid,
  'concourse',
  names('烏丸コンコース 東', 'Karasuma concourse east', '乌丸站厅东侧'),
  [19, -28, 55, -20],
);
const northForecourt = area(
  'karasuma-bus-forecourt',
  '1F',
  unpaid,
  'concourse',
  names('烏丸口バスターミナル 歩行者広場', 'Karasuma bus terminal plaza', '乌丸口公交总站步行广场'),
  [-55, -35, 56, -28],
);
area(
  'karasuma-bus-roadway',
  '1F',
  'roadway',
  'passage',
  names('烏丸口 バス車道', 'Karasuma bus lanes', '乌丸口公交车道'),
  [-55, -38, 56, -35],
);

export const hachijoWest = area(
  'hachijo-west-concourse',
  '1F',
  unpaid,
  'concourse',
  names('八条西口コンコース', 'Hachijo West concourse', '八条西口站厅'),
  [-47, 26, -16, 33],
);
export const astyRoad = area(
  'asty-road',
  '1F',
  unpaid,
  'passage',
  names('アスティロード', 'Asty Road', 'Asty Road 通道'),
  [-16, 26, 43, 33],
);
export const hachijoEast = area(
  'hachijo-east-concourse',
  '1F',
  unpaid,
  'concourse',
  names('八条東口コンコース', 'Hachijo East concourse', '八条东口站厅'),
  [43, 26, 56, 33],
);
const southBusPlaza = area(
  'hachijo-bus-forecourt',
  '1F',
  unpaid,
  'concourse',
  names('八条口バス 歩行者広場', 'Hachijo bus boarding plaza', '八条口公交步行区'),
  [-47, 33, 56, 35],
);
area(
  'hachijo-bus-roadway',
  '1F',
  'roadway',
  'passage',
  names('八条口 バス車道', 'Hachijo bus lanes', '八条口公交车道'),
  [-47, 35, 56, 38],
);

const spineNorth = area(
  'north-south-passage-north',
  '2F',
  unpaid,
  'passage',
  names('南北自由通路 北', 'North–South Public Passage north', '南北自由通道北段'),
  [-24, -27, -16, -13],
);
export const spine = area(
  'north-south-passage',
  '2F',
  unpaid,
  'passage',
  names('南北自由通路 西口前', 'North–South Public Passage at West Gate', '南北自由通道西闸段'),
  [-24, -13, -16, 19],
);
export const spineSouth = area(
  'north-south-passage-south',
  '2F',
  unpaid,
  'passage',
  names('南北自由通路 南', 'North–South Public Passage south', '南北自由通道南段'),
  [-24, 19, -16, 33],
);
export const centralGateApproach = area(
  'shinkansen-central-gate-approach',
  '2F',
  unpaid,
  'concourse',
  names('新幹線中央口 改札前', 'Shinkansen Central Gate forecourt', '新干线中央口闸前'),
  [-16, 23, -11, 33],
);

entrance(
  'karasuma-entrance',
  northCentral,
  names('烏丸中央口', 'Karasuma Central Entrance', '乌丸中央口'),
  11,
  -27.1,
);
entrance(
  'subway-exit-5',
  northEast,
  names('地下鉄 5番出入口', 'Subway Exit 5', '地铁 5 号出入口'),
  33,
  -21,
);
entrance(
  'karasuma-city-bus-boarding',
  northForecourt,
  names('烏丸口 市バスのりば', 'Karasuma city bus boarding', '乌丸口市巴士乘车区'),
  5,
  -34,
);
entrance(
  'karasuma-highway-bus-boarding',
  northForecourt,
  names('烏丸口 高速バスのりば', 'Karasuma highway bus boarding', '乌丸口高速巴士乘车区'),
  -34,
  -34,
);
entrance(
  'hachijo-west-entrance',
  hachijoWest,
  names('八条西口', 'Hachijo West Entrance', '八条西口'),
  -32,
  31,
);
entrance(
  'hachijo-east-entrance',
  hachijoEast,
  names('八条東口', 'Hachijo East Entrance', '八条东口'),
  54,
  29,
);
entrance(
  'hachijo-bus-boarding',
  southBusPlaza,
  names('八条口 バスのりば', 'Hachijo bus boarding', '八条口巴士乘车区'),
  12,
  34,
);

walk('porta-west-to-central', portaWest, undergroundCentral);
walk('porta-central-to-east', undergroundCentral, portaEast);
walk('porta-east-to-karasuma-underpass', portaEast, karasumaUnderpass);
walk('porta-east-to-kotochika', portaEast, kotochika);
walk('kotochika-to-subway-public', kotochika, subwayPublic);
walk('subway-public-to-hachijo-underpass', subwayPublic, hachijoUnderpass);
walk('hachijo-underpass-to-exit', hachijoUnderpass, hachijoUndergroundExit);
walk('karasuma-west-to-central', northWest, northCentral);
walk('karasuma-central-to-east', northCentral, northEast);
walk('karasuma-west-to-bus-plaza', northWest, northForecourt);
walk('karasuma-central-to-bus-plaza', northCentral, northForecourt);
walk('karasuma-east-to-bus-plaza', northEast, northForecourt);
walk('hachijo-west-to-asty', hachijoWest, astyRoad);
walk('asty-to-hachijo-east', astyRoad, hachijoEast);
walk('hachijo-west-to-bus-plaza', hachijoWest, southBusPlaza);
walk('asty-to-bus-plaza', astyRoad, southBusPlaza);
walk('hachijo-east-to-bus-plaza', hachijoEast, southBusPlaza);
walk('public-bridge-north-to-west-gate', spineNorth, spine);
walk('public-bridge-west-gate-to-south', spine, spineSouth);
walk('public-bridge-to-shinkansen-forecourt', spineSouth, centralGateApproach);

bank(
  'public-karasuma-bridge',
  northCentral,
  spineNorth,
  names('自由通路 烏丸側', 'Public bridge Karasuma access', '自由通道乌丸侧'),
  [-20, -24],
  [-20, -24],
  ['elevator', 'stairs', 'escalator'],
);
bank(
  'public-hachijo-bridge',
  hachijoWest,
  spineSouth,
  names('自由通路 八条西側', 'Public bridge Hachijo West access', '自由通道八条西侧'),
  [-20, 29],
  [-20, 29],
  ['elevator', 'stairs', 'escalator'],
);
bank(
  'porta-central',
  undergroundCentral,
  northCentral,
  names('地下中央口連絡', 'Underground central access', '地下中央口梯道'),
  [-8, -26.5],
  [-8, -26.5],
  ['elevator', 'stairs', 'escalator'],
);
bank(
  'porta-east-station',
  portaEast,
  northForecourt,
  names('ポルタ 東側出入口', 'Porta east access', 'Porta 东侧出入口'),
  [17, -32],
  [17, -31],
  ['stairs'],
);
bank(
  'subway-exit-5',
  kotochika,
  northEast,
  names('地下鉄 5番出入口連絡', 'Subway Exit 5 access', '地铁 5 号出入口梯道'),
  [27, -23],
  [27, -23],
  ['elevator', 'stairs'],
);
bank(
  'hachijo-underground-public',
  hachijoUndergroundExit,
  hachijoEast,
  names('八条口 駅側地下連絡', 'Hachijo station-side underpass access', '八条口车站侧地下梯道'),
  [47, 29],
  [47, 29],
  ['elevator', 'stairs'],
);
