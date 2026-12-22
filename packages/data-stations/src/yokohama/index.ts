import type {
  LocalizedNames,
  LonLat,
  Operator,
  RailLine,
  Station,
  StationHubDataset,
} from '@senkiro/contracts';
import { jrEast } from './jr-east.ts';
import { interchange, keikyu } from './keikyu.ts';
import { levels } from './levels.ts';
import { joinus, passages } from './public.ts';
import { sotetsu } from './sotetsu.ts';
import {
  cityMap,
  complexId,
  entity,
  externalLinks,
  ksjSource,
  lineId,
  minatomiraiMap,
  names,
  operatorId,
  operatorMaps,
  sources,
  stationId,
  tokyuMap,
  wardOrCity,
  type YokohamaOperator,
} from './sources.ts';
import { subway } from './subway.ts';
import { tokyuMinatomirai } from './tokyu-minatomirai.ts';

const sectors = [jrEast, tokyuMinatomirai, keikyu, sotetsu, subway, interchange, joinus, passages];

function operator(
  slug: YokohamaOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
): Operator {
  return {
    ...entity(operatorId(slug), label, [operatorMaps[slug].id]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Yokohama Station only.',
  };
}

const operators = [
  operator('jr-east', names('JR東日本', 'JR East', 'JR东日本'), 'jr', '#378640'),
  operator('tokyu', names('東急電鉄', 'Tokyu Railways', '东急电铁'), 'private', '#da0442'),
  operator(
    'yokohama-minatomirai',
    names('横浜高速鉄道', 'Yokohama Minatomirai Railway', '横滨高速铁道'),
    'third_sector',
    '#1b2a86',
  ),
  operator('keikyu', names('京浜急行電鉄', 'Keikyu Railway', '京滨急行电铁'), 'private', '#e8334a'),
  operator('sotetsu', names('相模鉄道', 'Sotetsu Railway', '相模铁道'), 'private', '#0b2c5f'),
  operator(
    'yokohama-subway',
    names('横浜市営地下鉄', 'Yokohama Municipal Subway', '横滨市营地铁'),
    'metro',
    '#0f6cc3',
  ),
];

function line(
  slug: string,
  owner: YokohamaOperator,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  lineClass: RailLine['lineClass'],
): RailLine {
  return {
    ...entity(lineId(slug), label, [operatorMaps[owner].id]),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationId(owner)],
    coverageStatus: 'partial',
  };
}

/** IDs shared with the Kanto registry or the Shinjuku hub keep the colour used there. */
const lines = [
  line(
    'jr-east-tokaido',
    'jr-east',
    names('東海道線', 'Tokaido Line', '东海道线'),
    '#f68b1e',
    'JT',
    'trunk',
  ),
  line(
    'jr-east-yokosuka',
    'jr-east',
    names('横須賀・総武快速線', 'Yokosuka–Sobu Rapid Line', '横须贺・总武快速线'),
    '#0067c0',
    'JO',
    'trunk',
  ),
  line(
    'jr-east-shonan-shinjuku',
    'jr-east',
    names('湘南新宿ライン', 'Shonan-Shinjuku Line', '湘南新宿线'),
    '#d6453d',
    'JS',
    'unknown',
  ),
  line(
    'jr-east-keihin-tohoku',
    'jr-east',
    names('京浜東北線', 'Keihin-Tohoku Line', '京滨东北线'),
    '#00a7db',
    'JK',
    'trunk',
  ),
  line(
    'jr-east-negishi',
    'jr-east',
    names('根岸線', 'Negishi Line', '根岸线'),
    '#00a7db',
    'JK',
    'local_line',
  ),
  line(
    'jr-east-yokohama',
    'jr-east',
    names('横浜線', 'Yokohama Line', '横滨线'),
    '#6fae3a',
    'JH',
    'local_line',
  ),
  line(
    'jr-east-narita-express',
    'jr-east',
    names('成田エクスプレス', 'Narita Express', '成田特快'),
    '#7d8590',
    null,
    'unknown',
  ),
  line(
    'tokyu-toyoko',
    'tokyu',
    names('東急東横線', 'Tokyu Toyoko Line', '东急东横线'),
    '#da0442',
    'TY',
    'private',
  ),
  line(
    'yokohama-minatomirai',
    'yokohama-minatomirai',
    names('みなとみらい線', 'Minatomirai Line', '港未来线'),
    '#1b2a86',
    'MM',
    'private',
  ),
  line(
    'keikyu-main',
    'keikyu',
    names('京急本線', 'Keikyu Main Line', '京急本线'),
    '#e8334a',
    'KK',
    'private',
  ),
  line(
    'sotetsu-main',
    'sotetsu',
    names('相鉄本線', 'Sotetsu Main Line', '相铁本线'),
    '#0b2c5f',
    'SO',
    'private',
  ),
  line(
    'yokohama-subway-blue',
    'yokohama-subway',
    names('ブルーライン', 'Blue Line', '蓝线'),
    '#0f6cc3',
    'B',
    'metro',
  ),
];

