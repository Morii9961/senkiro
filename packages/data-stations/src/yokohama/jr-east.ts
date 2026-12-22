import type { PlatformTrack } from '@senkiro/contracts';
import { installed, noDoors, sector, service, track } from './model.ts';
import { centralPassage, cialFloor, northPassage, southPassage } from './public.ts';
import { accessGuide, jrInfo, jrMap, jrTimetable, names, transferGuide } from './sources.ts';

export const jrEast = sector([
  jrMap.id,
  jrInfo.id,
  jrTimetable.id,
  accessGuide.id,
  transferGuide.id,
]);
const { area, bank, gate, lift, walk } = jrEast;
const paid = 'paid:jr-east';

const negishi = service(
  'jr-east-negishi',
  names('桜木町・磯子・大船方面', 'Toward Sakuragicho, Isogo and Ofuna', '往樱木町、矶子、大船'),
);
const keihinTohoku = service(
  'jr-east-keihin-tohoku',
  names('東京・上野・大宮方面', 'Toward Tokyo, Ueno and Omiya', '往东京、上野、大宫'),
);
const yokohamaLine = service(
  'jr-east-yokohama',
  names(
    '新横浜・町田・八王子方面',
    'Toward Shin-Yokohama, Machida and Hachioji',
    '往新横滨、町田、八王子',
  ),
);
const tokaidoSouth = service(
  'jr-east-tokaido',
  names('小田原・熱海・伊東方面', 'Toward Odawara, Atami and Ito', '往小田原、热海、伊东'),
);
const tokaidoNorth = service(
  'jr-east-tokaido',
  names(
    '東京・上野・大宮方面（上野東京ライン）',
    'Toward Tokyo, Ueno and Omiya (Ueno–Tokyo Line)',
    '往东京、上野、大宫（上野东京线）',
  ),
);
const yokosukaSouth = service(
  'jr-east-yokosuka',
  names(
    '保土ケ谷・鎌倉・久里浜方面',
    'Toward Hodogaya, Kamakura and Kurihama',
    '往保土谷、镰仓、久里滨',
  ),
);
const yokosukaNorth = service(
  'jr-east-yokosuka',
  names('品川・東京・千葉方面', 'Toward Shinagawa, Tokyo and Chiba', '往品川、东京、千叶'),
);
const shonanSouth = service(
  'jr-east-shonan-shinjuku',
  names('藤沢・平塚・小田原方面', 'Toward Fujisawa, Hiratsuka and Odawara', '往藤泽、平冢、小田原'),
);
const shonanNorth = service(
  'jr-east-shonan-shinjuku',
  names('渋谷・新宿・大宮方面', 'Toward Shibuya, Shinjuku and Omiya', '往涩谷、新宿、大宫'),
);
const naritaExpress = service(
  'jr-east-narita-express',
  names('成田空港方面', 'Toward Narita Airport', '往成田机场'),
);

const doors = installed('2019-11-13');

/**
 * Four 1F islands, numbered from the Keikyu side (east, z+) to the west. The south ends run past the
 * last stairs, by a schematic length, so that the plan has room for each track label.
 */
function island(numbers: string, z: number, tracks: PlatformTrack[]) {
  return area(
    `jr-east-platform-${numbers}`,
    '1F',
    paid,
    'platform',
    names(
      `JR ${numbers.replace('-', '・')}番のりば`,
      `JR Platforms ${numbers.replace('-', '·')}`,
      `JR ${numbers.replace('-', '·')} 号站台`,
    ),
    [-54, z, 40, z + 4],
    { tracks },
  );
}

export const islands = {
  '3-4': island('3-4', 19, [
    track('3', 'z+', [negishi], doors),
    track('4', 'z-', [keihinTohoku, yokohamaLine], doors),
  ]),
  '5-6': island('5-6', 11, [
    track('5', 'z+', [tokaidoSouth], noDoors),
    track('6', 'z-', [tokaidoSouth], noDoors),
  ]),
  '7-8': island('7-8', 3, [
    track('7', 'z+', [tokaidoNorth], noDoors),
    track('8', 'z-', [tokaidoNorth], noDoors),
  ]),
  '9-10': island('9-10', -5, [
    track('9', 'z+', [yokosukaSouth, shonanSouth], noDoors),
    track('10', 'z-', [yokosukaNorth, shonanNorth, naritaExpress], noDoors),
  ]),
};

/**
 * Three B1F gate areas. The South and Central South halls are joined inside the gates by the South
 * Court; the north concourse and the North Gate hall meet the others on the platforms only.
 */
const southHall = area(
  'jr-east-south-hall',
  'B1F',
  paid,
  'concourse',
  names('JR 南改札内', 'JR South Gate concourse', 'JR 南检票口内'),
  [-42, -6, -28, 24],
);
const southCourt = area(
  'jr-east-south-court',
  'B1F',
  paid,
  'passage',
  names('JR 改札内 南北通路（SOUTH COURT）', 'JR South Court', 'JR 检票口内通道（SOUTH COURT）'),
  [-28, -6, -14, 24],
);
const centralSouthHall = area(
  'jr-east-central-south-hall',
  'B1F',
  paid,
  'concourse',
  names('JR 南側コンコース', 'JR south concourse', 'JR 南侧大厅'),
  [-14, -6, -6, 24],
);
export const centralNorthHall = area(
  'jr-east-central-north-hall',
  'B1F',
  paid,
  'concourse',
  names('JR 北側コンコース', 'JR north concourse', 'JR 北侧大厅'),
  [6, -6, 22, 24],
);
const northHall = area(
  'jr-east-north-hall',
  'B1F',
  paid,
  'concourse',
  names('JR 北改札内', 'JR North Gate concourse', 'JR 北检票口内'),
  [26, -6, 36, 24],
);

