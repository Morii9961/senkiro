import type { FareZone, StationPlace } from '@senkiro/contracts';
import { names, type Point } from '../hub-kit/hub-builder.ts';
import { jrMap, sector, subwayMap } from './sources.ts';

/** Public floors at street level and below. Paid halls are entered with their own operator. */
export const publicWays = sector([jrMap.id, subwayMap.id]);
const { area, bank, entrance, exit, lift, walk } = publicWays;
const unpaid = 'unpaid' satisfies FareZone;

export const concourse = area(
  'jr-central-concourse',
  '1F',
  unpaid,
  'concourse',
  names('JR 中央コンコース', 'JR central concourse', 'JR 中央大厅'),
  [2, -44, 22, 42],
  { note: 'Runs from the Hakata Exit to the Chikushi Exit, outside every gate.' },
);
entrance('jr-hakata-exit', concourse, names('博多口', 'Hakata Exit', '博多口'), [12, -42.8]);
entrance('jr-chikushi-exit', concourse, names('筑紫口', 'Chikushi Exit', '筑紫口'), [12, 40.8]);

const hakataPlaza = area(
  'hakata-plaza',
  '1F',
  unpaid,
  'passage',
  names('博多口 駅前広場', 'Hakata Exit plaza', '博多口 站前广场'),
  [-30, -96, 28, -44],
);
const chikushiPlaza = area(
  'chikushi-plaza',
  '1F',
  unpaid,
  'passage',
  names('筑紫口 駅前広場', 'Chikushi Exit plaza', '筑紫口 站前广场'),
  [-14, 42, 38, 58],
);
/** Drawn as one surface by the subway; no source says whether it is level. */
walk('jr-concourse-hakata-plaza', concourse, hakataPlaza, null);
walk('jr-concourse-chikushi-plaza', concourse, chikushiPlaza, null);

export const westConcourse = area(
  'subway-west-concourse',
  'B1F',
  unpaid,
  'concourse',
  names('地下鉄 博多口側コンコース', 'Subway concourse, Hakata Exit side', '地铁 博多口侧大厅'),
  [
    [-14, -80, 22, -64],
    [-14, -64, -4, -46],
  ],
);
export const centralPassage = area(
  'subway-central-passage',
  'B1F',
  unpaid,
  'passage',
  names('地下鉄 中央連絡通路', 'Subway central passage', '地铁 中央连接通道'),
  [
    [-14, -46, 20, -40],
    [2, -40, 20, 12],
  ],
  {
    note: 'The plan does not name this passage; it links the Hakata Gate side to the Central Gate.',
  },
);
export const westPassage = area(
  'subway-west-passage',
  'B1F',
  unpaid,
  'passage',
  names('地下鉄 西側通路', 'Subway west passage', '地铁 西侧通道'),
  [-22, -118, -14, -60],
  { note: 'The plan does not name this passage.' },
);
const gionPassage = area(
  'subway-gion-passage',
  'B1F',
  unpaid,
  'passage',
  names('祇園駅方面 連絡通路', 'Passage toward Gion Station', '往祇園站方向 连接通道'),
  [4, -106, 20, -80],
  {
    note: 'Continues to Gion Station; the model stops at the last exits drawn on the station plan.',
  },
);
export const kittePassage = area(
  'subway-kitte-passage',
  'B1F',
  unpaid,
  'passage',
  names('KITTE博多方面 通路', 'Passage toward KITTE Hakata', '往KITTE博多方向 通道'),
  [-34, -60, -14, -52],
  { note: 'Continues to exits 西23 and 西24, which the plan names but does not draw.' },
);
export const eastConcourse = area(
  'subway-east-concourse',
  'B1F',
  unpaid,
  'concourse',
  names('地下鉄 筑紫口側コンコース', 'Subway concourse, Chikushi Exit side', '地铁 筑紫口侧大厅'),
  [
    [-14, 16, 4, 50],
    [12, 16, 34, 23],
    [4, 23, 34, 30],
    [18, 30, 34, 42],
    [4, 42, 34, 50],
    [0, 50, 12, 80],
  ],
  { note: 'No underground way to the Hakata Exit side: the two halves meet at street level.' },
);
export const westLowerHall = area(
  'subway-west-lower-hall',
  'B2F',
  unpaid,
  'concourse',
  names('地下鉄 地下2階 連絡ホール', 'Subway B2F connecting hall', '地铁 地下 2 层连接厅'),
  [-20, -112, -6, -84],
);
const westLanding = area(
  'subway-west-landing',
  'B3F',
  unpaid,
  'passage',
  names('地下鉄 地下3階 乗り継ぎ踊り場', 'Subway B3F escalator landing', '地铁 地下 3 层扶梯平台'),
  [-14, -104, -6, -94],
);
export const nanakumaLobby = area(
  'subway-nanakuma-lobby',
  'B4F',
  unpaid,
  'concourse',
  names('地下鉄 七隈線改札口 改札外', 'Subway Nanakuma Line Gate lobby', '地铁 七隈线检票口外'),
  [-18, -116, -6, -90],
);
export const centralLobby = area(
  'subway-central-lobby',
  'B2F',
  unpaid,
  'concourse',
  names('地下鉄 中央改札口 改札外', 'Subway Central Gate lobby', '地铁 中央检票口外'),
  [0, 0, 20, 14],
);

