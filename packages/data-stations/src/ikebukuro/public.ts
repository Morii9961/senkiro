import type { FareZone } from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import type { Bounds } from '../hub-kit/parts.ts';
import {
  accessGuide,
  jrMap,
  jrMapEn,
  metroAccess,
  metroMap,
  metroMapEn,
  metroMapZh,
  sector,
  signGuide,
  tobuMap,
} from './sources.ts';

/**
 * Passages, roads and street exits outside every gate. The JR and Tokyo Metro plans draw the same
 * passages; where a plan shows steps the link says so, and where it draws one level surface the link is
 * step-free.
 */
export const publicWays = sector([
  jrMap.id,
  jrMapEn.id,
  metroMap.id,
  metroMapEn.id,
  metroMapZh.id,
  metroAccess.id,
  accessGuide.id,
]);
/** Exits that the ward’s sign guideline gives a compass name. */
const signedExits = sector([metroMap.id, jrMap.id, jrMapEn.id, accessGuide.id, signGuide.id]);
/** The square outside the Tobu South Gate. */
const westSquare = sector([tobuMap.id, jrMap.id, signGuide.id]);
export const publicSectors = [publicWays, signedExits, westSquare];

const { area, entrance, lift, walk } = publicWays;
const unpaid = 'unpaid' satisfies FareZone;
const road = (slug: string, ja: string, en: string, bounds: Parameters<typeof area>[5]) =>
  // The Chinese Tokyo Metro plan keeps the English road names.
  area(slug, 'B1F', unpaid, 'passage', names(ja, en, en), bounds);

/* The three east–west passages, the two pairs of roads and the ways that join them */

export const centralPassage = area(
  'central-passage',
  'B1F',
  unpaid,
  'passage',
  names('中央通路', 'Central Passage', '中央通道'),
  [
    [21, -76, 25, 48],
    [29, -76, 33, 48],
    [25, -76, 29, -42],
    [25, -30, 29, 5],
    [25, 19, 29, 30],
    [25, 42, 29, 48],
  ],
  { note: 'Runs around the three Marunouchi Line gate halls, which stand in the middle of it.' },
);
export const southPassage = area(
  'south-passage',
  'B1F',
  unpaid,
  'passage',
  names('南通路', 'South Passage', '南通道'),
  [
    [-10, -70, -4, -56],
    [-16, -56, -4, -2],
    [-22, -56, -16, -50],
    [-16, -2, -12, 12],
    [-8, -2, -4, 12],
    [-16, 12, -4, 24],
  ],
  { note: 'JR prints Southern Passage in English, Tokyo Metro South Passage.' },
);
export const northPassage = area(
  'north-passage',
  'B1F',
  unpaid,
  'passage',
  names('北通路', 'Northern Passage', '北通道'),
  [50, -46, 57, 10],
);
export const orangeRoad = road('orange-road', 'オレンジロード', 'Orange Road', [-4, -26, 21, -20]);
const appleRoad = road('apple-road', 'アップルロード', 'Apple Road', [33, -26, 50, -20]);
export const azeriaRoad = road('azeria-road', 'アゼリアロード', 'Azeria Road', [-4, 14, 21, 20]);
const cherryRoad = road('cherry-road', 'チェリーロード', 'Cherry Road', [33, 14, 62, 20]);
walk('orange-road-south', orangeRoad, southPassage);
walk('orange-road-central', orangeRoad, centralPassage);
walk('apple-road-central', appleRoad, centralPassage);
walk('apple-road-north', appleRoad, northPassage);
walk('azeria-road-south', azeriaRoad, southPassage);
walk('azeria-road-central', azeriaRoad, centralPassage);
walk('cherry-road-central', cherryRoad, centralPassage);
walk(
  'cherry-road-north',
  cherryRoad,
  northPassage,
  false,
  'JR draws steps where the Northern Passage meets Cherry Road by the いけふくろう statue.',
  { ways: ['steps'] },
);

