import type { FareZone, LocalizedNames, StationPlace } from '@senkiro/contracts';
import { names, type Point } from '../hub-kit/hub-builder.ts';
import type { Bounds } from '../hub-kit/parts.ts';
import { goodStream, metroMap, sector, tokyuMap } from './sources.ts';
import {
  eastPlaza,
  hachikoSquare,
  hikarieStreet,
  markCityStreet,
  miyamasuzakaPlaza,
} from './streets.ts';

/**
 * Public floors below the street, B1F to B3F. North is z−, east x+.
 *
 * Two public ways between B2F and the B3F ring are left out: the slopes on both sides of the paid hall
 * and the moving walkway beside the western one. They cross a floor without a stair or a lift, and the
 * contract has no link for that (see unconfirmed.ts). The two floors still meet through B1F.
 */
export const underground = sector([tokyuMap.id, metroMap.id, goodStream.id]);
const { area, bank, entrance, lift, slope, walk } = underground;
const unpaid = 'unpaid' satisfies FareZone;

const up = { kind: 'escalator', direction: 'forward' } as const;
const steps = 'The plan draws steps between the two parts.';

/** B2F, west to east. The plan draws it as one floor with one step-free line from end to end. */
export const b2fWest = area(
  'tokyu-b2f-west',
  'B2F',
  unpaid,
  'concourse',
  names('地下2階 道玄坂・ハチ公側', 'B2F, Dogenzaka and Hachiko side', '地下 2 层 道玄坂·八公侧'),
  [
    [-118, -10, -82, 6],
    [-82, -10, -60, -3],
    [-60, -10, -42, 6],
    [-42, -10, -25, -6],
    [-42, 3, -25, 12],
  ],
);
export const b2fEast = area(
  'tokyu-b2f-east',
  'B2F',
  unpaid,
  'concourse',
  names('地下2階 宮益坂側', 'B2F, Miyamasuzaka side', '地下 2 层 宫益坂侧'),
  [
    [-25, -10, 5, 12],
    [5, -10, 24, -4],
    [5, 4, 24, 24],
  ],
);
export const b2fNorth = area(
  'tokyu-b2f-north',
  'B2F',
  unpaid,
  'passage',
  names('地下2階 宮益坂東側', 'B2F, east of Miyamasuzaka', '地下 2 层 宫益坂东侧'),
  [
    [18, -28, 44, -16],
    [18, -16, 24, -10],
    [36, -16, 44, 14],
  ],
);
walk('tokyu-b2f-west-east', b2fWest, b2fEast);
walk('tokyu-b2f-east-north', b2fEast, b2fNorth);

/** B1F, west part: exits A0 to A8 and the しぶちか shops. */
const b1fWest = area(
  'tokyu-b1f-west',
  'B1F',
  unpaid,
  'passage',
  names('渋谷ちかみち', 'Shibuya Chikamichi', '涩谷近道（地下通道）'),
  [
    [-130, 4, -98, 9],
    [-98, -10, -56, 5],
    [-64, 5, -62, 12],
  ],
);
const b1fA2 = area(
  'tokyu-b1f-a2-lobby',
  'B1F',
  unpaid,
  'passage',
  names('地下1階 SHIBUYA109側', 'B1F, SHIBUYA109 side', '地下 1 层 SHIBUYA109 侧'),
  [-114, -10, -98, 3],
);
const b1fA6 = area(
  'tokyu-b1f-a6-passage',
  'B1F',
  unpaid,
  'passage',
  names('地下1階 A6側通路', 'B1F passage at A6', '地下 1 层 A6 侧通道'),
  [
    [-62, -15, -46, -10],
    [-54, -10, -48, 8],
  ],
);
const shibuchika = area(
  'tokyu-b1f-shibuchika',
  'B1F',
  unpaid,
  'passage',
  names('しぶちか', 'Shibuchika', '涩谷地下街 Shibuchika'),
  [
    [-62, 8, -24, 23],
    [-42, -7, -28, 8],
  ],
);
walk('tokyu-b1f-west-a2', b1fWest, b1fA2, false, steps);
walk('tokyu-b1f-west-a6', b1fWest, b1fA6);
walk('tokyu-b1f-a6-shibuchika', b1fA6, shibuchika);
walk('tokyu-b1f-west-shibuchika', b1fWest, shibuchika, false, steps);

