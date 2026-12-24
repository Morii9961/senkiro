import { doors, names } from '../hub-kit/hub-model.ts';
import { hankyuEastLobby, hankyuWestLobby, hanshinEastLobby, hanshinWestLobby } from './public.ts';
import {
  accessGuide,
  cityMap,
  hankyuArticle,
  hankyuMap,
  hanshinArticle,
  hanshinMap,
  osm,
  sector,
} from './sources.ts';

export const hankyu = sector([hankyuMap.id, accessGuide.id, hankyuArticle.id, osm.id]);
export const hanshin = sector([hanshinMap.id, cityMap.id, hanshinArticle.id, osm.id]);

const hankyuDoors = (since: string) => doors(since, [hankyuArticle.id]);
const down = {
  railLineId: 'sk:line:kansai:hankyu-kobe-kosoku',
  towards: names(
    '新開地・山陽明石・山陽姫路方面',
    'Toward Shinkaichi, Sanyo Akashi and Sanyo Himeji',
    '往新开地、山阳明石、山阳姬路',
  ),
} as const;
const up = {
  railLineId: 'sk:line:kansai:hankyu-kobe',
  towards: names(
    '西宮北口・大阪梅田方面',
    'Toward Nishinomiya-Kitaguchi and Osaka-Umeda',
    '往西宫北口、大阪梅田',
  ),
} as const;

/** Four platform numbers around three tracks: 2 and 3 are the two faces of the middle track. */
const hankyu34 = hankyu.area(
  'hankyu-platform-3-4',
  '3F',
  'paid:hankyu',
  'platform',
  names('阪急神戸線 3・4番のりば', 'Hankyu Kobe Line Platforms 3·4', '阪急神户线 3·4 号站台'),
  [-66, -10, -20, -6],
  {
    tracks: [
      { number: '4', side: 'z-', services: [up], platformDoors: hankyuDoors('2021-02-20') },
      { number: '3', side: 'z+', services: [up], platformDoors: hankyuDoors('2020-11-07') },
    ],
  },
);
const hankyu12 = hankyu.area(
  'hankyu-platform-1-2',
  '3F',
  'paid:hankyu',
  'platform',
  names(
    '阪急神戸高速線 1・2番のりば',
    'Hankyu Kobe Kosoku Line Platforms 1·2',
    '阪急神户高速线 1·2 号站台',
  ),
  [-66, -4.6, -20, -0.6],
  {
    tracks: [
      { number: '2', side: 'z-', services: [down], platformDoors: hankyuDoors('2020-10-10') },
      { number: '1', side: 'z+', services: [down], platformDoors: hankyuDoors('2020-12-26') },
    ],
  },
);
const hankyuWestHall = hankyu.area(
  'hankyu-west-hall',
  '2F',
  'paid:hankyu',
  'concourse',
  names('阪急 西改札内', 'Hankyu West Gate paid concourse', '阪急 西检票口内'),
  [-60, -11, -44, 0],
);
const hankyuEastHall = hankyu.area(
  'hankyu-east-hall',
  '2F',
  'paid:hankyu',
  'concourse',
  names('阪急 東改札内', 'Hankyu East Gate paid concourse', '阪急 东检票口内'),
  [-38, -11, -22, 0],
);
hankyu.gate(
  'hankyu-west-gate',
  hankyuWestLobby,
  hankyuWestHall,
  names('阪急 西改札口', 'Hankyu West Gate', '阪急 西检票口'),
  { x: -60, z: -5.5 },
  null,
);
hankyu.gate(
  'hankyu-east-gate',
  hankyuEastLobby,
  hankyuEastHall,
  names('阪急 東改札口', 'Hankyu East Gate', '阪急 东检票口'),
  { x: -22, z: -5.5 },
  true,
);
for (const [platform, z, slug, note] of [
  [hankyu34, -8, 'hankyu-3-4', 'The operator marks the escalator up only.'],
  [
    hankyu12,
    -2.6,
    'hankyu-1-2',
    'The operator marks the escalator down only, and up only from 17:00 to the last train.',
  ],
] as const) {
  const label = platform.names;
  const side = (ja: string, en: string, zh: string) =>
    names(`${label.ja} ${ja}`, `${label.en}, ${en}`, `${label.zh} ${zh}`);
  hankyu.bank(
    `${slug}-west`,
    hankyuWestHall,
    platform,
    side('西側', 'west side', '西侧'),
    [-49, z],
    [-54, z],
    ['stairs', { kind: 'escalator', note }],
  );
  hankyu.bank(
    `${slug}-east`,
    hankyuEastHall,
    platform,
    side('東側', 'east side', '东侧'),
    [-31, z],
    [-36, z],
    ['stairs', 'escalator'],
  );
  hankyu.lift(`${slug}-lift`, label, [
    [hankyuEastHall, -25, z],
    [platform, -25, z],
  ]);
}

