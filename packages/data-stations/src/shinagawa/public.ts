import { names } from '../hub-kit/hub-builder.ts';
import { jrCentralMap, jrMap, jrMapEn, sector } from './sources.ts';

/**
 * Plan axes: x+ is north (Tokyo side), z+ is east (Konan side). The tracks bend and the Shinkansen lies
 * at an angle in reality; every platform is drawn straight and parallel.
 */
export const publicWays = sector([jrMap.id, jrMapEn.id, jrCentralMap.id]);
const { area, bank, entrance, lift, walk } = publicWays;

/** The free passage divides the paid concourse into a south and a north half. */
export const freePassage = area(
  'free-passage',
  '2F',
  'unpaid',
  'passage',
  names('自由通路', 'Free Passage', '自由通道'),
  [
    [4, -8, 13, 92],
    [13, 72, 16, 78],
  ],
);

export const takanawaHall = area(
  'takanawa-hall',
  '1F',
  'unpaid',
  'concourse',
  names('高輪口 1階', 'Takanawa Exit, 1F', '高轮口 1 层'),
  [2, -30, 9, -5.5],
  { note: 'The area north of it is marked as under construction on the plan of November 2026.' },
);
entrance(
  'takanawa-exit',
  takanawaHall,
  names('高輪口（西口）', 'Takanawa Exit (West Exit)', '高轮口（西口）'),
  [5.5, -27.5],
);
const takanawa = names(
  '高輪口・自由通路間',
  'Takanawa Exit to Free Passage',
  '高轮口与自由通道之间',
);
bank('takanawa-stairs', takanawaHall, freePassage, takanawa, [7.8, -13], [7.8, -5], ['stairs']);
lift(
  'takanawa-lift-k',
  names('エレベーターK（高輪口）', 'Lift K (Takanawa Exit)', '电梯 K（高轮口）'),
  [
    [takanawaHall, '1F', [5, -7]],
    [freePassage, '2F', [5, -7]],
  ],
);

const konanDeck = area(
  'konan-deck',
  '2F',
  'unpaid',
  'concourse',
  names('港南口 2階デッキ', 'Konan Exit deck, 2F', '港南口 2 层平台'),
  [-10, 92, 28, 101],
);
const konanPlaza = area(
  'konan-plaza',
  '1F',
  'unpaid',
  'concourse',
  names('港南口 1階（港南ふれあい広場）', 'Konan Exit, 1F plaza', '港南口 1 层广场'),
  [-14, 82, 32, 110],
  { note: 'The plans draw stair feet and buildings here, not the edge of the plaza.' },
);
walk('free-passage-konan-deck', freePassage, konanDeck);

entrance(
  'konan-exit',
  konanPlaza,
  names('港南口（東口）', 'Konan Exit (East Exit)', '港南口（东口）'),
  [2, 107.5],
);
entrance(
  'konan-deck-south-exit',
  konanDeck,
  names(
    '港南口 2階 インターシティ・グランドコモンズ方面',
    'Konan Exit 2F, toward Inter City and Grand Commons',
    '港南口 2 层 インターシティ・グランドコモンズ方向',
  ),
  [-8.5, 96.5],
);
entrance(
  'konan-deck-north-exit',
  konanDeck,
  names('港南口 2階 NTT方面', 'Konan Exit 2F, toward NTT', '港南口 2 层 NTT 方向'),
  [26.5, 96.5],
);

bank(
  'konan-atre-escalators',
  konanPlaza,
  freePassage,
  names('港南口 アトレ横', 'Konan Exit, beside atre', '港南口 atre 旁'),
  [11.8, 90],
  [11.8, 84],
  ['escalator'],
);
bank(
  'konan-central-stairs',
  konanPlaza,
  konanDeck,
  names('港南口 中央', 'Konan Exit, centre', '港南口 中央'),
  [9, 104],
  [9, 98.5],
  ['stairs', 'escalator'],
);
bank(
  'konan-south-stairs',
  konanPlaza,
  konanDeck,
  names('港南口 南側', 'Konan Exit, south side', '港南口 南侧'),
  [-11.5, 93.5],
  [-5.5, 93.5],
  ['stairs'],
);
bank(
  'konan-north-stairs',
  konanPlaza,
  konanDeck,
  names('港南口 北側', 'Konan Exit, north side', '港南口 北侧'),
  [29.5, 93.5],
  [23.5, 93.5],
  ['stairs'],
);
for (const [slug, x, label] of [
  ['south', -1.5, names('港南口 南側', 'Konan Exit, south', '港南口 南侧')],
  ['north', 19.5, names('港南口 北側', 'Konan Exit, north', '港南口 北侧')],
] as const) {
  lift(`konan-${slug}-lift`, label, [
    [konanPlaza, '1F', [x, 98]],
    [konanDeck, '2F', [x, 98]],
  ]);
}
