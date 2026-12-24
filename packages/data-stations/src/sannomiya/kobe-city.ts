import { buffer, doors, names } from '../hub-kit/hub-model.ts';
import { kaiganLobby, portLinerLobby, seishinEastLobby, seishinWestLobby } from './public.ts';
import {
  accessGuide,
  kaiganMap,
  kaiganStation,
  osm,
  portLinerArticle,
  portLinerStation,
  sector,
  seishinAccess,
  seishinArticle,
  seishinMap,
  seishinStation,
} from './sources.ts';

/** Seishin-Yamate Line: one platform above the other under a narrow street. */
export const seishin = sector([seishinMap.id, seishinAccess.id, seishinStation.id]);
const subwayDoors = doors('2018-03-03', [seishinArticle.id]);
const [seishin1, seishin2] = (
  [
    ['1', 'B2F', names('新神戸・谷上方面', 'Toward Shin-Kobe and Tanigami', '往新神户、谷上')],
    [
      '2',
      'B3F',
      names(
        '名谷・学園都市・西神中央方面',
        'Toward Myodani, Gakuen-toshi and Seishin-chuo',
        '往名谷、学园都市、西神中央',
      ),
    ],
  ] as const
).map(([number, floor, towards]) =>
  seishin.area(
    `seishin-platform-${number}`,
    floor,
    'paid:kobe-subway',
    'platform',
    names(
      `西神・山手線 ${number}番のりば`,
      `Seishin-Yamate Line Platform ${number}`,
      `西神・山手线 ${number} 号站台`,
    ),
    [-66, -41, -20, -37],
    {
      tracks: [
        {
          number,
          side: 'z+',
          services: [{ railLineId: 'sk:line:jp:ksj-9b7979b8db', towards }],
          platformDoors: subwayDoors,
        },
      ],
    },
  ),
) as [ReturnType<typeof seishin.area>, ReturnType<typeof seishin.area>];
const seishinWestHall = seishin.area(
  'seishin-west-hall',
  'B1F',
  'paid:kobe-subway',
  'concourse',
  names(
    '西神・山手線 西改札内',
    'Seishin-Yamate Line West Gate paid concourse',
    '西神・山手线 西检票口内',
  ),
  [-66, -42, -50, -32],
);
const seishinEastHall = seishin.area(
  'seishin-east-hall',
  'B1F',
  'paid:kobe-subway',
  'concourse',
  names(
    '西神・山手線 東改札内',
    'Seishin-Yamate Line East Gate paid concourse',
    '西神・山手线 东检票口内',
  ),
  [-38, -42, -19, -32],
);
const side = {
  west: names(
    '西神・山手線 西改札側',
    'Seishin-Yamate Line West Gate side',
    '西神・山手线 西检票口侧',
  ),
  east: names(
    '西神・山手線 東改札側',
    'Seishin-Yamate Line East Gate side',
    '西神・山手线 东检票口侧',
  ),
};
for (const [slug, lobby, hall, x, liftX, label, gateLabel] of [
  [
    'west',
    seishinWestLobby,
    seishinWestHall,
    -58,
    -63,
    side.west,
    names('西神・山手線 西改札口', 'Seishin-Yamate Line West Gate', '西神・山手线 西检票口'),
  ],
  [
    'east',
    seishinEastLobby,
    seishinEastHall,
    -25,
    -21.5,
    side.east,
    names('西神・山手線 東改札口', 'Seishin-Yamate Line East Gate', '西神・山手线 东检票口'),
  ],
] as const) {
  seishin.gate(`seishin-${slug}-gate`, lobby, hall, gateLabel, { x, z: -32 }, true);
  seishin.lift(`seishin-${slug}-lift`, label, [
    [seishin2, liftX, -39],
    [seishin1, liftX, -39],
    [hall, liftX, -39],
  ]);
}
const pair = ['stairs', 'escalator'] as const;
seishin.bank('seishin-west', seishin1, seishinWestHall, side.west, [-48.5, -39], [-54, -39], pair);
seishin.bank('seishin-east', seishin1, seishinEastHall, side.east, [-34, -39], [-30, -39], pair);
seishin.bank(
  'seishin-2-east',
  seishin2,
  seishinEastHall,
  names(
    '西神・山手線 2番のりば直通',
    'Seishin-Yamate Line Platform 2 direct',
    '西神・山手线 2 号站台直达',
  ),
  [-30, -39],
  [-26, -39],
  ['escalator'],
);
seishin.bank(
  'seishin-between',
  seishin2,
  seishin1,
  names('西神・山手線 ホーム間', 'Seishin-Yamate Line between platforms', '西神・山手线 站台之间'),
  [-45, -39],
  [-41, -39],
  pair,
);