function station(
  owner: YokohamaOperator,
  label: LocalizedNames,
  ksj: string,
  coordinates: LonLat,
  stationCode: string,
): Station {
  const id = stationId(owner);
  const shared = owner === 'tokyu' || owner === 'yokohama-minatomirai';
  return {
    ...entity(id, label, [
      ksjSource.id,
      ...(shared ? [tokyuMap.id, minatomiraiMap.id] : [operatorMaps[owner].id]),
    ]),
    externalIds: { ksj, ksjGroup: '004633' },
    operatorId: operatorId(owner),
    railLineIds: lines.filter((line) => line.stationIds.includes(id)).map((line) => line.id),
    stationComplexId: complexId,
    stationCode,
    coordinates,
    municipalityCode: null,
    wardOrCity,
    fareZoneTags: [],
  };
}

const stations = [
  station(
    'jr-east',
    names('横浜駅（JR東日本）', 'Yokohama Station (JR East)', '横滨站（JR东日本）'),
    '004634,004635',
    [139.62198, 35.46535],
    'JT05',
  ),
  station(
    'tokyu',
    names('横浜駅（東急東横線）', 'Yokohama Station (Tokyu Toyoko Line)', '横滨站（东急东横线）'),
    '004628',
    [139.62235, 35.46644],
    'TY21',
  ),
  station(
    'yokohama-minatomirai',
    names('横浜駅（みなとみらい線）', 'Yokohama Station (Minatomirai Line)', '横滨站（港未来线）'),
    '004629',
    [139.62235, 35.46644],
    'MM01',
  ),
  station(
    'keikyu',
    names('横浜駅（京急線）', 'Yokohama Station (Keikyu Line)', '横滨站（京急线）'),
    '004631',
    [139.62313, 35.46625],
    'KK37',
  ),
  station(
    'sotetsu',
    names('横浜駅（相鉄線）', 'Yokohama Station (Sotetsu Line)', '横滨站（相铁线）'),
    '004633',
    [139.62214, 35.46589],
    'SO01',
  ),
  station(
    'yokohama-subway',
    names(
      '横浜駅（市営地下鉄ブルーライン）',
      'Yokohama Station (Municipal Subway Blue Line)',
      '横滨站（市营地铁蓝线）',
    ),
    '004636',
    [139.62016, 35.4654],
    'B20',
  ),
];

/** North is towards the North Passage, west (JOINUS, West Exit) towards z−. */
const planNorth = 'x+';

export const yokohamaHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      { ...names('横浜駅', 'Yokohama Station', '横滨站'), ja_kana: 'よこはま' },
      [ksjSource.id, cityMap.id, ...Object.values(operatorMaps).map(({ id }) => id)],
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [139.62198, 35.46535],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '新横浜駅（JR・東急・相鉄・市営地下鉄）',
        reason: 'A different station in Kohoku Ward. It appears here only as a direction.',
      },
      {
        name: '新高島駅（みなとみらい線）',
        reason: 'The next Minatomirai Line station, 0.8 km from Yokohama.',
      },
      {
        name: '高島町駅（市営地下鉄ブルーライン）',
        reason: 'The next Blue Line station toward Shonandai.',
      },
      {
        name: '横浜駅東口バスターミナル・YCAT・ポルタ・そごう',
        reason:
          'Bus terminals and shopping areas east of the station. Only the East Exit that leads to them is modelled.',
      },
    ],
  },
  operators,
  lines,
  stations,
  levels,
  places: sectors.flatMap(({ places }) => places),
  links: sectors.flatMap(({ links }) => links),
  externalLinks,
  sources,
  disclaimer: names(
    '駅構内の模式図です。階表記はモデル内で統一しています。平面の位置・壁・設備の形状は模式的で、距離は測れません。商業施設・地下街・バスターミナルは範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model with unified floor labels. Plan positions, walls and equipment are schematic and cannot be measured. Shops, underground malls and bus terminals are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型采用统一楼层标号。平面位置、墙体和设备均为示意，不能用来量距离。商场、地下街和巴士总站不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const yokohamaHub = { dataset: yokohamaHubDataset, planNorth } as const;
