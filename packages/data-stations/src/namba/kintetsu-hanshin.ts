import { names } from '../hub-kit/hub-model.ts';
import { eastLobby, westLobby } from './public.ts';
import { cityMap, hanshinMap, kintetsuAccess, kintetsuMap, sector } from './sources.ts';

/**
 * Kintetsu and Hanshin trains run through one station with one set of gates. Kintetsu manages it,
 * so the Hanshin station holds no place of its own; its line stops at platform 3.
 */
export const kintetsuHanshin = sector([
  kintetsuMap.id,
  hanshinMap.id,
  kintetsuAccess.id,
  cityMap.id,
]);
const { area, bank, gate, lift } = kintetsuHanshin;
const paid = 'paid:kintetsu';

const eastbound = {
  railLineId: 'sk:line:kansai:kintetsu-namba',
  towards: names(
    '近鉄奈良・近鉄名古屋・賢島方面',
    'Toward Kintetsu-Nara, Kintetsu-Nagoya and Kashikojima',
    '往近铁奈良、近铁名古屋、贤岛',
  ),
} as const;

const platform12 = area(
  'kintetsu-platform-1-2',
  'B3F',
  paid,
  'platform',
  names('近鉄難波線 1・2番のりば', 'Kintetsu Namba Line Platforms 1·2', '近铁难波线 1·2 号站台'),
  [-52, 3, -10, 7],
  {
    tracks: [
      { number: '1', side: 'z-', services: [eastbound] },
      { number: '2', side: 'z+', services: [eastbound] },
    ],
  },
);
const platform3 = area(
  'hanshin-platform-3',
  'B3F',
  paid,
  'platform',
  names('阪神なんば線 3番のりば', 'Hanshin Namba Line Platform 3', '阪神难波线 3 号站台'),
  [-52, 10.2, -10, 14],
  {
    tracks: [
      {
        number: '3',
        side: 'z-',
        services: [
          {
            railLineId: 'sk:line:kansai:hanshin-namba',
            towards: names(
              '尼崎・甲子園・神戸三宮方面',
              'Toward Amagasaki, Koshien and Kobe-Sannomiya',
              '往尼崎、甲子园、神户三宫',
            ),
          },
        ],
      },
    ],
  },
);
const hall = area(
  'kintetsu-hall',
  'B2F',
  paid,
  'concourse',
  names('近鉄・阪神 改札内', 'Kintetsu / Hanshin paid concourse', '近铁・阪神 检票口内'),
  [-54, 3, -8, 14],
);

gate(
  'kintetsu-east-gate',
  eastLobby,
  hall,
  names('近鉄・阪神 東改札口', 'Kintetsu / Hanshin East Gate', '近铁・阪神 东检票口'),
  { x: -17, z: 3 },
  null,
);
gate(
  'kintetsu-west-gate',
  westLobby,
  hall,
  names('近鉄・阪神 西改札口', 'Kintetsu / Hanshin West Gate', '近铁・阪神 西检票口'),
  { x: -45, z: 3 },
  true,
);

for (const [slug, platform, z, number, short] of [
  [
    'kintetsu-1-2',
    platform12,
    5,
    26,
    names('近鉄・阪神駅 1・2番のりば', 'Osaka-Namba Platforms 1·2', '大阪难波站 1·2 号站台'),
  ],
  [
    'hanshin-3',
    platform3,
    12.1,
    27,
    names('近鉄・阪神駅 3番のりば', 'Osaka-Namba Platform 3', '大阪难波站 3 号站台'),
  ],
] as const) {
  const side = (ja: string, en: string, zh: string) =>
    names(`${short.ja} ${ja}`, `${short.en}, ${en}`, `${short.zh} ${zh}`);
  const west = side('西側', 'west side', '西侧');
  lift(
    `${slug}-lift`,
    west,
    [
      [platform, -47, z],
      [hall, -47, z],
    ],
    { note: `City lift ${number}.` },
  );
  bank(`${slug}-west`, platform, hall, west, [-37, z], [-42, z], ['stairs', 'escalator']);
  bank(
    `${slug}-east`,
    platform,
    hall,
    side('東側', 'east side', '东侧'),
    [-26, z],
    [-21, z],
    ['stairs', 'escalator'],
  );
}