/** B1F, east part: exits B2 to B4. The passage in the middle goes up a few steps and down again. */
const b1fB2 = area(
  'tokyu-b1f-b2-hall',
  'B1F',
  unpaid,
  'passage',
  names('地下1階 B2側', 'B1F at B2', '地下 1 层 B2 侧'),
  [1, -2, 26, 10],
);
const b1fB3 = area(
  'tokyu-b1f-b3-b4-hall',
  'B1F',
  unpaid,
  'passage',
  names('地下1階 B3・B4側', 'B1F at B3 and B4', '地下 1 层 B3·B4 侧'),
  [
    [26, -2, 34, 3],
    [34, -2, 45, 16],
  ],
);
walk('tokyu-b1f-b2-b3', b1fB2, b1fB3, false, steps);

/** B1F, below the East Exit: exits B6 and B7. */
const b1fEastExit = area(
  'tokyu-b1f-east-exit',
  'B1F',
  unpaid,
  'passage',
  names('地下1階 東口側', 'B1F at the East Exit', '地下 1 层 东口侧'),
  [-2, 12, 8, 54],
);

/** B3F: the ring between the two Hikarie Gates, both wings, and the passage below National Route 246. */
export const b3fRing = area(
  'tokyu-b3f-ring',
  'B3F',
  unpaid,
  'concourse',
  names(
    '地下3階 渋谷ヒカリエ改札前',
    'B3F, Shibuya Hikarie Gates',
    '地下 3 层 涩谷 Hikarie 检票口前',
  ),
  [
    [20, 42, 42, 46],
    [20, 46, 28, 52],
    [34, 46, 42, 52],
    [20, 52, 42, 56],
  ],
  { note: 'Runs round an opening in the floor.' },
);
const b3fWest = area(
  'tokyu-b3f-west-wing',
  'B3F',
  unpaid,
  'passage',
  names(
    '地下3階 渋谷スクランブルスクエア側',
    'B3F, Shibuya Scramble Square side',
    '地下 3 层 涩谷 Scramble Square 侧',
  ),
  [7, 42, 20, 54],
);
const b3fEast = area(
  'tokyu-b3f-east-wing',
  'B3F',
  unpaid,
  'passage',
  names('地下3階 渋谷ヒカリエ側', 'B3F, Shibuya Hikarie side', '地下 3 层 涩谷 Hikarie 侧'),
  [42, 40, 58, 56],
);
const routePassage = area(
  'tokyu-b3f-national-road-passage',
  'B3F',
  unpaid,
  'passage',
  names('国道地下通路', 'National Route underground passage', '国道地下通道'),
  [
    [18, 56, 24, 80],
    [24, 76, 34, 80],
    [28, 80, 34, 92],
    [12, 92, 52, 102],
    [46, 102, 54, 110],
  ],
  { note: 'Narrowed by closed construction areas on both sides, as drawn in August 2026.' },
);
const b3fNorth = area(
  'tokyu-b3f-north-passage',
  'B3F',
  unpaid,
  'passage',
  names('地下3階 B1側通路', 'B3F passage at B1', '地下 3 层 B1 侧通道'),
  [
    [22, -34, 40, -23],
    [37, -56, 48, -34],
  ],
);
walk('tokyu-b3f-ring-west', b3fRing, b3fWest);
walk('tokyu-b3f-ring-east', b3fRing, b3fEast);
walk('tokyu-b3f-ring-national-road', b3fRing, routePassage);

/** Ways between the public floors. The label says where the plan sends the stair. */
const way = (ja: string, en: string, zh: string) =>
  names(`地下連絡 ${ja}`, `Underground way ${en}`, `地下连接 ${zh}`);
const slopeNote =
  'The plan draws a slope down to B3F outside the gates and gives no gradient. Its step-free line uses the lifts instead.';
