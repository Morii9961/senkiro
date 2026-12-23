import type {
  LocalizedNames,
  LonLat,
  Operator,
  RailLine,
  SkId,
  Station,
  StationHubDataset,
} from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import { aonami } from './aonami.ts';
import { jrCentral } from './jr-central.ts';
import { kintetsu, kintetsuJr } from './kintetsu.ts';
import { levels } from './levels.ts';
import { meitetsu, privateTransfer } from './meitetsu.ts';
import { publicStairs, publicWays, transferWays } from './public.ts';
import {
  complexId,
  entity,
  externalLinks,
  ksjSource,
  lines as lineIds,
  type NagoyaOperator,
  operatorId,
  operatorMaps,
  sources,
  stationId,
  wardOrCity,
  wikipedia,
} from './sources.ts';
import { subway } from './subway.ts';

const sectors = [
  jrCentral,
  aonami,
  kintetsu,
  kintetsuJr,
  meitetsu,
  privateTransfer,
  subway,
  publicWays,
  publicStairs,
  transferWays,
];

function operator(
  slug: NagoyaOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
): Operator {
  return {
    ...entity(operatorId(slug), label, [operatorMaps[slug].id]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Nagoya Station only.',
  };
}

const operators = [
  operator('jr-central', names('JR東海', 'JR Central', 'JR东海'), 'jr', '#f77f00'),
  operator('meitetsu', names('名古屋鉄道', 'Meitetsu', '名古屋铁道'), 'private', '#d2003a'),
  operator(
    'kintetsu',
    names('近畿日本鉄道', 'Kintetsu Railway', '近畿日本铁道'),
    'private',
    '#c8161d',
  ),
  operator(
    'subway',
    names('名古屋市営地下鉄', 'Nagoya Municipal Subway', '名古屋市营地铁'),
    'metro',
    '#0068b7',
  ),
  operator('aonami', names('あおなみ線', 'Aonami Line', '青波线'), 'third_sector', '#00629d'),
];

function line(
  id: SkId<'line'>,
  owner: NagoyaOperator,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  lineClass: RailLine['lineClass'],
): RailLine {
  return {
    ...entity(id, label, [ksjSource.id, operatorMaps[owner].id]),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationId(owner)],
    coverageStatus: 'partial',
  };
}

const lines = [
  line(
    lineIds.tokaido,
    'jr-central',
    names('東海道線', 'Tokaido Line', '东海道线'),
    '#f68b1e',
    'CA',
    'trunk',
  ),
  line(
    lineIds.chuo,
    'jr-central',
    names('中央線', 'Chuo Line', '中央线'),
    '#dd6b20',
    'CF',
    'trunk',
  ),
  line(
    lineIds.kansai,
    'jr-central',
    names('関西線', 'Kansai Line', '关西线'),
    '#2f7d5b',
    'CJ',
    'trunk',
  ),
  line(
    lineIds.shinkansen,
    'jr-central',
    names('東海道・山陽新幹線', 'Tokaido–Sanyo Shinkansen', '东海道・山阳新干线'),
    '#0072ba',
    null,
    'shinkansen',
  ),
  line(
    lineIds.meitetsu,
    'meitetsu',
    names('名古屋本線', 'Nagoya Main Line', '名古屋本线'),
    '#d2003a',
    'NH',
    'private',
  ),
  line(
    lineIds.kintetsu,
    'kintetsu',
    names('近鉄名古屋線', 'Kintetsu Nagoya Line', '近铁名古屋线'),
    '#2b4b9b',
    'E',
    'private',
  ),
  line(
    lineIds.higashiyama,
    'subway',
    names('東山線', 'Higashiyama Line', '东山线'),
    '#f5a200',
    'H',
    'metro',
  ),
  line(
    lineIds.sakuradori,
    'subway',
    names('桜通線', 'Sakuradori Line', '樱通线'),
    '#e5171f',
    'S',
    'metro',
  ),
  line(
    lineIds.aonami,
    'aonami',
    names(
      'あおなみ線（西名古屋港線）',
      'Aonami Line (Nishi-Nagoyako Line)',
      '青波线（西名古屋港线）',
    ),
    '#00629d',
    'AN',
    'local_line',
  ),
];

function station(
  owner: NagoyaOperator,
  label: LocalizedNames,
  ksj: string,
  ksjGroup: string,
  coordinates: LonLat,
  stationCode: string,
): Station {
  const id = stationId(owner);
  return {
    ...entity(id, label, [ksjSource.id, operatorMaps[owner].id, wikipedia.id]),
    externalIds: { ksj, ksjGroup },
    operatorId: operatorId(owner),
    railLineIds: lines.filter((entry) => entry.stationIds.includes(id)).map((entry) => entry.id),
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
    'jr-central',
    names('名古屋駅（JR東海）', 'Nagoya Station (JR Central)', '名古屋站（JR东海）'),
    '005447,005448,005449,005456',
    '005451',
    [136.88136, 35.17101],
    'CA68',
  ),
  station(
    'meitetsu',
    names('名鉄名古屋駅', 'Meitetsu Nagoya Station', '名铁名古屋站'),
    '005457',
    '005457',
    [136.88387, 35.17044],
    'NH36',
  ),
  station(
    'kintetsu',
    names('近鉄名古屋駅', 'Kintetsu Nagoya Station', '近铁名古屋站'),
    '005463',
    '005463',
    [136.88375, 35.16936],
    'E01',
  ),
  station(
    'subway',
    names('名古屋駅（市営地下鉄）', 'Nagoya Station (Municipal Subway)', '名古屋站（市营地铁）'),
    '005444,005451',
    '005451',
    [136.8837, 35.17161],
    'H08',
  ),
  station(
    'aonami',
    names('名古屋駅（あおなみ線）', 'Nagoya Station (Aonami Line)', '名古屋站（青波线）'),
    '005468',
    '005451',
    [136.88254, 35.16866],
    'AN01',
  ),
];

/** North is towards Gifu; west (Taiko-dori side, Shinkansen) towards z+. */
const planNorth = 'x-';

export const nagoyaHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      { ...names('名古屋駅', 'Nagoya Station', '名古屋站'), ja_kana: 'なごや' },
      [ksjSource.id, ...Object.values(operatorMaps).map(({ id }) => id)],
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [136.88136, 35.17101],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '国際センター駅（桜通線）・亀島駅（東山線）・ささしまライブ駅（あおなみ線）',
        reason:
          'The next stations. Underground streets reach the first of them, but it is a different station.',
      },
      {
        name: '名鉄バスセンター・市バスターミナル・JRハイウェイバスのりば',
        reason: 'Bus terminals. Only the ways that lead to them are modelled.',
      },
      {
        name: 'エスカ・ユニモール・サンロード',
        reason:
          'Underground shopping streets beyond the station plans. Only the points where they start are noted.',
      },
      {
        name: 'リニア中央新幹線 名古屋駅',
        reason: 'Under construction and not open to passengers.',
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
    '駅構内の模式図です。階表記はモデル内で統一しており、各社の表示と異なる場合があります。平面の位置・壁・設備の形状は模式的で、距離は測れません。地下街・商業施設・バスターミナルは範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model with unified floor labels, which can differ from the ones an operator prints. Plan positions, walls and equipment are schematic and cannot be measured. Underground malls, shops and bus terminals are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型采用统一楼层标号，可能与各运营方的标示不同。平面位置、墙体和设备均为示意，不能用来量距离。地下街、商场和巴士总站不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const nagoyaHub = { dataset: nagoyaHubDataset, planNorth } as const;