const linkCorridor = area(
  'central-south-corridor',
  'B1F',
  unpaid,
  'passage',
  names(
    '中央通路・南通路 連絡通路',
    'Corridor between the Central and South Passages',
    '中央通道·南通道 连接通道',
  ),
  [-4, -62, 21, -56],
  { note: 'Tokyo Metro’s step-free line follows it. The plan does not name it.' },
);
walk('corridor-central', linkCorridor, centralPassage);
walk('corridor-south', linkCorridor, southPassage);

/**
 * Street slabs around the exits. They are drawn wide enough to keep 1F in one panel of the 2D plan. Their
 * size says nothing about the pavement, and no two of them are linked: no source describes the streets.
 */
const pavements: Record<string, Bounds> = {
  'exit-9': [35.6, -78, 40.4, -60],
  'exit-7': [13.6, -77, 18.4, -69],
  'exit-6a': [10.6, -67.5, 15.4, -62],
  'exit-6b': [5.6, -57, 10.4, -46],
  'west-exit-central': [24.6, -60, 30, -46],
  'west-exit-north': [51.1, -53, 55.9, -46],
  'exit-3': [-22.4, -82, -17.6, -67],
  'exit-2a': [-0.4, -112.5, 7.4, -107],
  'exit-1b': [-1.4, -120, 4.4, -115],
  'exit-1a': [-11.4, -133, -6.6, -122],
  'exit-8': [12.6, -88, 17.4, -80],
  'exit-c8': [12.6, -103, 17.4, -93],
  'exit-c7': [12.6, -118, 17.4, -108],
  'exit-c4': [21.6, -130, 26.4, -121],
  'exit-c3': [12.6, -150, 17.4, -134],
  'exit-c1b': [28.1, -137, 32.9, -131],
  'exit-c1a': [36.6, -142, 41.4, -136],
  'exit-c2': [36.6, -150, 41.4, -146.5],
  'exit-c9': [28.1, -116, 32.9, -104],
  'exit-c6': [36.6, -119, 41.4, -111],
  'exit-c10': [36.6, -106, 41.4, -98],
  'exit-27': [36.6, 12.5, 41.4, 29],
  'east-exit-north': [47, 23, 61.4, 28],
  'exit-42': [3.6, 38, 8.4, 43],
  'exit-43': [13.6, 45, 18.4, 56],
  'exit-41': [-0.4, 45, 4.4, 51],
  'exit-40': [-0.4, 56, 4.4, 68],
  'exit-39': [-12.4, 69, -5.8, 79],
  'exit-35': [23.5, 58, 29.4, 64],
  'exit-34': [35, 50, 41.4, 60],
};
const onStreet =
  (owner: typeof publicWays): typeof publicWays.exit =>
  (slug, below, storeys, label, at, stairs, car, pavement = pavements[slug]) =>
    owner.exit(slug, below, storeys, label, at, stairs, car, pavement);
const exit = onStreet(publicWays);
const signedExit = onStreet(signedExits);

/** Numbered exits as Tokyo Metro prints them. An asterisk there means limited hours, not stated. */
const limited = '利用時間に制限あり（時間は構内図に記載なし）';
const numbered = (n: string) => names(`${n}番出口`, `Exit ${n}`, `${n} 号出口`);
const floors = ['B1F', '1F'] as const;
const escalatorPair = ['escalator'] as const;

/* Central Passage, west part */

exit('exit-9', centralPassage, floors, numbered('9'), [38, -74], { at: [32.2, -74] });
exit('exit-7', centralPassage, floors, numbered('7'), [16, -72], { at: [21.8, -72] });
exit('exit-6a', linkCorridor, floors, numbered('6a'), [13, -66], { at: [13, -61] });
exit('exit-6b', linkCorridor, floors, numbered('6b'), [8, -51], { at: [8, -57] });
signedExit(
  'west-exit-central',
  centralPassage,
  floors,
  names('西口（中央）・19番出口', 'West Exit (Central) · Exit 19', '西口（中央）· 19 号出口'),
  [27, -54],
  { at: [23, -48], flights: ['stairs', 'escalator'] },
  {
    hoursNote: '5:00～0:30',
    note: 'The lift marked 地上へ beside exit 19 on the Tokyo Metro plan. The accessibility guide places it behind the stairs toward the West Exit.',
  },
);

