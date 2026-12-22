import type { PlatformTrack } from '@senkiro/contracts';
import { centralNorthHall } from './jr-east.ts';
import { installed, sector, service, track } from './model.ts';
import { centralPassage, keikyuPassage, northPassage } from './public.ts';
import { accessGuide, jrMap, keikyuMap, names, transferGuide } from './sources.ts';

export const keikyu = sector([keikyuMap.id, accessGuide.id, transferGuide.id]);
const { area, bank, gate, lift } = keikyu;
const paid = 'paid:keikyu';

const doors = installed('2019-09-19');

/** Two one-track platforms, not an island: changing direction means going down to a gate hall. */
function platform(number: string, bounds: readonly [number, number], tracks: PlatformTrack[]) {
  return area(
    `keikyu-platform-${number}`,
    '1F',
    paid,
    'platform',
    names(`京急線 ${number}番のりば`, `Keikyu Line Platform ${number}`, `京急线 ${number} 号站台`),
    [-20, bounds[0], 40, bounds[1]],
    { tracks },
  );
}

export const platform1 = platform(
  '1',
  [36, 39],
  [
    track(
      '1',
      'z-',
      [
        service(
          'keikyu-main',
          names(
            '上大岡・横須賀中央・三浦海岸方面',
            'Toward Kami-Ooka, Yokosuka-Chuo and Miurakaigan',
            '往上大冈、横须贺中央、三浦海岸',
          ),
        ),
      ],
      doors,
    ),
  ],
);
export const platform2 = platform(
  '2',
  [28.5, 31.5],
  [
    track(
      '2',
      'z-',
      [
        service(
          'keikyu-main',
          names('品川・羽田空港方面', 'Toward Shinagawa and Haneda Airport', '往品川、羽田机场'),
        ),
      ],
      doors,
    ),
  ],
);

/** Three gate halls that meet on the platforms only. */
const northHall = area(
  'keikyu-north-hall',
  'B1F',
  paid,
  'concourse',
  names('京急線 北改札内', 'Keikyu North Gate concourse', '京急线 北检票口内'),
  [22, 27, 36, 40],
);
const centralHall = area(
  'keikyu-central-hall',
  'B1F',
  paid,
  'concourse',
  names('京急線 中央改札内', 'Keikyu Central Gate concourse', '京急线 中央检票口内'),
  [6, 24, 21, 40],
);
const southHall = area(
  'keikyu-south-hall',
  'B1F',
  paid,
  'concourse',
  names('京急線 南改札内', 'Keikyu South Gate concourse', '京急线 南检票口内'),
  [-20, 27, -10, 40],
);

gate(
  'keikyu-north-gate',
  northPassage,
  northHall,
  names('京急線 北改札', 'Keikyu North Gate', '京急线 北检票口'),
  { x: 36, z: 34 },
  true,
  {
    note: 'The lifts behind this gate open on two adjoining sides; the accessibility guide limits powered wheelchairs to under 900 mm in length.',
  },
);
gate(
  'keikyu-central-gate',
  centralPassage,
  centralHall,
  names('京急線 中央改札', 'Keikyu Central Gate', '京急线 中央检票口'),
  { x: 6, z: 33 },
  true,
);
gate(
  'keikyu-south-gate',
  keikyuPassage,
  southHall,
  names('京急線 南改札', 'Keikyu South Gate', '京急线 南检票口'),
  { x: -15, z: 40 },
  null,
  { note: 'Only stairs lead from this gate to the platforms.' },
);

for (const [number, platform, z] of [
  ['1', platform1, 37.5],
  ['2', platform2, 30],
] as const) {
  const at = (hall: ReturnType<typeof names>) =>
    names(
      `京急線 ${number}番線 ${hall.ja}`,
      `Keikyu Track ${number} ${hall.en}`,
      `京急线 ${number} 号站台 ${hall.zh}`,
    );
  bank(
    `keikyu-north-${number}-north`,
    northHall,
    platform,
    at(names('北改札 北側', 'North Gate, north side', '北检票口 北端')),
    [33.5, z],
    [37, z],
    ['stairs'],
  );
  lift(`keikyu-north-lift-${number}`, at(names('北改札', 'North Gate', '北检票口')), [
    [northHall, 'B1F', 30.5, z],
    [platform, '1F', 30.5, z],
  ]);
  bank(
    `keikyu-north-${number}-south`,
    northHall,
    platform,
    at(names('北改札 南側', 'North Gate, south side', '北检票口 南端')),
    [26, z],
    [24.8, z],
    ['stairs', 'escalator'],
  );
  bank(
    `keikyu-central-${number}-north`,
    centralHall,
    platform,
    at(names('中央改札 北側', 'Central Gate, north side', '中央检票口 北端')),
    [17.5, z],
    [18.8, z],
    ['stairs', 'escalator'],
  );
  lift(`keikyu-central-lift-${number}`, at(names('中央改札', 'Central Gate', '中央检票口')), [
    [centralHall, 'B1F', 13, z],
    [platform, '1F', 13, z],
  ]);
  bank(
    `keikyu-central-${number}-south`,
    centralHall,
    platform,
    at(names('中央改札 南側', 'Central Gate, south side', '中央检票口 南端')),
    [8.5, z],
    [5.5, z],
    number === '1' ? ['stairs', 'escalator'] : ['stairs'],
  );
  bank(
    `keikyu-south-${number}`,
    southHall,
    platform,
    at(names('南改札', 'South Gate', '南检票口')),
    [-17, z],
    [-13, z],
    ['stairs'],
  );
}

/** The only change between two companies inside the gates. */
export const interchange = sector([jrMap.id, keikyuMap.id, transferGuide.id]);
interchange.gate(
  'jr-keikyu-transfer-gate',
  centralNorthHall,
  centralHall,
  names('JR・京急線 連絡改札', 'JR–Keikyu Transfer Gate', 'JR・京急线 换乘检票口'),
  { x: 12, z: 24 },
  true,
  { gateKind: 'transfer' },
);
