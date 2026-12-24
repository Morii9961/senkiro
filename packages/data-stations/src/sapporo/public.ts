import type { FareZone } from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import { eastConcourse, westConcourse } from './jr-hokkaido.ts';
import { jrMap, jrNarrowing, jrTohoWay, sector } from './sources.ts';

/** Forecourts at street level and the basement under the JR station. */
export const jrPublic = sector([jrMap.id, jrNarrowing.id]);
const { area, bank, entrance, lift, walk } = jrPublic;
const unpaid = 'unpaid' satisfies FareZone;

const southPlaza = area(
  'south-plaza',
  '1F',
  unpaid,
  'passage',
  names('南口 駅前広場', 'South Exit plaza', '南口 站前广场'),
  [-36, 46, 26, 72],
);
const northPlaza = area(
  'north-plaza',
  '1F',
  unpaid,
  'passage',
  names('北口 駅前広場', 'North Exit plaza', '北口 站前广场'),
  [-40, -50, 42, -37],
  { note: 'The middle is a building site; a way round it stays open.' },
);
entrance('jr-south-exit', southPlaza, names('JR 南口', 'JR South Exit', 'JR 南口'), [-5, 58]);
entrance('jr-north-exit', northPlaza, names('JR 北口', 'JR North Exit', 'JR 北口'), [0, -46]);
/** Drawn as one surface; no source says whether it is level. */
for (const [slug, plaza] of [
  ['south', southPlaza],
  ['north', northPlaza],
] as const) {
  walk(`jr-west-concourse-${slug}`, westConcourse, plaza, null);
  walk(`jr-east-concourse-${slug}`, eastConcourse, plaza, null);
}

const basement = (
  slug: string,
  ja: string,
  en: string,
  zh: string,
  bounds: Parameters<typeof area>[5],
  note?: string,
) =>
  area(
    `basement-${slug}`,
    'M1F',
    unpaid,
    'passage',
    names(ja, en, zh),
    bounds,
    note ? { note } : {},
  );

const north = basement(
  'north',
  'JR 地下1階 北側通路',
  'JR basement, north passage',
  'JR 地下 1 层 北侧通道',
  [-40, -47, 42, -38],
);
const west = basement(
  'west',
  'JR 西地下接続通路',
  'JR west basement passage',
  'JR 西地下连接通道',
  [-32, -38, -25, 22],
  'Open but narrowed by the Shinkansen works.',
);
const east = basement(
  'east',
  'JR 東地下接続通路',
  'JR east basement passage',
  'JR 东地下连接通道',
  [27, -38, 34, 22],
  'Open but narrowed by the Shinkansen works; closed at times according to the notice of January 2024.',
);
export const southWest = basement(
  'south-west',
  'アピア 西側通路',
  'Apia, west passage',
  'アピア 西侧通道',
  [-34, 22, -22, 60],
);
const south = basement(
  'south',
  'ステラプレイス 地下1階通路',
  'Stellar Place basement passage',
  'ステラプレイス 地下 1 层通道',
  [-22, 44, 16, 50],
);
export const southEast = basement(
  'south-east',
  'ステラプレイス 地下1階 東側通路',
  'Stellar Place basement, east passage',
  'ステラプレイス 地下 1 层东侧通道',
  [
    [16, 22, 40, 60],
    [31, 60, 37, 67],
  ],
);
walk('basement-north-west', north, west, null);
walk('basement-north-east', north, east, null);
walk('basement-west-south', west, southWest, null);
walk('basement-east-south', east, southEast, null);
walk('basement-south-west-middle', southWest, south, null);
walk('basement-south-middle-east', south, southEast, null);

bank(
  'jr-namboku-west-access',
  southWest,
  westConcourse,
  names('JR 地下鉄南北線方面 西側', 'JR toward the Namboku Line, west', 'JR 往地铁南北线 西侧'),
  [-31.5, 49],
  [-31.5, 43],
  ['stairs', 'escalator'],
);
bank(
  'jr-namboku-east-access',
  southWest,
  westConcourse,
  names('JR 地下鉄南北線方面 東側', 'JR toward the Namboku Line, east', 'JR 往地铁南北线 东侧'),
  [-25, 49],
  [-25, 43],
  ['stairs', 'escalator'],
);
bank(
  'jr-daimaru-access',
  southWest,
  westConcourse,
  names('JR 西コンコース 南側', 'JR West Concourse, south', 'JR 西大厅 南侧'),
  [-32, 27],
  [-32, 21],
  ['escalator'],
);
bank(
  'jr-west-access',
  west,
  westConcourse,
  names('JR 西コンコース 西改札口側', 'JR West Concourse, gate side', 'JR 西大厅 检票口侧'),
  [-30.5, -8],
  [-32, -3],
  [{ kind: 'stairs', note: 'The two escalators beside it are out of use.' }],
);
bank(
  'jr-east-access',
  east,
  eastConcourse,
  names('JR 東コンコース 東改札口側', 'JR East Concourse, gate side', 'JR 东大厅 检票口侧'),
  [30, -14],
  [30, -8],
  [{ kind: 'stairs', note: 'The escalator beside it is out of use.' }],
);
lift('plaza-lift', names('南口 駅前広場', 'South Exit plaza', '南口 站前广场'), [
  [southWest, 'M1F', [-28, 54]],
  [southPlaza, '1F', [-28, 54]],
]);
lift(
  'plaza-east-lift',
  names('南口 駅前広場 東側', 'South Exit plaza, east', '南口 站前广场 东侧'),
  [
    [southEast, 'M1F', [22, 56]],
    [southPlaza, '1F', [22, 56]],
  ],
);
bank(
  'plaza-east-access',
  southEast,
  southPlaza,
  names('南口 駅前広場 東側', 'South Exit plaza, east', '南口 站前广场 东侧'),
  [19, 56],
  [19, 52],
  ['stairs'],
);
for (const [slug, x, ja, en, zh] of [
  ['west', -15, '西側', 'west', '西侧'],
  ['east', 34, '東側', 'east', '东侧'],
] as const) {
  const label = names(`北口 駅前広場 ${ja}`, `North Exit plaza, ${en}`, `北口 站前广场 ${zh}`);
  lift(`north-plaza-${slug}-lift`, label, [
    [north, 'M1F', [x, -43]],
    [northPlaza, '1F', [x, -43]],
  ]);
  bank(
    `north-plaza-${slug}-access`,
    north,
    northPlaza,
    label,
    [x + 3, -41],
    [x + 3, -46],
    ['stairs'],
  );
}

/** The route the operator announced for the Toho Line. */
export const jrToho = sector([jrMap.id, jrTohoWay.id]);
jrToho.bank(
  'jr-toho-access',
  southEast,
  eastConcourse,
  names('JR 地下鉄東豊線方面', 'JR toward the Toho Line', 'JR 往地铁东丰线'),
  [30, 49],
  [30, 43],
  ['stairs', 'escalator'],
);
