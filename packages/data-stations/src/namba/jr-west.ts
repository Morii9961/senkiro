import { names } from '../hub-kit/hub-model.ts';
import { ocatPassage } from './public.ts';
import { cityMap, cityText, jrArticle, osm, sector } from './sources.ts';

/** JR West refuses scripted requests, so everything here comes from the city and open sources. */
export const jrWest = sector([cityMap.id, cityText.id, jrArticle.id, osm.id]);
const { area, bank, entrance, gate, lift } = jrWest;
const paid = 'paid:jr-west';

const yamatoji = {
  railLineId: 'sk:line:kansai:jr-west-yamatoji',
  towards: names('天王寺・奈良方面', 'Toward Tennoji and Nara', '往天王寺、奈良'),
} as const;

/** A dead end today, built as a through station: tracks run on past the north end. */
const platform12 = area(
  'jr-platform-1-2',
  'B2F',
  paid,
  'platform',
  names('大和路線 1・2番のりば', 'Yamatoji Line Platforms 1·2', '大和路线 1·2 号站台'),
  [-90, 12, -86, 48],
  {
    tracks: [
      { number: '1', side: 'x+', services: [yamatoji] },
      { number: '2', side: 'x-', services: [yamatoji] },
    ],
  },
);
const platform34 = area(
  'jr-platform-3-4',
  'B2F',
  paid,
  'platform',
  names('大和路線 3・4番のりば', 'Yamatoji Line Platforms 3·4', '大和路线 3·4 号站台'),
  [-97.2, 12, -93.2, 48],
  {
    tracks: [
      { number: '3', side: 'x+', services: [yamatoji] },
      { number: '4', side: 'x-', services: [yamatoji] },
    ],
  },
);
const hall = area(
  'jr-hall',
  'OCAT B1F',
  paid,
  'concourse',
  names('JR難波駅 改札内', 'JR Namba paid concourse', 'JR难波站 检票口内'),
  [-99, 10, -84, 28],
);
const square = area(
  'ocat-square',
  'OCAT B1F',
  'unpaid',
  'concourse',
  names(
    'JR難波駅 改札前・ポンテ広場',
    'JR Namba gate / Ponte Square',
    'JR难波站 检票口外・ポンテ広場',
  ),
  [-99, -12, -84, 10],
);
const street = area(
  'ocat-street',
  '1F',
  'unpaid',
  'concourse',
  names('OCAT 1階', 'OCAT 1F', 'OCAT 1F'),
  [-99, -13, -83, -3],
);
entrance(
  'ocat-entrance',
  street,
  names('JR難波駅・OCAT（地上）', 'JR Namba / OCAT (street)', 'JR难波站・OCAT（地面）'),
  -97.5,
  -4.5,
);

gate(
  'jr-gate',
  square,
  hall,
  names('JR難波駅 改札口', 'JR Namba gate', 'JR难波站 检票口'),
  { x: -91.5, z: 10 },
  true,
);

const passageSide = names('OCAT連絡通路側', 'OCAT passage side', 'OCAT 连接通道侧');
lift(
  'ocat-lift',
  passageSide,
  [
    [ocatPassage, -87, -10.5],
    [square, -87, -10.5],
    [street, -87, -10.5],
  ],
  { note: 'City lift 28. The city prints B2F for its lowest stop, drawn here on B1F.' },
);
bank(
  'ocat-passage',
  ocatPassage,
  square,
  passageSide,
  [-81, -8],
  [-86, -8],
  ['stairs', 'escalator'],
);
bank(
  'ocat-street',
  square,
  street,
  names('OCAT 地上側', 'OCAT street side', 'OCAT 地面侧'),
  [-93, -2],
  [-93, -7],
  ['stairs'],
);
for (const [platform, x, number] of [
  [platform12, -88, 33],
  [platform34, -95.2, 32],
] as const) {
  lift(
    `jr-lift-${number}`,
    platform.names,
    [
      [platform, x, 20],
      [hall, x, 20],
    ],
    { note: `City lift ${number}.` },
  );
}
