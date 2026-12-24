import type { FareZone } from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import {
  jrMap,
  jrNotice,
  keioMap,
  liftGuide,
  matcha,
  metroMap,
  sector,
  tokyuMap,
  walkingGuide,
  wheelchairGuide,
} from './sources.ts';

/**
 * Street level. Only streets that a source joins are joined, and no source says that any of these ways
 * is level, so each walk along the street has an unknown step-free state.
 */
export const streets = sector([
  jrMap.id,
  jrNotice.id,
  matcha.id,
  walkingGuide.id,
  wheelchairGuide.id,
]);
const { area, entrance, walk } = streets;
const unpaid = 'unpaid' satisfies FareZone;

/** The two public ways under the JR tracks. Closed works lie between them. */
export const hachikoPassage = area(
  'jr-hachiko-passage',
  '1F',
  unpaid,
  'passage',
  names(
    'JR ハチ公口・宮益坂口 自由通路',
    'JR passage between the Hachiko and Miyamasuzaka Exits',
    'JR 八公口·宫益坂口自由通道',
  ),
  [
    [-28, -4, -2, 8],
    [-16, 8, -2, 12],
  ],
  {
    note: 'Fences split the passage into one-way lanes: the plan sends passengers in from the Miyamasuzaka side and out through the exit-only gate toward Hachiko Square.',
  },
);
export const southPassage = area(
  'jr-south-passage',
  '1F',
  unpaid,
  'passage',
  names(
    'JR 西口・東口 自由通路',
    'JR passage between the West and East Exits',
    'JR 西口·东口自由通道',
  ),
  [-42, 44, -2, 52],
);

export const hachikoSquare = area(
  'hachiko-square',
  '1F',
  unpaid,
  'passage',
  names('ハチ公前広場', 'Hachiko Square', '八公前广场'),
  [-52, -6, -28, 32],
);
export const miyamasuzakaPlaza = area(
  'miyamasuzaka-plaza',
  '1F',
  unpaid,
  'passage',
  names('宮益坂口 駅前', 'Street at the Miyamasuzaka Exit', '宫益坂口 站前'),
  [-2, -8, 22, 12],
);
export const eastPlaza = area(
  'east-plaza',
  '1F',
  unpaid,
  'passage',
  names('東口 駅前', 'Street at the East Exit', '东口 站前'),
  [-2, 12, 22, 60],
  { note: 'Includes the ground floor way through Shibuya Scramble Square at lift 23.' },
);
export const westPlaza = area(
  'west-plaza',
  '1F',
  unpaid,
  'passage',
  names(
    '西口 駅前（モヤイ像側）',
    'Street at the West Exit (Moyai side)',
    '西口 站前（Moyai 像侧）',
  ),
  [-52, 32, -42, 66],
);

entrance('jr-hachiko-exit', hachikoSquare, names('ハチ公口', 'Hachiko Exit', '八公口'), [-30, 2]);
entrance(
  'jr-miyamasuzaka-exit',
  miyamasuzakaPlaza,
  names('宮益坂口', 'Miyamasuzaka Exit', '宫益坂口'),
  [0, -4],
);
entrance('jr-west-exit', westPlaza, names('西口', 'West Exit', '西口'), [-44, 48]);
entrance('jr-east-exit', eastPlaza, names('東口', 'East Exit', '东口'), [0, 50]);

walk('jr-hachiko-passage-square', hachikoPassage, hachikoSquare);
walk('jr-hachiko-passage-miyamasuzaka', hachikoPassage, miyamasuzakaPlaza);
walk('jr-south-passage-west', southPassage, westPlaza);
walk('jr-south-passage-east', southPassage, eastPlaza);
walk(
  'street-hachiko-west',
  hachikoSquare,
  westPlaza,
  null,
  'JR gives this street way round the works, about 250 m from the South Gate, without saying whether it is level.',
);
walk(
  'street-miyamasuzaka-east',
  miyamasuzakaPlaza,
  eastPlaza,
  null,
  'Under the Ginza Line viaduct. A wheelchair user’s guide of November 2025 goes this way; no operator confirms that it is level.',
);

/** Shibuya Mark City and the Keio gates, west of the JR line. */
export const markCityStreets = sector([
  metroMap.id,
  keioMap.id,
  tokyuMap.id,
  walkingGuide.id,
  liftGuide.id,
  wheelchairGuide.id,
]);
export const markCityStreet = markCityStreets.area(
  'mark-city-street',
  '1F',
  unpaid,
  'passage',
  names('渋谷マークシティ下', 'Street below Shibuya Mark City', '涩谷 Mark City 下方'),
  [-76, 16, -52, 54],
  {
    note: 'Tokyo Metro’s view puts exit A5 and the foot of the Mark City lift and escalators on one stretch of street.',
  },
);
export const keioWestStreet = markCityStreets.area(
  'keio-west-street',
  '1F',
  unpaid,
  'passage',
  names('京王 西口前の道', 'Street at the Keio West Gate', '京王 西口前道路'),
  [-92, 44, -76, 54],
);
markCityStreets.walk(
  'street-mark-city-hachiko',
  markCityStreet,
  hachikoSquare,
  null,
  'Across the road at the pedestrian crossing. Two unofficial guides give it as the lift route between the Inokashira Line and JR; no operator confirms that it is level.',
);
markCityStreets.walk(
  'street-mark-city-west',
  markCityStreet,
  westPlaza,
  null,
  'Across the road at the lights under the viaduct. A wheelchair user’s guide of November 2025 goes this way; no operator confirms that it is level.',
);
markCityStreets.walk(
  'street-keio-west-mark-city',
  keioWestStreet,
  markCityStreet,
  null,
  'Along the pillars under the viaduct and downhill, from an unofficial walking guide.',
);

/** Across Meiji-dori: the Ginza Line’s street gate, exit B5 and lift 22 face one stretch of street. */
export const hikarieStreets = sector([metroMap.id, tokyuMap.id, walkingGuide.id]);
export const hikarieStreet = hikarieStreets.area(
  'hikarie-street',
  '1F',
  unpaid,
  'passage',
  names('渋谷ヒカリエ 明治通り側', 'Meiji-dori side of Shibuya Hikarie', '涩谷 Hikarie 明治通侧'),
  [44, 30, 72, 62],
  {
    note: 'The crossing over Meiji-dori to the East Exit is not on any plan; the model joins the two sides below ground.',
  },
);