/* Central Passage, east part */

exit('exit-36', centralPassage, floors, numbered('36'), [15, 26], { at: [21.8, 26] });
exit('exit-27', centralPassage, floors, numbered('27'), [39, 27], { at: [32.2, 27] });
const eastBranch = area(
  'central-passage-east-branch',
  'B1F',
  unpaid,
  'passage',
  names(
    '中央通路 42・43番出口方面',
    'Central Passage toward Exits 42 and 43',
    '中央通道 42·43 号出口方向',
  ),
  [11, 38, 21, 44],
);
walk('east-branch', centralPassage, eastBranch, null, 'No plan says whether this way is level.');
exit('exit-42', eastBranch, floors, numbered('42'), [6, 41], { at: [12, 41] });
exit('exit-43', eastBranch, floors, numbered('43'), [16, 49], { at: [16, 43] });
const eastEnd = area(
  'central-passage-east-end',
  'B1F',
  unpaid,
  'passage',
  names('中央通路 東端', 'Central Passage, east end', '中央通道 东端'),
  [21, 48, 33, 64],
);
walk(
  'east-end-slope',
  centralPassage,
  eastEnd,
  true,
  'A slope on the step-free line of the plan.',
  { ways: ['ramp'] },
);
exit('exit-34', eastEnd, floors, numbered('34'), [39, 54], { at: [32.2, 54] });
exit(
  'exit-35',
  eastEnd,
  floors,
  numbered('35'),
  [27, 61],
  { at: [23, 57], flights: escalatorPair },
  {
    hoursNote: '4:45～0:30',
    note: 'The accessibility guide describes the same lift as the one by exit 34, across 明治通り from the East Exit.',
  },
);

/* North side: West Exit (North) and East Exit (North) */

signedExit(
  'west-exit-north',
  northPassage,
  floors,
  names('西口（北）・20a番出口', 'West Exit (North) · Exit 20a', '西口（北）· 20a 号出口'),
  [53.5, -50],
  { at: [53.5, -44] },
);
signedExit(
  'east-exit-north',
  cherryRoad,
  floors,
  names('東口（北）・22番出口', 'East Exit (North) · Exit 22', '东口（北）· 22 号出口'),
  [59, 26],
  { at: [60, 18.5] },
);

/* South Passage, east end. JR and Seibu draw the same corridor with steps at its start. */

export const southEastCorridor = area(
  'south-passage-east-corridor',
  'B1F',
  unpaid,
  'passage',
  names(
    '南通路 東口（南）方面',
    'South Passage toward the East Exit (South)',
    '南通道 东口（南）方向',
  ),
  [-16, 28, -4, 36],
);
walk(
  'south-east-steps',
  southPassage,
  southEastCorridor,
  false,
  'Steps up from the South Passage.',
  { ways: ['steps'] },
);
const southFarEast = area(
  'south-passage-far-east',
  'B1F',
  unpaid,
  'passage',
  names('南通路 39～41番出口方面', 'South Passage toward Exits 39–41', '南通道 39～41 号出口方向'),
  [-16, 40, -4, 72],
);
walk('south-far-east-steps', southEastCorridor, southFarEast, false, 'Steps down after exit 38.', {
  ways: ['steps'],
});
exit('exit-41', southFarEast, floors, numbered('41'), [2, 46], { at: [-4.8, 46] });
exit('exit-40', southFarEast, floors, numbered('40'), [2, 60], {
  at: [-4.8, 60],
  flights: [{ kind: 'stairs', hoursNote: limited }],
});
exit('exit-39', southFarEast, floors, numbered('39'), [-10, 77], {
  at: [-10, 70],
  flights: [{ kind: 'stairs', hoursNote: limited }],
});

