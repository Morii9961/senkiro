import { names, type Point, platformNames, track } from '../hub-kit/hub-builder.ts';
import { northTransferHall, southTransferHall } from './jr-east.ts';
import { freePassage } from './public.ts';
import { doors, line, operator, service, station } from './registry.ts';
import {
  accessGuide,
  jrCentralAccess,
  jrCentralMap,
  jrMap,
  jrMapEn,
  paid,
  sector,
  shinkansenDoors,
  wikipedia,
} from './sources.ts';

const owner = 'jr-central';
const zone = paid(owner);

export const jrCentralLine = line(
  'jr-central-tokaido-shinkansen',
  owner,
  names('東海道・山陽新幹線', 'Tokaido–Sanyo Shinkansen', '东海道・山阳新干线'),
  '#f58220',
  null,
  'shinkansen',
  jrCentralMap.id,
);
export const jrCentralOperator = operator(
  owner,
  names('JR東海', 'JR Central', 'JR东海'),
  'jr',
  '#f58220',
  jrCentralMap.id,
);
export const jrCentralStation = station(
  owner,
  names('品川駅（JR東海）', 'Shinagawa Station (JR Central)', '品川站（JR东海）'),
  '004092',
  [139.73993, 35.62907],
  null,
  [jrCentralLine],
  [jrCentralMap.id],
);

export const jrCentral = sector([jrMap.id, jrMapEn.id, jrCentralMap.id, jrCentralAccess.id]);
const { area, bank, gate, lift } = jrCentral;

const label = names('新幹線', 'Shinkansen', '新干线');
const tokyo = service('jr-central-tokaido-shinkansen', names('東京方面', 'Toward Tokyo', '往东京'));
const osaka = service(
  'jr-central-tokaido-shinkansen',
  names('名古屋・新大阪方面', 'Toward Nagoya and Shin-Osaka', '往名古屋、新大阪'),
);
const since2003 = (note?: string) =>
  doors('installed', '2003-10-01', [accessGuide.id, shinkansenDoors.id, wikipedia.id], note);

const south = area(
  'jr-central-south-concourse',
  '2F',
  zone,
  'concourse',
  names('新幹線 南口側コンコース', 'Shinkansen south concourse', '新干线 南口侧大厅'),
  [-11, 60, 4, 78],
);
const north = area(
  'jr-central-north-concourse',
  '2F',
  zone,
  'concourse',
  names('新幹線 北口側コンコース', 'Shinkansen north concourse', '新干线 北口侧大厅'),
  [
    [28, 62, 64, 78],
    [16, 72, 28, 78],
  ],
  { note: 'No lift. It meets the south concourse on the platforms only.' },
);
gate(
  'jr-central-south-gate',
  south,
  freePassage,
  names('新幹線 南口', 'Shinkansen South Gate', '新干线 南口'),
  [4, 70],
  true,
  { note: 'The lifts to both platforms are behind this gate.' },
);
gate(
  'jr-central-north-gate',
  north,
  freePassage,
  names('新幹線 北口', 'Shinkansen North Gate', '新干线 北口'),
  [16, 75],
  null,
  { note: 'No lift behind this gate.' },
);
gate(
  'jr-central-south-transfer-gate',
  southTransferHall,
  south,
  names('新幹線 南のりかえ口', 'Shinkansen South Transfer Gate', '新干线 南换乘口'),
  [-11, 70],
  true,
  { gateKind: 'transfer' },
);
gate(
  'jr-central-north-transfer-gate',
  northTransferHall,
  north,
  names('新幹線 北のりかえ口', 'Shinkansen North Transfer Gate', '新干线 北换乘口'),
  [28, 68],
  null,
  { gateKind: 'transfer', note: 'No lift on either side of this gate.' },
);

export const jrCentralPlatforms = [
  {
    id: '21-22',
    z: 66,
    letter: 'I',
    tracks: [
      track(
        '21',
        'z-',
        [tokyo],
        since2003(
          'Door positions are schematic. JR Central replaces these doors from January 2027.',
        ),
      ),
      track(
        '22',
        'z+',
        [tokyo],
        doors('none', null, [accessGuide.id, wikipedia.id], 'A fixed fence instead of doors.'),
      ),
    ],
    moving: 'JR Central lists up escalators only for tracks 21 and 22.',
  },
  {
    id: '23-24',
    z: 74,
    letter: 'J',
    tracks: [
      track('23', 'z-', [osaka], doors('installed', null, [accessGuide.id, wikipedia.id])),
      track('24', 'z+', [osaka], since2003()),
    ],
    moving: 'JR Central lists down escalators only for tracks 23 and 24.',
  },
].map(({ id, z, letter, tracks, moving }) => {
  const platform = area(
    `jr-central-platform-${id}`,
    '1F',
    zone,
    'platform',
    platformNames(
      label,
      tracks.map(({ number }) => number),
    ),
    [-26, z - 2, 67, z + 2],
    { tracks },
  );
  const { ja, en, zh } = platform.names;
  lift(
    `jr-central-lift-${letter.toLowerCase()}`,
    names(`${ja} エレベーター${letter}`, `${en}, Lift ${letter}`, `${zh} 电梯 ${letter}`),
    [
      [platform, '1F', [-7.6, z]],
      [south, '2F', [-7.6, z]],
    ],
  );
  const escalator = { kind: 'escalator', note: moving } as const;
  const flights: [
    string,
    typeof south,
    readonly [string, string, string],
    Point,
    Point,
    readonly ('stairs' | typeof escalator)[],
  ][] = [
    ['south-1', south, ['南口側 1', 'south 1', '南侧 1'], [0, z], [-4.8, z], [escalator]],
    ['south-2', south, ['南口側 2', 'south 2', '南侧 2'], [8, z], [2.4, z], ['stairs']],
    [
      'north-1',
      north,
      ['北口側 1', 'north 1', '北侧 1'],
      [30.5, z],
      [36, z],
      ['stairs', escalator],
    ],
    ['north-2', north, ['北口側 2', 'north 2', '北侧 2'], [47, z], [42, z], [escalator]],
    ['north-3', north, ['北口側 3', 'north 3', '北侧 3'], [62, z], [57, z], ['stairs', escalator]],
  ];
  for (const [slug, hall, [jaSide, enSide, zhSide], low, high, kinds] of flights) {
    bank(
      `jr-central-${id}-${slug}`,
      platform,
      hall,
      names(`${ja} ${jaSide}`, `${en}, ${enSide}`, `${zh} ${zhSide}`),
      low,
      high,
      kinds,
    );
  }
  return platform;
});