const main = (ja: string, en: string, zh: string) => ({
  railLineId: 'sk:line:kansai:hanshin-main' as const,
  towards: names(ja, en, zh),
});
const hanshinDoors = (since: string, kind = 'Door positions are schematic.') =>
  doors(since, [hanshinArticle.id], kind);
const rope = 'Rope-type platform fence. Opening positions are schematic.';

/** Track 2 ends between the platforms; tracks 1 and 3 run through on the outer sides. */
const hanshin12 = hanshin.area(
  'hanshin-platform-1-2',
  'B2F',
  'paid:hanshin',
  'platform',
  names('阪神本線 1・2番のりば', 'Hanshin Main Line Platforms 1·2', '阪神本线 1·2 号站台'),
  [12, 32, 56, 36],
  {
    tracks: [
      {
        number: '1',
        side: 'z-',
        services: [
          main(
            '甲子園・尼崎・大阪梅田方面',
            'Toward Koshien, Amagasaki and Osaka-Umeda',
            '往甲子园、尼崎、大阪梅田',
          ),
        ],
        platformDoors: hanshinDoors('2021-02-11'),
      },
      {
        number: '2',
        side: 'z+',
        services: [
          main(
            '甲子園・大阪難波・近鉄奈良方面',
            'Toward Koshien, Osaka-Namba and Kintetsu-Nara',
            '往甲子园、大阪难波、近铁奈良',
          ),
        ],
        platformDoors: hanshinDoors('2022-03-28', rope),
        terminus: {
          end: 'x-',
          sourceIds: [hanshinArticle.id],
          note: 'Bay track. The buffer is schematic.',
        },
      },
    ],
  },
);
const hanshin3 = hanshin.area(
  'hanshin-platform-3',
  'B2F',
  'paid:hanshin',
  'platform',
  names('阪神本線 3番のりば', 'Hanshin Main Line Platform 3', '阪神本线 3 号站台'),
  [12, 37.4, 56, 41.4],
  {
    tracks: [
      {
        number: '3',
        side: 'z+',
        services: [
          main(
            '高速神戸・新開地・山陽姫路方面',
            'Toward Kosoku Kobe, Shinkaichi and Sanyo Himeji',
            '往高速神户、新开地、山阳姬路',
          ),
        ],
        platformDoors: hanshinDoors('2021-02-11'),
      },
    ],
  },
);
const hanshinJoin = hanshin.area(
  'hanshin-platform-west-end',
  'B2F',
  'paid:hanshin',
  'concourse',
  names('阪神 ホーム西端', 'Hanshin platform west end', '阪神 站台西端'),
  [2, 32, 12, 41.4],
);
const hanshinWestHall = hanshin.area(
  'hanshin-west-hall',
  'B1F',
  'paid:hanshin',
  'concourse',
  names('阪神 西改札内', 'Hanshin West Gate paid concourse', '阪神 西检票口内'),
  [4, 30, 20, 43],
);
const hanshinEastHall = hanshin.area(
  'hanshin-east-hall',
  'B1F',
  'paid:hanshin',
  'concourse',
  names('阪神 東改札内', 'Hanshin East Gate paid concourse', '阪神 东检票口内'),
  [38, 30, 56, 43],
);
hanshin.walk('hanshin-west-end-1-2', hanshinJoin, hanshin12);
hanshin.walk('hanshin-west-end-3', hanshinJoin, hanshin3);
hanshin.gate(
  'hanshin-west-gate',
  hanshinWestLobby,
  hanshinWestHall,
  names('阪神 西改札口', 'Hanshin West Gate', '阪神 西检票口'),
  { x: 4, z: 36.5 },
  true,
);
hanshin.gate(
  'hanshin-east-gate',
  hanshinEastLobby,
  hanshinEastHall,
  names('阪神 東改札口', 'Hanshin East Gate', '阪神 东检票口'),
  { x: 38, z: 36.5 },
  true,
);
const westEnd = names('阪神 西口', 'Hanshin west side', '阪神 西口');
hanshin.lift('hanshin-west-lift', westEnd, [
  [hanshinJoin, 6, 33.5],
  [hanshinWestHall, 6, 33.5],
]);
hanshin.bank(
  'hanshin-west',
  hanshinJoin,
  hanshinWestHall,
  westEnd,
  [10, 39],
  [15, 39],
  ['stairs', 'escalator'],
);
for (const [platform, z, slug] of [
  [hanshin12, 34, 'hanshin-1-2'],
  [hanshin3, 39.4, 'hanshin-3'],
] as const) {
  hanshin.bank(
    `${slug}-east`,
    platform,
    hanshinEastHall,
    names(
      `${platform.names.ja} 東口側`,
      `${platform.names.en}, East Gate side`,
      `${platform.names.zh} 东口侧`,
    ),
    [42, z],
    [47, z],
    ['stairs', 'escalator'],
  );
  hanshin.lift(`${slug}-lift`, platform.names, [
    [platform, 53, z],
    [hanshinEastHall, 53, z],
  ]);
}