slope(
  'tokyu-slope-west',
  b3fRing,
  b2fEast,
  way('B2F・B3F西側スロープ', 'west slope B2F–B3F', 'B2F–B3F 西侧坡道'),
  [22, 43.2],
  [22, 22.8],
  {
    note: slopeNote,
    walkway: {
      direction: 'forward',
      note: 'The arrow on the plan points up to B2F. No source gives running hours or a gradient.',
    },
  },
);
slope(
  'tokyu-slope-east',
  b3fRing,
  b2fNorth,
  way('B2F・B3F東側スロープ', 'east slope B2F–B3F', 'B2F–B3F 东侧坡道'),
  [41, 43.2],
  [41, 12.8],
  { note: slopeNote },
);
bank(
  'tokyu-way-a2',
  b2fWest,
  b1fA2,
  way('A2側', 'at A2', 'A2 侧'),
  [-113, 1.7],
  [-107.5, 0],
  ['stairs'],
);
bank(
  'tokyu-way-a0-a1',
  b2fWest,
  b1fWest,
  way('A0・A1側', 'at A0 and A1', 'A0·A1 侧'),
  [-91, 4],
  [-95, 3.5],
  ['stairs', up],
);
bank(
  'tokyu-way-atm',
  b2fWest,
  b1fWest,
  way('渋谷ちかみち西側', 'at the west end of Chikamichi', '涩谷近道西侧'),
  [-96, -6],
  [-93, -7],
  ['stairs'],
);
bank(
  'tokyu-way-a3',
  b2fWest,
  b1fWest,
  way('A3側', 'at A3', 'A3 侧'),
  [-86, -8.3],
  [-89.5, -6.5],
  ['stairs'],
);
bank(
  'tokyu-way-a4-a5',
  b2fWest,
  b1fWest,
  way('A4・A5側', 'at A4 and A5', 'A4·A5 侧'),
  [-57, -0.8],
  [-60, -0.9],
  ['stairs', up],
);
bank(
  'tokyu-way-a6',
  b2fWest,
  b1fA6,
  way('A6側', 'at A6', 'A6 侧'),
  [-50, -7.5],
  [-51, -4],
  ['stairs'],
);
bank(
  'tokyu-way-a7',
  b2fWest,
  shibuchika,
  way('A7側', 'at A7', 'A7 侧'),
  [-44, -0.3],
  [-39.5, -1.5],
  ['stairs', 'escalator'],
);
bank(
  'tokyu-way-a8',
  b2fWest,
  shibuchika,
  way('A8側', 'at A8', 'A8 侧'),
  [-28.7, 8.3],
  [-26, 11],
  ['stairs', up],
);
bank('tokyu-way-b2', b2fEast, b1fB2, way('B2側', 'at B2', 'B2 侧'), [16, 8], [12, 8], ['stairs']);
bank(
  'tokyu-way-b2-b3-b4',
  b2fNorth,
  b1fB3,
  way('B2・B3・B4側', 'at B2, B3 and B4', 'B2·B3·B4 侧'),
  [41.4, 6],
  [42.7, 3],
  ['stairs', up],
);
bank(
  'tokyu-way-east-exit',
  b2fEast,
  b1fEastExit,
  way('東口側（地下2階から）', 'at the East Exit, from B2F', '东口侧（从地下 2 层）'),
  [7, 18.3],
  [5, 22],
  ['stairs', 'escalator'],
);
bank(
  'tokyu-way-east-exit-b3f',
  b3fWest,
  b1fEastExit,
  way('東口側（地下3階から）', 'at the East Exit, from B3F', '东口侧（从地下 3 层）'),
  [13, 44],
  [6, 44],
  ['escalator'],
);
bank(
  'tokyu-way-north',
  b3fNorth,
  b2fNorth,
  way('B1側', 'at B1', 'B1 侧'),
  [38.5, -29],
  [38.5, -25.5],
  ['stairs', 'escalator'],
);

const exitName = (code: string) => names(`${code}出口`, `Exit ${code}`, `${code} 出口`);
const liftName = (code: string) => names(`エレベーター${code}`, `Lift ${code}`, `${code} 号电梯`);

/**
 * Street slabs around the exits, drawn wide enough to keep 1F in one panel of the 2D plan. Their size says
 * nothing about the pavement, and no two of them are linked: no source describes the streets between them.
 */
const pavements = {
  a0: [-131, -3, -119, 3],
  a1: [-115, -1, -106, 16],
  a2: [-109, -17, -93, -12],
  a3: [-88, -17, -73, -10],
  a4: [-74, -1, -66, 12],
  a6: [-58, -20, -50, -9],
  a7: [-36, -14, -28, -9],
  b1: [41, -61, 49, -48],
  b2: [12, -16, 22, -11],
  b3: [27, -12, 47, -6],
  b4: [27, 19, 48, 25],
  c1: [35, 95, 57, 101],
  c2: [12, 88, 30, 120],
  c3: [19, 65, 27, 83],
} satisfies Record<string, Bounds>;