/* South Passage, west side */

const esola = area(
  'esola-lobby',
  'B1F',
  unpaid,
  'passage',
  names('南通路 エソラ池袋側', 'South Passage, Esola side', '南通道 Esola 一侧'),
  [-4, -74, 8, -62.8],
  { note: 'A slope joins it to the passage.' },
);
walk('esola-slope', southPassage, esola, true, 'A slope is marked on the plan.', {
  ways: ['ramp'],
});
const esolaStreet = exit(
  'exit-5',
  esola,
  floors,
  numbered('5'),
  [2, -70],
  { at: [-1, -66], flights: escalatorPair },
  {
    note: 'One of two lifts marked 地上へ side by side. The accessibility page counts the Esola lift to exit 4 and the exit list gives exit 5 none; the plan draws both lifts beside exit 5.',
  },
  [-1, -72, 7.4, -68],
);
lift(
  'exit-5-second-lift',
  names('5番出口側 2台目', 'Exit 5 side, second lift', '5 号出口一侧 第 2 部'),
  [
    [esola, 'B1F', [5.6, -70]],
    [esolaStreet, '1F', [5.6, -70]],
  ],
);

const southWest = area(
  'south-passage-west',
  'B1F',
  unpaid,
  'passage',
  names('南通路 3番出口方面', 'South Passage toward Exit 3', '南通道 3 号出口方向'),
  [-14, -92, -4, -70],
);
walk('south-west', southPassage, southWest, null, 'No plan says whether this part is level.');
exit('exit-3', southWest, floors, numbered('3'), [-20, -80], {
  at: [-13, -80],
  flights: ['stairs', 'escalator'],
});
const espaceArt = area(
  'espace-art',
  'B1F',
  unpaid,
  'passage',
  names('エスパス・アール', 'ESPACE ART', 'ESPACE ART'),
  [-14, -112, -4, -92],
);
walk('espace-art-slope', southWest, espaceArt, true, 'A slope is marked on the plan.', {
  ways: ['ramp'],
});
entrance('exit-2b', espaceArt, numbered('2b'), [-13, -98]);
exit('exit-2a', espaceArt, floors, numbered('2a'), [2, -111], {
  at: [-5, -111],
  flights: [{ kind: 'stairs', hoursNote: limited }],
});
const espaceArtEnd = area(
  'espace-art-west-end',
  'B1F',
  unpaid,
  'passage',
  names('エスパス・アール 西端', 'ESPACE ART, west end', 'ESPACE ART 西端'),
  [-14, -126, -4, -115],
);
walk('espace-art-steps', espaceArt, espaceArtEnd, false, 'Steps after exit 2a.', {
  ways: ['steps'],
});
exit('exit-1b', espaceArtEnd, floors, numbered('1b'), [2, -118], {
  at: [-5, -118],
  flights: [{ kind: 'stairs', hoursNote: limited }],
});
exit('exit-1a', espaceArtEnd, floors, numbered('1a'), [-9, -131], {
  at: [-9, -125],
  flights: [{ kind: 'stairs', hoursNote: limited }],
});

/* West Passage */

