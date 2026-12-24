import type { PlatformTrack } from '@senkiro/contracts';
import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { centralConcourse, exit11Passage, fashionOne, gateWalk, meichika } from './public.ts';
import { accessGuide, lines, sector, subwayMap, wikipedia, paid as zoneOf } from './sources.ts';

export const subway = sector([subwayMap.id]);
const { area, bank, gate, lift, walk } = subway;
const paid = zoneOf('subway');
const prefix = names('地下鉄', 'Subway', '地铁');

const doors = (since: string): NonNullable<PlatformTrack['platformDoors']> => ({
  status: 'installed',
  since,
  sourceIds: [accessGuide.id, wikipedia.id],
  note: 'Door positions are schematic.',
});
const service = (
  railLineId: (typeof lines)[keyof typeof lines],
  ja: string,
  en: string,
  zh: string,
) => [{ railLineId, towards: names(ja, en, zh) }];

/** Higashiyama Line, running north–south under the street. Trains stop at opposite halves of the island. */
const higashiyama = area(
  'subway-higashiyama-platform-1-2',
  'B2F',
  paid,
  'platform',
  platformNames(prefix, ['1', '2']),
  [-40, -62, 40, -58],
  {
    tracks: [
      track(
        '1',
        'z-',
        service(lines.higashiyama, '藤が丘方面', 'Toward Fujigaoka', '往藤之丘'),
        doors('2015-10-25'),
      ),
      track(
        '2',
        'z+',
        service(lines.higashiyama, '高畑方面', 'Toward Takabata', '往高畑'),
        doors('2015-10-25'),
      ),
    ],
    note: 'Fujigaoka trains use the south half of the island and Takabata trains the north half.',
  },
);
const higashiyamaHall = (
  slug: string,
  ja: string,
  en: string,
  zh: string,
  x0: number,
  x1: number,
) =>
  area(
    `subway-${slug}-hall`,
    'B1F',
    paid,
    'concourse',
    names(`東山線 ${ja}内`, `Higashiyama Line ${en} hall`, `东山线 ${zh}内`),
    [x0, -63, x1, -57],
  );
const northHall = higashiyamaHall('north', '北改札口', 'North Gate', '北检票口', -26, -10);
const centralHall = higashiyamaHall('central', '中改札口', 'Central Gate', '中检票口', -2, 10);
const southHall = higashiyamaHall('south', '南改札口', 'South Gate', '南检票口', 30, 38);

gate(
  'subway-north-gate',
  northHall,
  gateWalk,
  names('東山線 北改札口', 'Higashiyama Line North Gate', '东山线 北检票口'),
  [-16, -57],
  true,
);
gate(
  'subway-central-gate',
  centralHall,
  gateWalk,
  names('東山線 中改札口', 'Higashiyama Line Central Gate', '东山线 中检票口'),
  [8, -57],
  true,
);
gate(
  'subway-south-gate',
  southHall,
  meichika,
  names('東山線 南改札口', 'Higashiyama Line South Gate', '东山线 南检票口'),
  [34, -63],
  null,
);

const onHigashiyama = (ja: string, en: string, zh: string) =>
  names(`東山線ホーム ${ja}`, `Higashiyama Line platform, ${en}`, `东山线站台 ${zh}`);
lift('subway-ev3', onHigashiyama('北改札口（EV.3）', 'North Gate (EV3)', '北检票口（EV3）'), [
  [higashiyama, 'B2F', [-24.5, -60]],
  [northHall, 'B1F', [-24.5, -60]],
]);
bank(
  'subway-north-a',
  higashiyama,
  northHall,
  onHigashiyama('北改札口 1', 'North Gate 1', '北检票口 1'),
  [-18, -60],
  [-22, -60],
  ['stairs', 'escalator'],
);
bank(
  'subway-north-b',
  higashiyama,
  northHall,
  onHigashiyama('北改札口 2', 'North Gate 2', '北检票口 2'),
  [-15.5, -60],
  [-11.5, -60],
  ['stairs'],
);
lift('subway-ev6', onHigashiyama('中改札口（EV.6）', 'Central Gate (EV6)', '中检票口（EV6）'), [
  [higashiyama, 'B2F', [3, -61]],
  [centralHall, 'B1F', [3, -61]],
]);
bank(
  'subway-central-a',
  higashiyama,
  centralHall,
  onHigashiyama('中改札口 1', 'Central Gate 1', '中检票口 1'),
  [-5, -61],
  [-1, -61],
  ['stairs'],
);
bank(
  'subway-central-b',
  higashiyama,
  centralHall,
  onHigashiyama('中改札口 2', 'Central Gate 2', '中检票口 2'),
  [12.5, -61],
  [8.5, -61],
  ['stairs'],
);
bank(
  'subway-south-a',
  higashiyama,
  southHall,
  onHigashiyama('南改札口', 'South Gate', '南检票口'),
  [28, -60],
  [32, -60],
  ['stairs'],
);

