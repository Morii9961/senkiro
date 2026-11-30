import { eastBridge, westBridge } from './jr-west.ts';
import { installed, sector, service, track } from './model.ts';
import { astyRoad, centralGateApproach, hachijoEast } from './public-bus.ts';
import {
  centralAccess,
  centralCityAccess,
  centralMap,
  names,
  shinkansenDoorDates,
  shinkansenDoors,
  westMap,
} from './sources.ts';

export const central = sector([centralMap.id, centralAccess.id, centralCityAccess.id, westMap.id]);
const { area, bank, gate, walk } = central;
const paid = 'paid:jr-central';

const eastbound = service(
  'jr-central-tokaido-shinkansen',
  names('名古屋・東京方面', 'Toward Nagoya and Tokyo', '往名古屋、东京'),
);
const westbound = service(
  'jr-central-tokaido-shinkansen',
  names('新大阪・博多方面', 'Toward Shin-Osaka and Hakata', '往新大阪、博多'),
);
const laterDoors = {
  ...installed(shinkansenDoors.id),
  sourceIds: [shinkansenDoors.id, shinkansenDoorDates.id],
};
const p1112 = area(
  'shinkansen-platform-11-12',
  '3F',
  paid,
  'platform',
  names('新幹線 11・12番のりば', 'Shinkansen Platforms 11·12', '新干线 11·12 号站台'),
  [-27, 21.6, 55, 26],
  {
    tracks: [
      track('11', 'z-', [eastbound], installed(shinkansenDoorDates.id, '2015-03-20')),
      track('12', 'z+', [eastbound], installed(shinkansenDoorDates.id, '2015-01-15')),
    ],
  },
);
const p1314 = area(
  'shinkansen-platform-13-14',
  '3F',
  paid,
  'platform',
  names('新幹線 13・14番のりば', 'Shinkansen Platforms 13·14', '新干线 13·14 号站台'),
  [-27, 29.5, 55, 34],
  {
    tracks: [
      // 13 and 14 only had scheduled dates in the 2015 release; the 2018 list confirms both installed.
      track('13', 'z-', [westbound], laterDoors),
      track('14', 'z+', [westbound], laterDoors),
    ],
  },
);

const hachijo = area(
  'shinkansen-hachijo-paid',
  '1F',
  paid,
  'concourse',
  names('新幹線 八条口 改札内', 'Shinkansen Hachijo paid hall', '新干线八条口闸内厅'),
  [-8, 21.5, 13, 26],
);
const east = area(
  'shinkansen-hachijo-east-paid',
  '1F',
  paid,
  'concourse',
  names('新幹線 八条東口 改札内', 'Shinkansen Hachijo East paid hall', '新干线八条东口闸内厅'),
  [40, 21.5, 51, 26],
);
const westHall = area(
  'shinkansen-concourse-west',
  '2F',
  paid,
  'concourse',
  names('新幹線 西側コンコース', 'Shinkansen west concourse', '新干线西侧站厅'),
  [-11, 23, 5, 33],
);
const hall = area(
  'shinkansen-concourse',
  '2F',
  paid,
  'concourse',
  names('新幹線 中央コンコース', 'Shinkansen central concourse', '新干线中央站厅'),
  [5, 23, 32, 33],
);
const eastHall = area(
  'shinkansen-concourse-east',
  '2F',
  paid,
  'concourse',
  names('新幹線 東側コンコース', 'Shinkansen east concourse', '新干线东侧站厅'),
  [32, 23, 55, 33],
);

gate(
  'shinkansen-central-gate',
  centralGateApproach,
  westHall,
  names('新幹線 中央口改札', 'Shinkansen Central Gate', '新干线中央口检票闸'),
  { x: -11, z: 28 },
  true,
);
gate(
  'shinkansen-hachijo-gate',
  astyRoad,
  hachijo,
  names('新幹線 八条口改札', 'Shinkansen Hachijo Gate', '新干线八条口检票闸'),
  { x: 1, z: 26 },
  true,
);
gate(
  'shinkansen-hachijo-east-gate',
  hachijoEast,
  east,
  names('新幹線 八条東口改札', 'Shinkansen Hachijo East Gate', '新干线八条东口检票闸'),
  { x: 47, z: 26 },
  null,
);
gate(
  'shinkansen-central-transfer-gate',
  westBridge,
  westHall,
  names('新幹線 中央乗換口', 'Shinkansen Central Transfer Gate', '新干线中央换乘闸'),
  { x: -10, z: 23 },
  true,
  'transfer',
);
gate(
  'shinkansen-east-transfer-gate',
  eastBridge,
  eastHall,
  names('新幹線 東乗換口', 'Shinkansen East Transfer Gate', '新干线东换乘闸'),
  { x: 41, z: 23 },
  null,
  'transfer',
);

walk('shinkansen-west-to-central', westHall, hall);
walk('shinkansen-central-to-east', hall, eastHall);

bank(
  'shinkansen-hachijo-access',
  hachijo,
  westHall,
  names('新幹線 八条口上下連絡', 'Shinkansen Hachijo vertical access', '新干线八条口梯道'),
  [0, 24.5],
  [0, 24.5],
  ['elevator', 'stairs', 'escalator'],
);
bank(
  'shinkansen-hachijo-east-access',
  east,
  eastHall,
  names('新幹線 八条東口上下連絡', 'Shinkansen Hachijo East vertical access', '新干线八条东口梯道'),
  [46, 24.5],
  [46, 25.5],
  ['stairs', 'escalator'],
);
bank(
  'shinkansen-11-12',
  hall,
  p1112,
  names('新幹線 11–12番 中央側', 'Shinkansen 11–12 central access', '新干线 11–12 番中央梯道'),
  [12, 24.7],
  [12, 24.7],
  ['stairs', 'escalator'],
);
bank(
  'shinkansen-11-12-lift',
  hachijo,
  p1112,
  names('新幹線 11–12番 八条口側', 'Shinkansen 11–12 Hachijo access', '新干线 11–12 番八条口梯道'),
  [7, 24],
  [7, 24],
  ['elevator'],
  [hachijo.levelId, p1112.levelId],
);
bank(
  'shinkansen-13-14',
  hall,
  p1314,
  names('新幹線 13–14番 中央側', 'Shinkansen 13–14 central access', '新干线 13–14 番中央梯道'),
  [20, 31],
  [20, 31],
  ['elevator', 'stairs', 'escalator'],
);
bank(
  'shinkansen-11-12-east',
  eastHall,
  p1112,
  names('新幹線 11–12番 東側', 'Shinkansen 11–12 east access', '新干线 11–12 番东侧梯道'),
  [38, 24.4],
  [39, 24.4],
  ['stairs', 'escalator'],
);
bank(
  'shinkansen-13-14-east',
  eastHall,
  p1314,
  names('新幹線 13–14番 東側', 'Shinkansen 13–14 east access', '新干线 13–14 番东侧梯道'),
  [38, 31],
  [39, 31],
  ['stairs', 'escalator'],
);
