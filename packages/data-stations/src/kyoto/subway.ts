import { installed, sector, service, track } from './model.ts';
import { hachijoUnderpass, kotochika, subwayPublic } from './public-bus.ts';
import { names, subwayAccess, subwayDoorDate, subwayDoors, subwayMap } from './sources.ts';

export const subway = sector([subwayMap.id, subwayAccess.id]);
const { area, bank, gate, qualify } = subway;
const paid = 'paid:kyoto-subway';
const southbound = service(
  'kyoto-subway-karasuma',
  names('竹田・奈良方面', 'Toward Takeda and Nara', '往竹田、奈良'),
);
const northbound = service(
  'kyoto-subway-karasuma',
  names('国際会館方面', 'Toward Kokusaikaikan', '往国际会馆'),
);
const doors = {
  ...installed(subwayDoors.id, '2015-12-12'),
  sourceIds: [subwayDoors.id, subwayDoorDate.id],
};
const platform = area(
  'subway-platform',
  'B2F',
  paid,
  'platform',
  names('烏丸線 1・2番のりば', 'Karasuma Line Platforms 1·2', '乌丸线 1·2 号站台'),
  [16, -26, 23, 25],
  { tracks: [track('1', 'x+', [southbound], doors), track('2', 'x-', [northbound], doors)] },
);

const northHall = area(
  'subway-north-paid',
  'B1F',
  paid,
  'concourse',
  names('地下鉄 北改札内', 'Subway North Gate paid hall', '地铁北闸内厅'),
  [16, -25, 23, -20],
);
const central1 = area(
  'subway-central-1-paid',
  'B1F',
  paid,
  'concourse',
  names('地下鉄 中央1改札内', 'Subway Central Gate 1 paid hall', '地铁中央 1 闸内厅'),
  [16, -19, 23, -12],
);
const central2 = area(
  'subway-central-2-paid',
  'B1F',
  paid,
  'concourse',
  names('地下鉄 中央2改札内', 'Subway Central Gate 2 paid hall', '地铁中央 2 闸内厅'),
  [16, -4, 23, 3],
);
const southHall = area(
  'subway-south-paid',
  'B1F',
  paid,
  'concourse',
  names('地下鉄 南改札内', 'Subway South Gate paid hall', '地铁南闸内厅'),
  [16, 16, 23, 25],
);

gate(
  'subway-north-gate',
  kotochika,
  northHall,
  names('地下鉄 北改札', 'Subway North Gate', '地铁北检票闸'),
  { x: 23, z: -22.5 },
  null,
);
gate(
  'subway-central-1-gate',
  kotochika,
  central1,
  names('地下鉄 中央1改札', 'Subway Central Gate 1', '地铁中央 1 检票闸'),
  { x: 23, z: -16 },
  true,
);
gate(
  'subway-central-2-gate',
  subwayPublic,
  central2,
  names('地下鉄 中央2改札', 'Subway Central Gate 2', '地铁中央 2 检票闸'),
  { x: 23, z: 0 },
  null,
);
gate(
  'subway-south-gate',
  hachijoUnderpass,
  southHall,
  names('地下鉄 南改札', 'Subway South Gate', '地铁南检票闸'),
  { x: 23, z: 21 },
  true,
);

bank(
  'subway-north',
  platform,
  northHall,
  names('烏丸線 北改札連絡', 'Karasuma Line North Gate access', '乌丸线北闸梯道'),
  [19, -23],
  [20, -22],
  ['stairs', 'escalator'],
);
bank(
  'subway-central-1',
  platform,
  central1,
  names('烏丸線 中央1改札連絡', 'Karasuma Line Central Gate 1 access', '乌丸线中央 1 闸梯道'),
  [20, -15],
  [20, -15],
  ['elevator', 'stairs', 'escalator'],
);
bank(
  'subway-central-2',
  platform,
  central2,
  names('烏丸線 中央2改札連絡', 'Karasuma Line Central Gate 2 access', '乌丸线中央 2 闸梯道'),
  [19, -1],
  [20, 0],
  ['stairs', 'escalator'],
);
bank(
  'subway-south',
  platform,
  southHall,
  names('烏丸線 南改札連絡', 'Karasuma Line South Gate access', '乌丸线南闸梯道'),
  [20, 20],
  [20, 20],
  ['elevator', 'stairs', 'escalator'],
);

// The K11 station map (2026-08-07) marks every platform escalator as running up to the concourse.
for (const slug of ['north', 'central-1', 'central-2', 'south']) {
  qualify(
    `subway-${slug}-escalator`,
    { direction: 'forward' },
    'Up only (platform to concourse) per the Kyoto Municipal Transportation Bureau K11 station map.',
  );
}