/** Numbered exits with a patch of street of their own. */
const [b1f, b3f, street] = ['B1F', 'B3F', '1F'] as const;
const exit = (
  code: keyof typeof pavements,
  below: StationPlace,
  low: 'B1F' | 'B3F',
  at: Point,
  stairs: Parameters<typeof underground.exit>[5],
) =>
  underground.exit(
    `tokyu-exit-${code}`,
    below,
    [low, street],
    exitName(code.toUpperCase()),
    at,
    stairs,
    undefined,
    pavements[code],
  );
exit('a0', b1fWest, b1f, [-127, 0], {
  at: [-128, 6],
  flights: ['stairs', up].map((flight) => ({
    ...(typeof flight === 'string' ? { kind: 'stairs' as const } : flight),
    hoursNote: 'Weekdays 4:35–0:45, weekends and holidays 4:35–0:35.',
  })),
});
exit('a1', b1fWest, b1f, [-110, 13], { at: [-112, 7] });
exit('a2', b1fA2, b1f, [-105, -14], { at: [-107, -8] });
exit('a3', b1fWest, b1f, [-84, -14], { at: [-85.5, -8.5] });
exit('a4', b1fWest, b1f, [-70, 3], { at: [-67, 3.5] });
exit('a6', b1fA6, b1f, [-54, -18], {
  at: [-56, -13],
  flights: [{ kind: 'stairs', note: 'The plan draws three mouths under one number.' }],
});
exit('a7', shibuchika, b1f, [-32, -12], {
  at: [-34, -5.5],
  flights: [{ kind: 'stairs', note: 'The plan draws two mouths under one number.' }],
});
exit('b1', b3fNorth, b3f, [45, -58], {
  at: [44, -52],
  flights: ['stairs', up],
});
exit('b2', b1fB2, b1f, [17, -13], {
  at: [15.5, -0.5],
  flights: ['stairs', up],
});
exit('b3', b1fB3, b1f, [44, -9], {
  at: [42.7, -1],
  flights: ['stairs', up],
});
exit('b4', b1fB3, b1f, [44.5, 22], { at: [43, 14.5] });
exit('c1', routePassage, b3f, [54, 98], {
  at: [48.5, 98],
  flights: ['stairs', 'escalator'],
});
exit('c3', routePassage, b3f, [23, 74], { at: [21.3, 77] });
export const c2Street = exit('c2', routePassage, b3f, [20, 104.5], {
  at: [19.5, 100],
  flights: (['stairs', 'escalator'] as const).map((kind) => ({
    kind,
    hoursNote: 'First train to last train.',
  })),
});

/** Numbered exits on a street that a gate or another exit opens onto as well. */
function sharedExit(
  code: string,
  below: StationPlace,
  pavement: StationPlace,
  at: Point,
  low: Point,
  high: Point,
  flights: Parameters<typeof bank>[6],
) {
  const slug = `tokyu-exit-${code.toLowerCase()}`;
  entrance(slug, pavement, exitName(code), at);
  bank(`${slug}-access`, below, pavement, exitName(code), low, high, flights);
}
sharedExit(
  'A5',
  shibuchika,
  markCityStreet,
  [-59, 26],
  [-59.3, 13],
  [-59, 20],
  [{ kind: 'stairs', note: 'The plan draws a northern and a southern flight under one number.' }],
);
sharedExit(
  'A8',
  shibuchika,
  hachikoSquare,
  [-32, 27],
  [-30, 20],
  [-32, 23],
  ['stairs', 'escalator'],
);
sharedExit('B5', b3fEast, hikarieStreet, [48.3, 51], [48.3, 47], [48.3, 47], ['escalator']);
sharedExit('B6', b1fEastExit, eastPlaza, [0, 46], [0, 40], [0, 43], ['stairs', 'escalator']);
sharedExit('B7', b1fEastExit, eastPlaza, [0, 14], [0, 20], [0, 17], ['stairs', 'escalator']);

