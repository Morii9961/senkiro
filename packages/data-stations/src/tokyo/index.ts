import type {
  LocalizedNames,
  LonLat,
  Operator,
  RailLine,
  Station,
  StationHubDataset,
} from '@senkiro/contracts';
import { jrEast } from './jr-east.ts';
import { jrCentral, jrEastShinkansen } from './jr-shinkansen.ts';
import { jrUnderground } from './jr-underground.ts';
import { levels } from './levels.ts';
import { streets, tokyoPublic } from './public.ts';
import {
  complexId,
  entity,
  externalLinks,
  ksjSource,
  lineId,
  names,
  operatorId,
  sources,
  stationId,
  stationMaps,
  type TokyoOperator,
  type TokyoStation,
  wardOrCity,
} from './sources.ts';
import { metroOtemachi, metroTokyo, toei } from './subway.ts';

const sectors = [
  jrEast,
  jrUnderground,
  jrEastShinkansen,
  jrCentral,
  metroTokyo,
  metroOtemachi,
  toei,
  tokyoPublic,
  streets,
];

function operator(
  slug: TokyoOperator,
  station: TokyoStation,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
): Operator {
  return {
    ...entity(operatorId(slug), label, [stationMaps[station].id]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Tokyo and Otemachi stations only.',
  };
}

const operators = [
  operator('jr-east', 'jr-east-tokyo', names('JR東日本', 'JR East', 'JR东日本'), 'jr', '#378640'),
  operator(
    'jr-central',
    'jr-central-tokyo',
    names('JR東海', 'JR Central', 'JR东海'),
    'jr',
    '#f58220',
  ),
  operator(
    'tokyo-metro',
    'tokyo-metro-otemachi',
    names('東京メトロ', 'Tokyo Metro', '东京地铁'),
    'metro',
    '#00a7db',
  ),
  operator(
    'toei',
    'toei-otemachi',
    names('都営地下鉄', 'Toei Subway', '都营地铁'),
    'toei',
    '#009e60',
  ),
];

function line(
  slug: string,
  owner: TokyoOperator,
  stations: readonly TokyoStation[],
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  lineClass: RailLine['lineClass'],
): RailLine {
  return {
    ...entity(
      lineId(slug),
      label,
      stations.map((station) => stationMaps[station].id),
    ),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: stations.map(stationId),
    coverageStatus: 'partial',
  };
}

const jr = ['jr-east-tokyo'] as const;
const otemachi = ['tokyo-metro-otemachi'] as const;
/** IDs shared with the Kanto registry or another hub keep the colour used there. */
const lines = [
  line(
    'jr-east-chuo-rapid',
    'jr-east',
    jr,
    names('中央線（快速）', 'Chuo Line (Rapid)', '中央线（快速）'),
    '#e8651a',
    'JC',
    'trunk',
  ),
  line(
    'jr-east-keihin-tohoku',
    'jr-east',
    jr,
    names('京浜東北線', 'Keihin-Tohoku Line', '京滨东北线'),
    '#00a7db',
    'JK',
    'trunk',
  ),
  line(
    'jr-east-yamanote',
    'jr-east',
    jr,
    names('山手線', 'Yamanote Line', '山手线'),
    '#7fb62e',
    'JY',
    'trunk',
  ),
  line(
    'jr-east-joban',
    'jr-east',
    jr,
    names('常磐線（快速）', 'Joban Line (Rapid)', '常磐线（快速）'),
    '#00a37a',
    'JJ',
    'trunk',
  ),
  line(
    'jr-east-utsunomiya',
    'jr-east',
    jr,
    names('宇都宮線', 'Utsunomiya Line', '宇都宫线'),
    '#f68b1e',
    'JU',
    'trunk',
  ),
  line(
    'jr-east-takasaki',
    'jr-east',
    jr,
    names('高崎線', 'Takasaki Line', '高崎线'),
    '#f68b1e',
    'JU',
    'trunk',
  ),
  line(
    'jr-east-tokaido',
    'jr-east',
    jr,
    names('東海道線', 'Tokaido Line', '东海道线'),
    '#f68b1e',
    'JT',
    'trunk',
  ),
  line(
    'jr-east-yokosuka',
    'jr-east',
    jr,
    names('横須賀・総武快速線', 'Yokosuka–Sobu Rapid Line', '横须贺·总武快速线'),
    '#0067c0',
    'JO',
    'trunk',
  ),
  line(
    'jr-east-narita-express',
    'jr-east',
    jr,
    names('成田エクスプレス', 'Narita Express', '成田特快'),
    '#7d8590',
    null,
    'unknown',
  ),
  line(
    'jr-east-keiyo',
    'jr-east',
    jr,
    names('京葉線', 'Keiyo Line', '京叶线'),
    '#c9252f',
    'JE',
    'trunk',
  ),
  line(
    'jr-east-musashino',
    'jr-east',
    jr,
    names('武蔵野線', 'Musashino Line', '武藏野线'),
    '#eb5c01',
    'JM',
    'trunk',
  ),
  line(
    'jr-east-tohoku-shinkansen',
    'jr-east',
    jr,
    names('東北・北海道新幹線', 'Tohoku–Hokkaido Shinkansen', '东北·北海道新干线'),
    '#008941',
    null,
    'shinkansen',
  ),
  line(
    'jr-east-yamagata-shinkansen',
    'jr-east',
    jr,
    names('山形新幹線', 'Yamagata Shinkansen', '山形新干线'),
    '#e8862b',
    null,
    'shinkansen',
  ),
  line(
    'jr-east-akita-shinkansen',
    'jr-east',
    jr,
    names('秋田新幹線', 'Akita Shinkansen', '秋田新干线'),
    '#d6437e',
    null,
    'shinkansen',
  ),
  line(
    'jr-east-joetsu-shinkansen',
    'jr-east',
    jr,
    names('上越新幹線', 'Joetsu Shinkansen', '上越新干线'),
    '#c2559b',
    null,
    'shinkansen',
  ),
  line(
    'jr-east-hokuriku-shinkansen',
    'jr-east',
    jr,
    names('北陸新幹線', 'Hokuriku Shinkansen', '北陆新干线'),
    '#8a6bb1',
    null,
    'shinkansen',
  ),
  line(
    'jr-central-tokaido-shinkansen',
    'jr-central',
    ['jr-central-tokyo'],
    names('東海道新幹線', 'Tokaido Shinkansen', '东海道新干线'),
    '#f58220',
    null,
    'shinkansen',
  ),
  line(
    'tokyo-metro-marunouchi',
    'tokyo-metro',
    ['tokyo-metro-tokyo', 'tokyo-metro-otemachi'],
    names('丸ノ内線', 'Marunouchi Line', '丸之内线'),
    '#e2392f',
    'M',
    'metro',
  ),
  line(
    'tokyo-metro-tozai',
    'tokyo-metro',
    otemachi,
    names('東西線', 'Tozai Line', '东西线'),
    '#009bbf',
    'T',
    'metro',
  ),
  line(
    'tokyo-metro-chiyoda',
    'tokyo-metro',
    otemachi,
    names('千代田線', 'Chiyoda Line', '千代田线'),
    '#00bb85',
    'C',
    'metro',
  ),
  line(
    'tokyo-metro-hanzomon',
    'tokyo-metro',
    otemachi,
    names('半蔵門線', 'Hanzomon Line', '半藏门线'),
    '#8f76d6',
    'Z',
    'metro',
  ),
  line(
    'toei-mita',
    'toei',
    ['toei-otemachi'],
    names('都営三田線', 'Toei Mita Line', '都营三田线'),
    '#0079c2',
    'I',
    'metro',
  ),
];

function station(
  slug: TokyoStation,
  owner: TokyoOperator,
  label: LocalizedNames,
  [ksj, ksjGroup]: readonly [string, string],
  coordinates: LonLat,
  stationCode: string | null,
): Station {
  const id = stationId(slug);
  return {
    ...entity(id, label, [ksjSource.id, stationMaps[slug].id]),
    externalIds: { ksj, ksjGroup },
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
    'jr-east-tokyo',
    'jr-east',
    names('東京駅（JR東日本）', 'Tokyo Station (JR East)', '东京站（JR东日本）'),
    ['003770,003766,003785,003760,003769', '003766'],
    [139.76669, 35.68097],
    'JT01',
  ),
  station(
    'jr-central-tokyo',
    'jr-central',
    names('東京駅（JR東海）', 'Tokyo Station (JR Central)', '东京站（JR东海）'),
    ['003768', '003766'],
    [139.76811, 35.68112],
    null,
  ),
  station(
    'tokyo-metro-tokyo',
    'tokyo-metro',
    names('東京駅（東京メトロ）', 'Tokyo Station (Tokyo Metro)', '东京站（东京地铁）'),
    ['003758', '003766'],
    [139.7646, 35.68114],
    'M17',
  ),
  station(
    'tokyo-metro-otemachi',
    'tokyo-metro',
    names('大手町駅（東京メトロ）', 'Otemachi Station (Tokyo Metro)', '大手町站（东京地铁）'),
    ['003717,003738,003730,003719', '003719'],
    [139.76491, 35.68675],
    null, // Four lines, four codes: M18, T09, C11 and Z08.
  ),
  station(
    'toei-otemachi',
    'toei',
    names('大手町駅（都営三田線）', 'Otemachi Station (Toei Mita Line)', '大手町站（都营三田线）'),
    ['003742', '003719'],
    [139.76261, 35.68407],
    'I09',
  ),
];

/** Mostly platforms run north–south, so plan x+ is north. */
const planNorth = 'x+';

export const tokyoHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      {
        ...names('東京駅・大手町駅', 'Tokyo and Otemachi Stations', '东京站·大手町站'),
        ja_kana: 'とうきょう・おおてまち',
      },
      [ksjSource.id, ...Object.values(stationMaps).map(({ id }) => id)],
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [139.76645, 35.68099],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '二重橋前駅（千代田線）・有楽町駅・日本橋駅',
        reason:
          'Separate stations reached from Tokyo Station by street or by passages that no operator plan covers end to end.',
      },
      {
        name: '行幸地下通路・各ビル地下の通路',
        reason:
          'Building and city passages on the Marunouchi side. The station plans show their mouths only; see unconfirmed.ts.',
      },
      {
        name: '八重洲地下街・大丸・グランルーフ・バスターミナル',
        reason: 'Shops and bus terminals east of the station. Only the station side is modelled.',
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
    '東京駅と大手町駅の模式図です。階表記はモデル内で統一しています。平面の位置・壁・設備の形状は模式的で、両駅の間隔も縮めてあるため、距離は測れません。商業施設・ビル内通路・バスターミナルは範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic model of Tokyo and Otemachi stations with unified floor labels. Plan positions, walls and equipment are schematic and the gap between the two stations is shortened, so nothing can be measured. Shops, passages inside buildings and bus terminals are outside the model. Check current access and step-free details with each operator.',
    '东京站与大手町站的示意模型，采用统一楼层标号。平面位置、墙体和设备均为示意，两站间距也经过压缩，不能用来量距离。商场、大楼内通道和巴士总站不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const tokyoHub = { dataset: tokyoHubDataset, planNorth } as const;