walk('subway-west-concourse-central-passage', westConcourse, centralPassage);
walk('subway-west-concourse-west-passage', westConcourse, westPassage);
/** The published lift routes do not use these two, and the plan does not say whether they are level. */
walk('subway-west-concourse-gion-passage', westConcourse, gionPassage, null);
walk('subway-west-concourse-kitte-passage', westConcourse, kittePassage, null);

/** The subway prints the kanji and the number; a lift keeps its own exit number. */
const side = { 西: 'West', 中: 'Central', 東: 'East' } as const;
const exitName = (area: keyof typeof side, number: number) =>
  names(
    `地下鉄 ${area}${number}番出口`,
    `Subway Exit ${side[area]} ${number}`,
    `地铁 ${area}${number} 号出口`,
  );
const both = ['stairs', 'escalator'] as const;

/** Exits that come up inside the central concourse. 中1 is the lift beside 中2. */
bank('subway-c4-access', centralPassage, concourse, exitName('中', 4), [5, -33], [5, -38], both);
bank('subway-c3-access', centralPassage, concourse, exitName('中', 3), [5, -20], [5, -15], both);
bank('subway-c2-access', centralPassage, concourse, exitName('中', 2), [18.5, 0], [18.5, -5], both);
bank('subway-e1-access', eastConcourse, concourse, exitName('東', 1), [-1, 24], [4.5, 27], both);
lift('subway-c1-lift', exitName('中', 1), [
  [centralLobby, 'B2F', [16, 8]],
  [centralPassage, 'B1F', [16, 8]],
  [concourse, '1F', [16, 8]],
]);
bank(
  'subway-central-gate-a',
  centralLobby,
  centralPassage,
  names('地下鉄 中央改札口 連絡1', 'Subway Central Gate stairs 1', '地铁 中央检票口 连接 1'),
  [5, 3],
  [5, -7],
  both,
);
bank(
  'subway-central-gate-b',
  centralLobby,
  centralPassage,
  names('地下鉄 中央改札口 連絡2', 'Subway Central Gate stairs 2', '地铁 中央检票口 连接 2'),
  [11, 3],
  [11, -7],
  both,
);

/** Exits on a forecourt, which the subway draws as one surface with the concourse. */
function plazaExit(
  slug: string,
  label: ReturnType<typeof exitName>,
  below: StationPlace,
  low: Point,
  plaza: StationPlace,
  [x, z]: Point,
  flights: readonly ('stairs' | 'escalator')[] = ['stairs'],
) {
  entrance(slug, plaza, label, [x, z]);
  bank(`${slug}-access`, below, plaza, label, low, [x - 1.5, z], flights);
}
const west = (
  number: number,
  below: StationPlace,
  low: Point,
  at: Point,
  flights?: readonly ('stairs' | 'escalator')[],
) =>
  plazaExit(`subway-exit-w${number}`, exitName('西', number), below, low, hakataPlaza, at, flights);
west(1, westConcourse, [14, -66], [14, -58], both);
west(2, westConcourse, [20, -69], [20, -60]);
west(3, westConcourse, [20, -75], [26, -54]);
west(4, westConcourse, [8, -78], [26, -74]);
west(7, gionPassage, [8, -88], [20, -86]);
west(9, gionPassage, [8, -96], [18, -93]);
west(10, westConcourse, [-10, -72], [3, -70]);
west(13, westPassage, [-19, -74], [-2, -90]);
west(14, westConcourse, [-10, -52], [-18, -53], both);
west(16, kittePassage, [-22, -58], [-26, -79]);
west(17, westPassage, [-19, -82], [-20, -88], both);
west(22, kittePassage, [-29, -56], [-27, -70], both);