walk('jr-east-south-hall-south-court', southHall, southCourt);
walk('jr-east-south-court-central-south', southCourt, centralSouthHall);

gate(
  'jr-east-south-gate',
  southPassage,
  southHall,
  names('JR 南改札', 'JR South Gate', 'JR 南检票口'),
  { x: -42, z: 6 },
  true,
);
gate(
  'jr-east-central-south-gate',
  centralPassage,
  centralSouthHall,
  names('JR 中央南改札', 'JR Central South Gate', 'JR 中央南检票口'),
  { x: -6, z: 9 },
  true,
);
gate(
  'jr-east-central-north-gate',
  centralPassage,
  centralNorthHall,
  names('JR 中央北改札', 'JR Central North Gate', 'JR 中央北检票口'),
  { x: 6, z: 9 },
  true,
);
gate(
  'jr-east-cial-gate',
  cialFloor,
  centralNorthHall,
  names('JR シァル改札', 'JR Cial Gate', 'JR CIAL 检票口'),
  { x: 9, z: -6 },
  null,
  { hoursNote: '07:00–22:30 JST', note: 'IC cards only, unstaffed.' },
);
gate(
  'jr-east-north-gate',
  northPassage,
  northHall,
  names('JR 北改札', 'JR North Gate', 'JR 北检票口'),
  { x: 36, z: 6 },
  null,
  {
    hoursNote: '05:35–last train JST',
    note: 'JR states that no lift reaches the platforms from this gate.',
  },
);

type Island = keyof typeof islands;
type Side = 'south' | 'north' | 'escalator';

const halls = {
  south: { hall: southHall, label: names('南改札', 'South Gate', '南检票口') },
  'central-south': {
    hall: centralSouthHall,
    label: names('南側コンコース', 'south concourse', '南侧大厅'),
  },
  'central-north': {
    hall: centralNorthHall,
    label: names('北側コンコース', 'north concourse', '北侧大厅'),
  },
  north: { hall: northHall, label: names('北改札', 'North Gate', '北检票口') },
};
const sides: Record<Side, ReturnType<typeof names>> = {
  south: names('南側', 'south side', '南端'),
  north: names('北側', 'north side', '北端'),
  escalator: names('エスカレーター側', 'escalator side', '扶梯侧'),
};
/** Centre line of each island. */
const centre: Record<Island, number> = { '9-10': -3, '7-8': 5, '5-6': 13, '3-4': 21 };

function label(island: Island, hall: ReturnType<typeof names>, side?: Side) {
  const suffix = side ? sides[side] : null;
  return names(
    `JR ${island.replace('-', '・')}番線 ${hall.ja}${suffix ? ` ${suffix.ja}` : ''}`,
    `JR Tracks ${island.replace('-', '·')} ${hall.en}${suffix ? `, ${suffix.en}` : ''}`,
    `JR ${island.replace('-', '·')} 号站台 ${hall.zh}${suffix ? ` ${suffix.zh}` : ''}`,
  );
}

function flight(
  island: Island,
  from: keyof typeof halls,
  side: Side | undefined,
  [low, high]: readonly [number, number],
  devices: readonly ('stairs' | 'escalator')[],
  lowOffset = 0,
) {
  const z = centre[island];
  bank(
    `jr-east-${from}-${island}${side ? `-${side}` : ''}`,
    halls[from].hall,
    islands[island],
    label(island, halls[from].label, side),
    [low, z + lowOffset],
    [high, z],
    devices,
  );
}

const both = ['stairs', 'escalator'] as const;
const stairs = ['stairs'] as const;

for (const island of ['9-10', '3-4'] as const) {
  flight(island, 'south', undefined, [-34, -31], both);
}
for (const island of ['7-8', '5-6'] as const) {
  flight(island, 'south', 'south', [-39, -36], both);
  flight(island, 'south', 'north', [-32, -29], both);
}

flight('9-10', 'central-south', 'escalator', [-12.5, -18], ['escalator'], -1.9);
for (const island of ['9-10', '7-8', '5-6', '3-4'] as const) {
  const west = island === '9-10';
  flight(island, 'central-south', 'south', [-12.5, west ? -14 : -15.5], stairs, west ? 2 : 0);
  flight(island, 'central-south', 'north', [-7.8, -4], west ? stairs : both);
  flight(island, 'central-north', 'south', [8.5, 4.5], west ? stairs : both);
  flight(island, 'central-north', 'north', [17.5, 21], west ? both : stairs);
}

flight('9-10', 'north', 'south', [31, 28], both);
flight('9-10', 'north', 'north', [34, 37], stairs);
flight('7-8', 'north', undefined, [30, 27], both);
flight('5-6', 'north', undefined, [30, 27], both);
flight('3-4', 'north', undefined, [31, 28], both);

/** One lift per island in the South Court and one in the north concourse. */
for (const [island, south] of [
  ['9-10', -21],
  ['7-8', -21],
  ['5-6', -19.5],
  ['3-4', -17.5],
] as const) {
  const z = centre[island];
  lift(
    `jr-east-south-court-lift-${island}`,
    label(island, names('SOUTH COURT', 'South Court', 'SOUTH COURT')),
    [
      [southCourt, 'B1F', south, z],
      [islands[island], '1F', south, z],
    ],
  );
  lift(`jr-east-central-north-lift-${island}`, label(island, halls['central-north'].label), [
    [centralNorthHall, 'B1F', 13, z],
    [islands[island], '1F', 13, z],
  ]);
}