/** Sakuradori Line, running east–west under the Central Concourse. */
const sakuradori = area(
  'subway-sakuradori-platform-3-4',
  'B4F',
  paid,
  'platform',
  platformNames(prefix, ['3', '4']),
  [-6, -24, -1, 36],
  {
    tracks: [
      track(
        '3',
        'x-',
        service(lines.sakuradori, '徳重方面', 'Toward Tokushige', '往德重'),
        doors('2011-02-05'),
      ),
      track(
        '4',
        'x+',
        service(lines.sakuradori, '太閤通方面', 'Toward Taiko-dori', '往太阁通'),
        doors('2011-02-05'),
      ),
    ],
  },
);
const westHall = area(
  'subway-west-hall',
  'B3F',
  paid,
  'concourse',
  names('桜通線 西・西中改札口内', 'Sakuradori Line west concourse', '樱通线 西、西中检票口内'),
  [-7, 8, 0, 30],
);
const eastHall = area(
  'subway-east-hall',
  'B3F',
  paid,
  'concourse',
  names('桜通線 東改札口内', 'Sakuradori Line East Gate concourse', '樱通线 东检票口内'),
  [
    [-7, -24, 0, -8],
    [-11, -61, -7, -16],
    [-7, -61, 7, -57],
  ],
  { note: 'Reaches the Higashiyama Line inside the gates.' },
);
const corridor = area(
  'subway-sakuradori-corridor',
  'B3F',
  'unpaid',
  'passage',
  names('桜通線 改札外通路', 'Sakuradori Line public corridor', '樱通线 检票口外通道'),
  [0, -56, 7, 44],
);
const lobby = (slug: string, ja: string, en: string, zh: string, z0: number, z1: number) => {
  const place = area(
    `subway-${slug}-lobby`,
    'B3F',
    'unpaid',
    'concourse',
    names(`桜通線 ${ja}外`, `Sakuradori Line ${en} lobby`, `樱通线 ${zh}外`),
    [-7, z0, 0, z1],
  );
  walk(`subway-${slug}-lobby-corridor`, place, corridor);
  return place;
};
gate(
  'subway-west-gate',
  westHall,
  lobby('west', '西改札口', 'West Gate', '西检票口', 30, 36),
  names('桜通線 西改札口', 'Sakuradori Line West Gate', '樱通线 西检票口'),
  [-3.5, 30],
  true,
);
gate(
  'subway-west-central-gate',
  westHall,
  lobby('west-central', '西中改札口', 'West Central Gate', '西中检票口', -8, 8),
  names('桜通線 西中改札口', 'Sakuradori Line West Central Gate', '樱通线 西中检票口'),
  [-3.5, 8],
  null,
);
gate(
  'subway-east-gate',
  eastHall,
  lobby('east', '東改札口', 'East Gate', '东检票口', -32, -24),
  names('桜通線 東改札口', 'Sakuradori Line East Gate', '樱通线 东检票口'),
  [-3.5, -24],
  true,
);

const onSakuradori = (ja: string, en: string, zh: string) =>
  names(`桜通線ホーム ${ja}`, `Sakuradori Line platform, ${en}`, `樱通线站台 ${zh}`);
lift('subway-ev1', onSakuradori('西改札口（EV.1）', 'West Gate (EV1)', '西检票口（EV1）'), [
  [sakuradori, 'B4F', [-3.5, 22]],
  [westHall, 'B3F', [-3.5, 22]],
]);
lift('subway-ev5', onSakuradori('東改札口（EV.5）', 'East Gate (EV5)', '东检票口（EV5）'), [
  [sakuradori, 'B4F', [-3.5, -21]],
  [eastHall, 'B3F', [-3.5, -21]],
]);
bank(
  'subway-west-a',
  sakuradori,
  westHall,
  onSakuradori('西改札口側', 'West Gate side', '西检票口侧'),
  [-3.5, 32],
  [-3.5, 27.5],
  ['stairs'],
);
bank(
  'subway-west-b',
  sakuradori,
  westHall,
  onSakuradori(
    '西・西中改札口間（ES.6）',
    'between the west gates (ES6)',
    '西、西中检票口之间（ES6）',
  ),
  [-3.5, 14.5],
  [-3.5, 18.5],
  ['escalator'],
);
bank(
  'subway-west-c',
  sakuradori,
  westHall,
  onSakuradori('西中改札口側', 'West Central Gate side', '西中检票口侧'),
  [-3.5, 5.5],
  [-3.5, 10],
  ['stairs'],
);
bank(
  'subway-east-a',
  sakuradori,
  eastHall,
  onSakuradori('東改札口（ES.7）', 'East Gate (ES7)', '东检票口（ES7）'),
  [-3.5, -14],
  [-3.5, -10],
  ['stairs', 'escalator'],
);