export const westPassage = area(
  'west-passage',
  'B1F',
  unpaid,
  'passage',
  names('西通路', 'West Passage', '西通道'),
  [21, -140, 33, -80],
);
walk(
  'west-central-steps',
  westPassage,
  centralPassage,
  false,
  'Stairs, an up and a down escalator and a stairlift, by exit 8. Both passages are printed B1F, so the steps are kept on one floor. A stairlift is not a step-free route in this model.',
  { ways: ['steps', 'escalator'] },
);
const passageDeMetro = area(
  'passage-de-metro',
  'B1F',
  unpaid,
  'passage',
  names('パサージュ・ドゥ・メトロ', 'PASSAGE DE METRO', 'PASSAGE DE METRO'),
  [-4, -108, 21, -103],
);
walk(
  'passage-de-metro-south',
  passageDeMetro,
  espaceArt,
  null,
  'No plan says whether it is level.',
);
walk(
  'passage-de-metro-west',
  passageDeMetro,
  westPassage,
  null,
  'No plan says whether it is level.',
);
exit('exit-8', westPassage, floors, numbered('8'), [15, -82], { at: [21.8, -82] });
exit('exit-c8', westPassage, floors, numbered('C8'), [15, -99], {
  at: [21.8, -99],
  flights: [{ kind: 'escalator', direction: 'forward', note: 'Up only.' }],
});
exit('exit-c10', westPassage, floors, numbered('C10'), [39, -103], { at: [32.2, -103] });
exit('exit-c9', westPassage, floors, numbered('C9'), [30.5, -108], null, {
  note: 'The lift that Tokyo Metro and the accessibility guide give for the Fukutoshin Line.',
});
exit('exit-c6', westPassage, floors, numbered('C6'), [39, -114], {
  at: [32.2, -114],
  flights: escalatorPair,
});
exit('exit-c7', westPassage, floors, numbered('C7'), [15, -114], {
  at: [21.8, -114],
  flights: escalatorPair,
});
exit(
  'exit-c4',
  westPassage,
  floors,
  numbered('C4'),
  [24, -124],
  { at: [22, -120], flights: [{ kind: 'escalator', hoursNote: limited }] },
  {
    note: 'The lift marked 地上へ beside exit C4 on the plan. The exit list gives C4 no lift of its own.',
  },
);
exit(
  'exit-c1b',
  westPassage,
  floors,
  numbered('C1b'),
  [30.5, -134],
  { at: [27, -131] },
  { note: 'On the step-free line of the plan, up a slope.' },
);
exit('exit-c1a', westPassage, floors, numbered('C1a'), [39, -138.8], { at: [32.2, -138.8] });
const westEnd = area(
  'west-passage-west-end',
  'B1F',
  unpaid,
  'passage',
  names(
    '西通路 C2・C3番出口方面',
    'West Passage toward Exits C2 and C3',
    '西通道 C2·C3 号出口方向',
  ),
  [21, -152, 33, -143],
);
walk('west-end-steps', westPassage, westEnd, false, 'Steps down at the west end.', {
  ways: ['steps'],
});
exit('exit-c2', westEnd, floors, numbered('C2'), [39, -148], { at: [32.2, -148] });
exit('exit-c3', westEnd, floors, numbered('C3'), [15, -148], { at: [21.8, -148] });

/* 1F: the covered square between the Tobu South Gate and the West Exit (South) */

export const southGateSquare = westSquare.area(
  'west-exit-south-square',
  '1F',
  unpaid,
  'passage',
  names('東武 南改札前広場', 'Square by the Tobu South Gate', '东武 南检票口前广场'),
  [-34, -62, -12, -22],
);
westSquare.entrance(
  'west-exit-south',
  southGateSquare,
  names('西口（南）・4番出口', 'West Exit (South) · Exit 4', '西口（南）· 4 号出口'),
  [-33, -46],
);
westSquare.bank(
  'west-exit-south-access',
  southPassage,
  southGateSquare,
  names('南通路・西口（南）', 'South Passage to the West Exit (South)', '南通道至西口（南）'),
  [-20, -53],
  [-26, -53],
  ['stairs', 'escalator'],
);
westSquare.bank(
  'west-square-south-passage',
  southPassage,
  southGateSquare,
  names('南通路・東武南改札前', 'South Passage to the Tobu South Gate', '南通道至东武南检票口前'),
  [-14, -30],
  [-19, -30],
  ['stairs', 'escalator'],
);