/** Kaigan Line: a terminal with its own gate, reached from the others through Santica. */
export const kaigan = sector([kaiganMap.id, kaiganStation.id, osm.id]);
const kaiganService = {
  railLineId: 'sk:line:jp:ksj-6a3e0a4224',
  towards: names('新長田方面', 'Toward Shin-Nagata', '往新长田'),
} as const;
const kaiganPlatform = kaigan.area(
  'kaigan-platform-1-2',
  'B2F',
  'paid:kobe-subway-kaigan',
  'platform',
  names('海岸線 1・2番のりば', 'Kaigan Line Platforms 1·2', '海岸线 1·2 号站台'),
  [-44, 73.5, 4, 77.5],
  {
    tracks: [
      { number: '1', side: 'z-', services: [kaiganService] },
      { number: '2', side: 'z+', services: [kaiganService] },
    ],
    terminus: buffer('x+', kaiganStation.id),
  },
);
const kaiganHall = kaigan.area(
  'kaigan-hall',
  'B1F',
  'paid:kobe-subway-kaigan',
  'concourse',
  names('海岸線 改札内', 'Kaigan Line paid concourse', '海岸线 检票口内'),
  [-32, 71, 0, 80],
);
kaigan.gate(
  'kaigan-gate',
  kaiganLobby,
  kaiganHall,
  names('海岸線 改札口', 'Kaigan Line gate', '海岸线 检票口'),
  { x: -16, z: 71 },
  true,
);
kaigan.lift('kaigan-lift', kaiganPlatform.names, [
  [kaiganPlatform, -9, 75.5],
  [kaiganHall, -9, 75.5],
]);
kaigan.bank(
  'kaigan-west',
  kaiganPlatform,
  kaiganHall,
  names('海岸線 ホーム西側', 'Kaigan Line platform, west side', '海岸线 站台西侧'),
  [-30, 75.5],
  [-25, 75.5],
  pair,
);
kaigan.bank(
  'kaigan-east',
  kaiganPlatform,
  kaiganHall,
  names('海岸線 ホーム東側', 'Kaigan Line platform, east side', '海岸线 站台东侧'),
  [2, 75.5],
  [-3, 75.5],
  pair,
);

/** Port Liner: automated, with full-height doors since it opened. */
export const portLiner = sector([portLinerStation.id, accessGuide.id, portLinerArticle.id, osm.id]);
const portLinerService = {
  railLineId: 'sk:line:jp:ksj-382a76fa53',
  towards: names('北埠頭・神戸空港方面', 'Toward Kita Futo and Kobe Airport', '往北埠头、神户机场'),
} as const;
const portLinerDoors = doors(
  '1981-02-05',
  [portLinerArticle.id],
  'Full-height doors. Door positions are schematic.',
);
const portLinerPlatform = portLiner.area(
  'port-liner-platform-1-2',
  '3F',
  'paid:port-liner',
  'platform',
  names('ポートライナー 1・2番のりば', 'Port Liner Platforms 1·2', '港湾人工岛线 1·2 号站台'),
  [18, 13, 38, 17],
  {
    tracks: [
      { number: '1', side: 'z-', services: [portLinerService], platformDoors: portLinerDoors },
      { number: '2', side: 'z+', services: [portLinerService], platformDoors: portLinerDoors },
    ],
    terminus: buffer('x-', portLinerArticle.id),
  },
);
const portLinerHall = portLiner.area(
  'port-liner-hall',
  '2F',
  'paid:port-liner',
  'concourse',
  names('ポートライナー 改札内', 'Port Liner paid concourse', '港湾人工岛线 检票口内'),
  [18, 9, 36, 22],
);
portLiner.gate(
  'port-liner-gate',
  portLinerLobby,
  portLinerHall,
  names('ポートライナー 改札口', 'Port Liner gate', '港湾人工岛线 检票口'),
  { x: 36, z: 15 },
  true,
);
portLiner.lift('port-liner-platform-lift', portLinerPlatform.names, [
  [portLinerHall, 32, 15],
  [portLinerPlatform, 32, 15],
]);
portLiner.bank(
  'port-liner-stairs',
  portLinerHall,
  portLinerPlatform,
  portLinerPlatform.names,
  [27, 15],
  [22, 15],
  pair,
);