/** The change between the two lines stays inside the gates. */
lift(
  'subway-ev7',
  names(
    '東山線・桜通線 乗換（EV.7）',
    'Higashiyama–Sakuradori change (EV7)',
    '东山线–樱通线换乘（EV7）',
  ),
  [
    [eastHall, 'B3F', [0.5, -58.3]],
    [centralHall, 'B1F', [0.5, -58.3]],
  ],
);
bank(
  'subway-line-change',
  eastHall,
  centralHall,
  names(
    '東山線・桜通線 乗換（ES.2）',
    'Higashiyama–Sakuradori change (ES2)',
    '东山线–樱通线换乘（ES2）',
  ),
  [-6, -58.3],
  [5.5, -58.3],
  ['stairs', 'escalator'],
);

/** Public ways up from the Sakuradori gate floor. */
lift(
  'subway-ev2',
  names(
    '桜通線 地上行き（EV.2）',
    'Sakuradori Line street lift (EV2)',
    '樱通线 通往地面的电梯（EV2）',
  ),
  [
    [corridor, 'B3F', [5.5, 18]],
    [fashionOne, 'B1F', [5.5, 18]],
    [centralConcourse, '1F', [5.5, 18]],
  ],
);
for (const [slug, z, high, flights, ja, en, zh] of [
  [
    'es8',
    38,
    44,
    ['stairs', 'escalator'],
    '太閤通口寄り（ES.8）',
    'Taiko-dori end (ES8)',
    '太閤通口侧（ES8）',
  ],
  [
    'es9',
    25,
    31,
    ['stairs', 'escalator'],
    '西改札口寄り（ES.9）',
    'West Gate side (ES9)',
    '西检票口侧（ES9）',
  ],
  ['stairs', 5, -1, ['stairs'], '西中改札口寄り', 'West Central Gate side', '西中检票口侧'],
  [
    'es10',
    -8,
    -14,
    ['stairs', 'escalator'],
    '桜通口寄り（ES.10）',
    'Sakuradori end (ES10)',
    '桜通口侧（ES10）',
  ],
] as const) {
  bank(
    `subway-fashion-one-${slug}`,
    corridor,
    fashionOne,
    names(
      `桜通線 ファッションワン方面 ${ja}`,
      `Sakuradori Line, way to Fashion One, ${en}`,
      `樱通线 往ファッションワン ${zh}`,
    ),
    [3, z],
    [3, high],
    flights,
  );
}
bank(
  'subway-exit-11-passage-access',
  corridor,
  exit11Passage,
  names(
    '桜通線 11・12番出入口方面（ES.11・12）',
    'Sakuradori Line, way to Exits 11 and 12 (ES11, ES12)',
    '樱通线 往 11、12 号出入口（ES11、ES12）',
  ),
  [3.5, -28],
  [3.5, -42],
  ['stairs', 'escalator'],
);
bank(
  'subway-unimall-access',
  corridor,
  meichika,
  names(
    '桜通線 ユニモール方面（ES.13）',
    'Sakuradori Line, way to Unimall (ES13)',
    '樱通线 往ユニモール（ES13）',
  ),
  [3.5, -54.5],
  [6, -64.5],
  ['stairs', 'escalator'],
);
const southLink = area(
  'subway-south-gate-link',
  'B3F',
  'unpaid',
  'passage',
  names(
    '桜通線・東山線南改札口 連絡通路',
    'Way between the Sakuradori corridor and the South Gate',
    '樱通线–东山线南检票口通道',
  ),
  [7, -56, 40, -50],
);
walk(
  'subway-corridor-south-link',
  corridor,
  southLink,
  false,
  'Escalator ES3 and steps within one modelled floor.',
);
bank(
  'subway-south-gate-access',
  southLink,
  meichika,
  names(
    '東山線南改札口側（ES.4・5）',
    'South Gate side (ES4, ES5)',
    '东山线南检票口侧（ES4、ES5）',
  ),
  [38, -53],
  [33, -65],
  ['stairs', 'escalator'],
);