const streets = ['B1F', '1F'] as const;
exit('subway-exit-w8', gionPassage, streets, exitName('西', 8), [28, -104], { at: [18, -100] });
exit('subway-exit-w11', gionPassage, streets, exitName('西', 11), [8, -106], { at: [8, -103] });
exit('subway-exit-w19', westPassage, streets, exitName('西', 19), [-18, -114], null, {});
exit('subway-exit-w20', westPassage, streets, exitName('西', 20), [-30, -104], {
  at: [-20.5, -106],
  flights: both,
});
exit('subway-exit-w21', westPassage, streets, exitName('西', 21), [-30, -114], {
  at: [-20.5, -114],
  flights: ['escalator'],
});

/** 西15 is a lift with every public floor of the Nanakuma Line side; it also serves the car park. */
entrance('subway-exit-w15', hakataPlaza, exitName('西', 15), [-13.5, -93]);
lift(
  'subway-w15-lift',
  exitName('西', 15),
  [
    [nanakumaLobby, 'B4F', [-16, -93]],
    [westLowerHall, 'B2F', [-16, -93]],
    [westPassage, 'B1F', [-16, -93]],
    [hakataPlaza, '1F', [-16, -93]],
  ],
  { note: 'The car also stops at B3F, where it serves the car park only.' },
);
lift(
  'subway-west-concourse-lift',
  names('地下鉄 博多口側エレベーター', 'Subway lift, Hakata Exit side', '地铁 博多口侧电梯'),
  [
    [nanakumaLobby, 'B4F', [-16, -108]],
    [westLowerHall, 'B2F', [-16, -108]],
    [westPassage, 'B1F', [-16, -108]],
  ],
);
bank(
  'subway-west-lobby-hall',
  nanakumaLobby,
  westLowerHall,
  names('地下鉄 地下4階・地下2階連絡', 'Subway B4F to B2F', '地铁 地下 4 层至地下 2 层'),
  [-8, -114],
  [-8, -109],
  both,
);
bank(
  'subway-west-lobby-landing',
  nanakumaLobby,
  westLanding,
  names('地下鉄 地下4階・地下3階連絡', 'Subway B4F to B3F', '地铁 地下 4 层至地下 3 层'),
  [-8, -92],
  [-8, -96],
  ['escalator'],
);
bank(
  'subway-west-landing-hall',
  westLanding,
  westLowerHall,
  names('地下鉄 地下3階・地下2階連絡', 'Subway B3F to B2F', '地铁 地下 3 层至地下 2 层'),
  [-8, -102],
  [-12, -99],
  ['escalator'],
);
bank(
  'subway-west-hall-a',
  westLowerHall,
  westPassage,
  names(
    '地下鉄 地下2階・地下1階連絡1',
    'Subway B2F to B1F, stairs 1',
    '地铁 地下 2 层至地下 1 层 连接 1',
  ),
  [-12, -106],
  [-19, -100],
  both,
);
bank(
  'subway-west-hall-b',
  westLowerHall,
  westPassage,
  names(
    '地下鉄 地下2階・地下1階連絡2',
    'Subway B2F to B1F, stairs 2',
    '地铁 地下 2 层至地下 1 层 连接 2',
  ),
  [-12, -90],
  [-16.5, -78],
  both,
);
bank(
  'subway-west-hall-kitte',
  westLowerHall,
  kittePassage,
  names(
    '地下鉄 地下2階・KITTE博多方面連絡',
    'Subway B2F to the KITTE Hakata passage',
    '地铁 地下 2 层至KITTE博多方向通道',
  ),
  [-9, -86],
  [-16, -57],
  ['escalator'],
);

/** Chikushi Exit side. 東2 and 東3 come up on the forecourt, the others across the road. */
plazaExit('subway-exit-e2', exitName('東', 2), eastConcourse, [-8, 34], chikushiPlaza, [-6, 50]);
plazaExit('subway-exit-e3', exitName('東', 3), eastConcourse, [26, 20], chikushiPlaza, [28, 47]);
lift(
  'subway-exit-e3-lift',
  exitName('東', 3),
  [
    [eastConcourse, 'B1F', [32, 47]],
    [chikushiPlaza, '1F', [32, 47]],
  ],
  { note: 'In the Deitos Annex building.' },
);
exit('subway-exit-e4', eastConcourse, streets, exitName('東', 4), [32, 63], { at: [32, 33] });
exit('subway-exit-e5', eastConcourse, streets, exitName('東', 5), [-6, 66], { at: [1.5, 58] });
exit('subway-exit-e6', eastConcourse, streets, exitName('東', 6), [24, 72], { at: [10, 62] });
exit(
  'subway-exit-e7',
  eastConcourse,
  streets,
  exitName('東', 7),
  [6, 76],
  { at: [3, 71], flights: both },
  { note: 'In the Miyako Hotel Hakata building.' },
);
