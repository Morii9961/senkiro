import type { LocalizedNames, PlatformTrack } from '@senkiro/contracts';
import { names, type Point, platformNames, track } from '../hub-kit/hub-builder.ts';
import { centralConcourse, frontConcourse, hirokojiStreet, taikoSouthConcourse } from './public.ts';
import {
  accessGuide,
  jrAccess,
  jrMap,
  lines,
  sector,
  shinkansenZone,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';

export const jrCentral = sector([jrMap.id, jrAccess.id]);
const { area, bank, gate, lift, walk } = jrCentral;
const paid = zoneOf('jr-central');

const service = (railLineId: (typeof lines)[keyof typeof lines], towards: LocalizedNames) => [
  { railLineId, towards },
];
const toyohashi = names('豊橋方面', 'Toward Toyohashi', '往丰桥');
const gifu = names('岐阜方面', 'Toward Gifu', '往岐阜');
const tajimi = names('多治見方面', 'Toward Tajimi', '往多治见');
const kameyama = names('亀山方面', 'Toward Kameyama', '往龟山');
const tokyo = names('東京方面', 'Toward Tokyo', '往东京');
const shinOsaka = names('新大阪方面', 'Toward Shin-Osaka', '往新大阪');

const doors = (since: string): NonNullable<PlatformTrack['platformDoors']> => ({
  status: 'installed',
  since,
  sourceIds: [accessGuide.id, wikipedia.id],
  note: 'Door positions are schematic.',
});

const jr = names('JR', 'JR', 'JR');

/** Islands from east (z−) to west. Track 1 is closed, and no track is numbered 9. */
const islands = [
  { id: '2', z: -16, tracks: [track('2', 'z+', service(lines.tokaido, toyohashi))] },
  {
    id: '3-4',
    z: -8,
    tracks: [
      track('3', 'z-', service(lines.tokaido, toyohashi)),
      track('4', 'z+', [...service(lines.tokaido, toyohashi), ...service(lines.tokaido, gifu)]),
    ],
  },
  {
    id: '5-6',
    z: 0,
    tracks: [
      track('5', 'z-', service(lines.tokaido, gifu), doors('2024-06-14')),
      track('6', 'z+', service(lines.tokaido, gifu), doors('2024-01-11')),
    ],
  },
  {
    id: '7-8',
    z: 8,
    tracks: [
      track('7', 'z-', service(lines.chuo, tajimi), doors('2025-04-17')),
      track('8', 'z+', service(lines.chuo, tajimi), doors('2025-12-16')),
    ],
  },
  {
    id: '10-11',
    z: 16,
    tracks: [
      track('10', 'z-', service(lines.chuo, tajimi)),
      track('11', 'z+', service(lines.kansai, kameyama)),
    ],
  },
  {
    id: '12-13',
    z: 24,
    tracks: [
      track('12', 'z-', service(lines.kansai, kameyama)),
      track('13', 'z+', service(lines.kansai, kameyama)),
    ],
  },
].map(({ id, z, tracks }) => ({
  id,
  z,
  platform: area(
    `jr-central-platform-${id}`,
    '2F',
    paid,
    'platform',
    platformNames(
      jr,
      tracks.map(({ number }) => number),
    ),
    [-46, z - 2, 46, z + 2],
    {
      tracks,
      ...(id === '2'
        ? {
            note: 'The other face, track 1, has been closed since 1 October 2019 for construction.',
          }
        : {}),
    },
  ),
}));

const northPassage = area(
  'jr-central-north-passage',
  '1F',
  paid,
  'passage',
  names('JR 北通路', 'JR North Passage', 'JR 北通道'),
  [-26, -22, -18, 38],
);
const centralPassage = area(
  'jr-central-central-passage',
  '1F',
  paid,
  'passage',
  names('JR 中央通路', 'JR Central Passage', 'JR 中央通道'),
  [14, -18, 20, 38],
);
const southPassage = area(
  'jr-central-south-passage',
  '1F',
  paid,
  'passage',
  names('JR 南通路', 'JR South Passage', 'JR 南通道'),
  [
    [30, -20, 36, 34],
    [36, -20, 46, -12],
  ],
  { note: 'Steps with a ramp beside them lead to the Hirokoji Gate.' },
);
const passageLink = area(
  'jr-central-passage-link',
  '1F',
  paid,
  'passage',
  names(
    'JR 中央・南通路間の連絡通路',
    'JR link between the Central and South Passages',
    'JR 中央、南通道之间的通道',
  ),
  [20, 28, 30, 34],
);
walk('jr-central-link-central', centralPassage, passageLink);
walk('jr-central-link-south', passageLink, southPassage);

const centralNorthHall = area(
  'jr-central-central-north-hall',
  '1F',
  paid,
  'concourse',
  names('JR 中央北口 改札内', 'JR Central North Gate hall', 'JR 中央北口 检票口内'),
  [-18, 26, -7, 32],
);
const centralHall = area(
  'jr-central-central-hall',
  '1F',
  paid,
  'concourse',
  names('JR 中央口 改札内', 'JR Central Gate hall', 'JR 中央口 检票口内'),
  [7, -8, 14, 0],
);
export const taikoSouthHall = area(
  'jr-central-taiko-dori-south-hall',
  '1F',
  paid,
  'concourse',
  names('JR 太閤通南口 改札内', 'JR Taiko-dori South Gate hall', 'JR 太閤通南口 检票口内'),
  [36, 30, 50, 38],
);
const ramp = 'Steps with a ramp beside them.';
walk('jr-central-north-central-north', northPassage, centralNorthHall, true, ramp, {
  ways: ['steps', 'ramp'],
});
walk('jr-central-central-hall-passage', centralHall, centralPassage);
walk('jr-central-south-taiko', southPassage, taikoSouthHall, true, ramp, {
  ways: ['steps', 'ramp'],
});

gate(
  'jr-central-sakuradori-gate',
  northPassage,
  frontConcourse,
  names('JR 桜通口改札', 'JR Sakuradori Gate', 'JR 桜通口检票口'),
  [-22, -22],
  true,
);
gate(
  'jr-central-central-north-gate',
  centralNorthHall,
  centralConcourse,
  names('JR 中央北口改札', 'JR Central North Gate', 'JR 中央北口检票口'),
  [-7, 29],
  true,
);
gate(
  'jr-central-central-gate',
  centralHall,
  centralConcourse,
  names('JR 中央口改札', 'JR Central Gate', 'JR 中央口检票口'),
  [7, -4],
  true,
  { note: 'No lift behind this gate: Kintetsu’s transfer guide says so and the JR plan agrees.' },
);
gate(
  'jr-central-hirokoji-gate',
  southPassage,
  hirokojiStreet,
  names('JR 広小路口改札', 'JR Hirokoji Gate', 'JR 広小路口检票口'),
  [46, -16],
  true,
);
gate(
  'jr-central-taiko-dori-south-gate',
  taikoSouthHall,
  taikoSouthConcourse,
  names('JR 太閤通南口改札', 'JR Taiko-dori South Gate', 'JR 太閤通南口检票口'),
  [42, 38],
  true,
);

for (const { id, z, platform } of islands) {
  const label = (ja: string, en: string, zh: string) =>
    names(
      `${platform.names.ja} ${ja}`,
      `${platform.names.en}, ${en}`,
      `${platform.names.zh} ${zh}`,
    );
  const north = label('北通路', 'North Passage', '北通道');
  lift(`jr-central-${id}-lift`, north, [
    [northPassage, '1F', [-22, z]],
    [platform, '2F', [-22, z]],
  ]);
  // Tracks 12 and 13 have stairs only, and none on the north side of the North Passage.
  if (id !== '12-13') {
    bank(
      `jr-central-${id}-north-a`,
      northPassage,
      platform,
      label('北通路 北側', 'North Passage, north side', '北通道 北侧'),
      [-25, z],
      [-31, z],
      [id === '2' ? 'stairs' : 'escalator'],
    );
  }
  bank(
    `jr-central-${id}-north-b`,
    northPassage,
    platform,
    label('北通路 南側', 'North Passage, south side', '北通道 南侧'),
    [-19, z],
    [-13, z],
    id === '2' ? ['stairs', 'escalator'] : ['stairs'],
  );
  bank(
    `jr-central-${id}-central-a`,
    centralPassage,
    platform,
    label('中央通路 北側', 'Central Passage, north side', '中央通道 北侧'),
    [15, z],
    [10, z],
    ['stairs'],
  );
  if (id !== '12-13') {
    bank(
      `jr-central-${id}-central-b`,
      centralPassage,
      platform,
      label('中央通路 南側', 'Central Passage, south side', '中央通道 南侧'),
      [19, z],
      [23.8, z],
      id === '10-11' ? ['escalator'] : ['stairs', 'escalator'],
    );
  }
  bank(
    `jr-central-${id}-south`,
    southPassage,
    platform,
    label('南通路', 'South Passage', '南通道'),
    [31, z],
    [26, z],
    ['stairs'],
  );
}

/** Shinkansen: two islands over a north and a south concourse that do not meet inside the gates. */
const shinkansenDoors = doors('2016-02-09');
const shinkansenPlatforms = (
  [
    ['14-15', 40, '14', '15', tokyo],
    ['16-17', 48, '16', '17', shinOsaka],
  ] as const
).map(([id, z, east, west, towards]) => ({
  id,
  z,
  platform: area(
    `shinkansen-platform-${id}`,
    '2F',
    shinkansenZone,
    'platform',
    platformNames(jr, [east, west]),
    [-50, z - 2, 50, z + 2],
    {
      tracks: [
        track(east, 'z-', service(lines.shinkansen, towards), shinkansenDoors),
        track(west, 'z+', service(lines.shinkansen, towards), shinkansenDoors),
      ],
    },
  ),
}));
const shinkansenNorth = area(
  'shinkansen-north-concourse',
  '1F',
  shinkansenZone,
  'concourse',
  names('新幹線 北側コンコース', 'Shinkansen north concourse', '新干线 北侧大厅'),
  [-40, 38, -14, 54],
);
const shinkansenNorthHall = area(
  'shinkansen-north-hall',
  '1F',
  shinkansenZone,
  'concourse',
  names('新幹線 北口 改札内', 'Shinkansen North Gate hall', '新干线 北口 检票口内'),
  [-14, 38, -7, 54],
);
const shinkansenSouth = area(
  'shinkansen-south-concourse',
  '1F',
  shinkansenZone,
  'concourse',
  names('新幹線 南側コンコース', 'Shinkansen south concourse', '新干线 南侧大厅'),
  [14, 38, 32, 54],
);
const shinkansenSouthHall = area(
  'shinkansen-south-hall',
  '1F',
  shinkansenZone,
  'concourse',
  names('新幹線 南口 改札内', 'Shinkansen South Gate hall', '新干线 南口 检票口内'),
  [7, 42, 14, 54],
);
walk(
  'shinkansen-north-hall-concourse',
  shinkansenNorthHall,
  shinkansenNorth,
  true,
  'An escalator, steps and a ramp join the gate hall to the higher concourse.',
  { ways: ['escalator', 'steps', 'ramp'] },
);
walk(
  'shinkansen-south-hall-concourse',
  shinkansenSouthHall,
  shinkansenSouth,
  false,
  'Steps only between the gate hall and the higher concourse.',
);
gate(
  'shinkansen-north-gate',
  shinkansenNorthHall,
  centralConcourse,
  names('新幹線北口改札', 'Shinkansen North Gate', '新干线北口检票口'),
  [-7, 46],
  true,
);
gate(
  'shinkansen-south-gate',
  shinkansenSouthHall,
  centralConcourse,
  names('新幹線南口改札', 'Shinkansen South Gate', '新干线南口检票口'),
  [7, 48],
  true,
);
gate(
  'shinkansen-north-transfer-gate',
  northPassage,
  shinkansenNorth,
  names('新幹線北乗換口', 'Shinkansen North Transfer Gate', '新干线北换乘口'),
  [-22, 38],
  true,
  { gateKind: 'transfer' },
);
gate(
  'shinkansen-south-transfer-gate',
  centralPassage,
  shinkansenSouth,
  names('新幹線南乗換口', 'Shinkansen South Transfer Gate', '新干线南换乘口'),
  [17, 38],
  true,
  { gateKind: 'transfer' },
);
for (const { id, z, platform } of shinkansenPlatforms) {
  const { ja, en, zh } = platform.names;
  lift(
    `shinkansen-${id}-lift`,
    names(`${ja} 新幹線北口側`, `${en}, North Gate side`, `${zh} 新干线北口侧`),
    [
      [shinkansenNorthHall, '1F', [-10.5, z]],
      [platform, '2F', [-10.5, z]],
    ],
  );
  const flights: [string, typeof shinkansenNorth, string, string, string, Point, Point][] = [
    ['north-a', shinkansenNorth, '北側1', 'north 1', '北侧 1', [-34, z], [-39, z]],
    ['north-b', shinkansenNorth, '北側2', 'north 2', '北侧 2', [-22, z], [-17, z]],
    ['south-a', shinkansenSouth, '南側1', 'south 1', '南侧 1', [16, z], [11, z]],
    ['south-b', shinkansenSouth, '南側2', 'south 2', '南侧 2', [29, z], [34, z]],
  ];
  for (const [slug, hall, jaSide, enSide, zhSide, low, high] of flights) {
    bank(
      `shinkansen-${id}-${slug}`,
      hall,
      platform,
      names(`${ja} ${jaSide}`, `${en}, ${enSide}`, `${zh} ${zhSide}`),
      low,
      high,
      ['stairs', 'escalator'],
    );
  }
}

/** Below the South Passage, in front of the Kintetsu transfer gate. Kintetsu draws two flights. */
export const kintetsuTransferHall = area(
  'jr-central-kintetsu-transfer-hall',
  'B1F',
  paid,
  'concourse',
  names('JR 近鉄線乗換改札前', 'JR hall at the Kintetsu transfer gate', 'JR 近铁换乘检票口前'),
  [47, -2, 60, 6],
);
const transferLanding = area(
  'jr-central-kintetsu-transfer-landing',
  'M1F',
  paid,
  'passage',
  names('JR 近鉄線方面 踊り場', 'JR landing toward Kintetsu', 'JR 往近铁的楼梯平台'),
  [37.5, 0, 46, 4],
  { note: 'A landing between two flights. The plan prints no floor label for it.' },
);
bank(
  'jr-central-kintetsu-transfer-upper',
  transferLanding,
  southPassage,
  names(
    'JR 南通路 近鉄線方面 上段',
    'JR South Passage, Kintetsu side, upper flight',
    'JR 南通道 近铁方向 上段',
  ),
  [39, 2],
  [35, 2],
  ['stairs', 'escalator'],
);
bank(
  'jr-central-kintetsu-transfer-lower',
  kintetsuTransferHall,
  transferLanding,
  names(
    'JR 南通路 近鉄線方面 下段',
    'JR South Passage, Kintetsu side, lower flight',
    'JR 南通道 近铁方向 下段',
  ),
  [48.5, 2],
  [44.5, 2],
  ['stairs', 'escalator'],
);