/** Street patches of the lifts that are not beside a numbered exit. */
function liftHead(
  slug: string,
  code: string,
  floor: '1F' | '2F',
  [x, z]: Point,
  bounds: Bounds = [x - 1.5, z - 1.5, x + 3.5, z + 1.5],
) {
  const patch = area(
    `${slug}-head`,
    floor,
    unpaid,
    'passage',
    names(
      `エレベーター${code} ${floor}乗り場前`,
      `${floor} landing of lift ${code}`,
      `${code} 号电梯 ${floor} 门前`,
    ),
    bounds,
  );
  entrance(
    `${slug}-exit`,
    patch,
    names(
      `エレベーター${code} ${floor}出口`,
      `Lift ${code}, ${floor}`,
      `${code} 号电梯 ${floor} 出口`,
    ),
    [x + 2, z],
  );
  return patch;
}
const lift1: Point = [-67.5, -7];
lift('tokyu-lift-1', liftName('1'), [
  [b2fWest, 'B2F', lift1],
  [liftHead('tokyu-lift-1', '1', '1F', lift1), '1F', lift1],
]);
const lift109: Point = [-113, -7.5];
const street109 = area(
  'tokyu-lift-109-head',
  '1F',
  unpaid,
  'passage',
  names('SHIBUYA109 エレベーター前', 'Street at the SHIBUYA109 lift', 'SHIBUYA109 电梯门前'),
  [-114.5, -9, -109.5, -6],
);
entrance(
  'shibuya109-exit',
  street109,
  names('SHIBUYA109 地上', 'SHIBUYA109, street level', 'SHIBUYA109 地面'),
  [-111, -7.5],
);
lift(
  'tokyu-lift-109',
  names('SHIBUYA109 エレベーター', 'SHIBUYA109 lift', 'SHIBUYA109 电梯'),
  [
    [b2fWest, 'B2F', lift109],
    [street109, '1F', lift109],
  ],
  { hoursNote: '10:00–21:00.' },
);
lift('tokyu-lift-20b', liftName('20b'), [
  [b3fNorth, 'B3F', [31.3, -24.5]],
  [b2fNorth, 'B2F', [31.3, -24.5]],
]);
const lift20a: Point = [44, -41];
lift('tokyu-lift-20a', liftName('20a'), [
  [b3fNorth, 'B3F', lift20a],
  [liftHead('tokyu-lift-20a', '20a', '1F', lift20a, [41, -43, 48, -17]), '1F', lift20a],
]);
lift(
  'tokyu-lift-21',
  liftName('21'),
  [
    [b2fEast, 'B2F', [0.8, 6.7]],
    [miyamasuzakaPlaza, '1F', [0.8, 6.7]],
  ],
  { note: 'The plan says that it does not stop at B1F.' },
);
lift(
  'tokyu-lift-22',
  liftName('22'),
  [
    [b3fEast, 'B3F', [54, 43]],
    [hikarieStreet, '1F', [54, 43]],
  ],
  {
    hoursNote: 'First train to last train.',
    note: 'Two cars run between B3F and 1F. A third goes up to 4F inside Shibuya Hikarie and is not modelled.',
  },
);
const labelB2F = 'The plan prints B2F for the lower stop, on the floor it calls B3F at the gates.';
lift(
  'tokyu-lift-23-street',
  names('エレベーター23（地上行き）', 'Lift 23 to the street', '23 号电梯（往地面）'),
  [
    [b3fWest, 'B3F', [8.8, 51.5]],
    [eastPlaza, '1F', [8.8, 51.5]],
  ],
  { note: `${labelB2F} It adds that a change to JR goes by the street.` },
);
const lift31: Point = [50, 107.5];
lift(
  'tokyu-lift-31',
  liftName('31'),
  [
    [routePassage, 'B3F', lift31],
    [liftHead('tokyu-lift-31', '31', '2F', lift31, [35, 105, 54, 110]), '2F', lift31],
  ],
  { note: `${labelB2F} The upper stop is 2F; a stop at the street is not stated.` },
);
const lift32: Point = [14, 98];
lift(
  'tokyu-lift-32',
  liftName('32'),
  [
    [routePassage, 'B3F', lift32],
    [c2Street, '1F', lift32],
    [liftHead('tokyu-lift-32', '32', '2F', lift32), '2F', lift32],
  ],
  {
    note: `${labelB2F} It gives 2F as the upper end. The stop at the street comes from the venue in Shibuya Stream.`,
  },
);

/** Lift 23, the car that also serves 3F, is entered with the 3F concourse in upper.ts. */
export const lift23 = {
  below: b3fWest,
  name: names('エレベーター23（3F行き）', 'Lift 23 to 3F', '23 号电梯（往 3F）'),
  note: `${labelB2F} The Tokyu plan gives 3F as its upper end.`,
} satisfies { below: StationPlace; name: LocalizedNames; note: string };
