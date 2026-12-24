import type { FareZone, PlatformTrack } from '@senkiro/contracts';
import { type Bounds, names, type Point, platformNames, track } from '../hub-kit/hub-builder.ts';
import { jrMap, jrPaid, jrPlatform11, lines, sector, wikipedia } from './sources.ts';

export const jrHokkaido = sector([jrMap.id, jrPlatform11.id, wikipedia.id]);
const { area, bank, gate, lift, walk } = jrHokkaido;
const unpaid = 'unpaid' satisfies FareZone;

/** West of the tracks’ middle; the platforms run east–west, track 2 in the south, track 11 in the north. */
const hall = area(
  'jr-hall',
  '1F',
  jrPaid,
  'concourse',
  names('JR 改札内コンコース', 'JR concourse inside the gates', 'JR 检票口内大厅'),
  [
    [-11, -37, 16, 13.5],
    [-23, -4, -11, 4],
    [16, -4, 23.5, 4],
    [16, -37, 19, -33],
    [16, -7.5, 21, -5],
  ],
  {
    note: 'Parts of this hall are fenced off for the Shinkansen works; the plan of 21 October 2026 still draws the ways to track 2.',
  },
);
export const westConcourse = area(
  'jr-west-concourse',
  '1F',
  unpaid,
  'concourse',
  names('JR 西コンコース', 'JR West Concourse', 'JR 西大厅'),
  [-33.5, -37, -23, 46],
  { note: 'Narrowed where it meets JR Tower since January 2024.' },
);
export const eastConcourse = area(
  'jr-east-concourse',
  '1F',
  unpaid,
  'concourse',
  names('JR 東コンコース', 'JR East Concourse', 'JR 东大厅'),
  [23.5, -37, 39, 46],
  { note: 'Narrowed where it meets JR Tower since February 2024.' },
);
gate(
  'jr-west-gate',
  hall,
  westConcourse,
  names('JR 西改札口', 'JR West Gate', 'JR 西检票口'),
  [-23, 0],
  true,
);
gate(
  'jr-east-gate',
  hall,
  eastConcourse,
  names('JR 東改札口', 'JR East Gate', 'JR 东检票口'),
  [23.5, 0],
  true,
);

const towards = {
  otaru: {
    railLineId: lines.hakodate,
    towards: names('小樽方面', 'Toward Otaru', '往小樽'),
  },
  asahikawa: {
    railLineId: lines.hakodate,
    towards: names('岩見沢・旭川方面', 'Toward Iwamizawa and Asahikawa', '往岩見沢、旭川'),
  },
  airport: {
    railLineId: lines.chitose,
    towards: names(
      '新千歳空港・苫小牧・函館方面',
      'Toward New Chitose Airport, Tomakomai and Hakodate',
      '往新千岁机场、苫小牧、函馆',
    ),
  },
  tobetsu: {
    railLineId: lines.sassho,
    towards: names(
      'あいの里公園・当別・北海道医療大学方面',
      'Toward Ainosato-koen, Tobetsu and Hokkaido-Iryodaigaku',
      '往あいの里公園、当別、北海道医療大学',
    ),
  },
};
const jrLabel = names('JR', 'JR', 'JR');

/** `lifts` and the two stair heads follow the plan’s icons: west stairs, a middle escalator, east stairs. */
function platform(
  numbers: readonly string[],
  tracks: PlatformTrack[],
  z: number,
  [x0, x1]: readonly [number, number],
  at: { west: number; escalator: number; east: number; lift: Point },
) {
  const id = numbers.join('-');
  const bounds: Bounds = [x0, z - 2, x1, z + 2];
  const place = area(
    `jr-platform-${id}`,
    '2F',
    jrPaid,
    'platform',
    platformNames(jrLabel, numbers),
    bounds,
    { tracks },
  );
  const on = (ja: string, en: string, zh: string) =>
    names(
      `JR ${numbers.join('・')}番ホーム ${ja}`,
      `JR Platform${numbers.length > 1 ? 's' : ''} ${numbers.join('·')}, ${en}`,
      `JR ${numbers.join('·')} 号站台 ${zh}`,
    );
  bank(
    `jr-${id}-west`,
    hall,
    place,
    on('西側', 'west', '西侧'),
    [at.west, z],
    [at.west - 4, z],
    ['stairs'],
  );
  bank(
    `jr-${id}-middle`,
    hall,
    place,
    on('中央', 'middle', '中央'),
    [at.escalator + 2.2, z],
    [at.escalator - 2, z],
    ['escalator'],
  );
  bank(
    `jr-${id}-east`,
    hall,
    place,
    on('東側', 'east', '东侧'),
    [at.east, z - 1],
    [at.east + 10, z],
    ['stairs'],
  );
  lift(`jr-${id}-lift`, on('東側', 'east', '东侧'), [
    [hall, '1F', at.lift],
    [place, '2F', [at.lift[0], z]],
  ]);
}

platform(['2'], [track('2', 'z-', [towards.otaru])], 11, [-30, 30], {
  west: -9.5,
  escalator: 3.5,
  east: 13,
  lift: [9, 11.5],
});
platform(
  ['3', '4'],
  [track('3', 'z+', [towards.otaru]), track('4', 'z-', [towards.otaru])],
  2,
  [-40, 40],
  { west: -9.5, escalator: 2.5, east: 13, lift: [10.5, 2.5] },
);
platform(
  ['5', '6'],
  [track('5', 'z+', [towards.airport]), track('6', 'z-', [towards.airport])],
  -7,
  [-40, 40],
  { west: -9.5, escalator: 2.5, east: 13, lift: [19.5, -6.2] },
);
const throughServices = [towards.airport, towards.asahikawa];
platform(
  ['7', '8'],
  [track('7', 'z+', throughServices), track('8', 'z-', throughServices)],
  -16.5,
  [-30, 30],
  { west: -9.5, escalator: 3.5, east: 13, lift: [13, -14.8] },
);
platform(
  ['9', '10'],
  [track('9', 'z+', throughServices), track('10', 'z-', throughServices)],
  -25.5,
  [-30, 30],
  { west: -9.5, escalator: 2.5, east: 13, lift: [13, -24.4] },
);
platform(['11'], [track('11', 'z+', [towards.tobetsu])], -34.5, [-25, 25], {
  west: -9.5,
  escalator: 3.5,
  east: 13,
  lift: [17.5, -34.5],
});

/** Behind JR Tower; the outdoor way beside it belongs to the plaza. */
const indoorWay = area(
  'jr-indoor-way',
  '1F',
  unpaid,
  'passage',
  names('JR 東西連絡 屋内通路', 'Indoor way between the JR concourses', 'JR 东西大厅间室内通道'),
  [-23, 33, 23.5, 37],
);
walk('jr-indoor-way-west', westConcourse, indoorWay, null);
walk('jr-indoor-way-east', eastConcourse, indoorWay, null);
