import type {
  LocalizedNames,
  LonLat,
  Operator,
  RailLine,
  Station,
  StationHubDataset,
} from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import { ginza } from './ginza.ts';
import { jrEast } from './jr-east.ts';
import { keio } from './keio.ts';
import { levels } from './levels.ts';
import {
  complexId,
  entity,
  externalLinks,
  ksjSource,
  lineId,
  operatorId,
  operatorMaps,
  type ShibuyaOperator,
  sources,
  stationId,
  tokyuMap,
  wardOrCity,
} from './sources.ts';
import { hikarieStreets, markCityStreets, streets } from './streets.ts';
import { tokyu } from './tokyu.ts';
import { underground } from './underground.ts';
import { upperSectors } from './upper.ts';

const sectors = [
  jrEast,
  tokyu,
  ginza,
  keio,
  underground,
  streets,
  markCityStreets,
  hikarieStreets,
  ...upperSectors,
];

function operator(
  owner: ShibuyaOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
): Operator {
  return {
    ...entity(operatorId(owner), label, [operatorMaps[owner].id]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Shibuya Station only.',
  };
}

const operators = [
  operator('jr-east', names('JR東日本', 'JR East', 'JR东日本'), 'jr', '#378640'),
  operator('tokyo-metro', names('東京メトロ', 'Tokyo Metro', '东京地铁'), 'metro', '#00a7db'),
  operator('tokyu', names('東急電鉄', 'Tokyu Railways', '东急电铁'), 'private', '#da0442'),
  operator('keio', names('京王電鉄', 'Keio Corporation', '京王电铁'), 'private', '#dd0077'),
];

function line(
  slug: string,
  owner: ShibuyaOperator,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  lineClass: RailLine['lineClass'],
  sourceId = operatorMaps[owner].id,
): RailLine {
  return {
    ...entity(lineId(slug), label, [sourceId]),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationId(owner)],
    coverageStatus: 'partial',
  };
}

/** Lines drawn in another hub keep the colour used there; the rest take the registry's. */
const lines = [
  line(
    'jr-east-yamanote',
    'jr-east',
    names('山手線', 'Yamanote Line', '山手线'),
    '#7fb62e',
    'JY',
    'trunk',
  ),
  line(
    'jr-east-saikyo',
    'jr-east',
    names('埼京線', 'Saikyo Line', '埼京线'),
    '#1f9d8b',
    'JA',
    'unknown',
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
    'jr-east-narita-express',
    'jr-east',
    names('成田エクスプレス', 'Narita Express', '成田特快'),
    '#7d8590',
    null,
    'unknown',
  ),
  line(
    'tokyo-metro-ginza',
    'tokyo-metro',
    names('銀座線', 'Ginza Line', '银座线'),
    '#ff9500',
    'G',
    'metro',
  ),
  line(
    'tokyo-metro-hanzomon',
    'tokyo-metro',
    names('半蔵門線', 'Hanzomon Line', '半藏门线'),
    '#8f76d6',
    'Z',
    'metro',
    tokyuMap.id,
  ),
  line(
    'tokyo-metro-fukutoshin',
    'tokyo-metro',
    names('副都心線', 'Fukutoshin Line', '副都心线'),
    '#a8662b',
    'F',
    'metro',
    tokyuMap.id,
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
    'tokyu-denentoshi',
    'tokyu',
    names('東急田園都市線', 'Tokyu Den-en-toshi Line', '东急田园都市线'),
    '#20a288',
    'DT',
    'private',
  ),
  line(
    'keio-inokashira',
    'keio',
    names('京王井の頭線', 'Keio Inokashira Line', '京王井之头线'),
    '#1d2088',
    'IN',
    'private',
  ),
];

function station(
  owner: ShibuyaOperator,
  label: LocalizedNames,
  ksj: string,
  coordinates: LonLat,
  stationCode: string | null,
): Station {
  return {
    ...entity(stationId(owner), label, [ksjSource.id, operatorMaps[owner].id]),
    externalIds: { ksj, ksjGroup: '003922' },
    operatorId: operatorId(owner),
    railLineIds: lines
      .filter((entry) => entry.operatorId === operatorId(owner))
      .map(({ id }) => id),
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
    names('渋谷駅（JR東日本）', 'Shibuya Station (JR East)', '涩谷站（JR东日本）'),
    '003932',
    [139.70164, 35.65811],
    null, // One code per line: JY20, JA10 and JS19.
  ),
  station(
    'tokyo-metro',
    names('渋谷駅（東京メトロ）', 'Shibuya Station (Tokyo Metro)', '涩谷站（东京地铁）'),
    '003922,003924,003925',
    [139.70252, 35.65909],
    null, // G01, Z01 and F16.
  ),
  station(
    'tokyu',
    names('渋谷駅（東急電鉄）', 'Shibuya Station (Tokyu Railways)', '涩谷站（东急电铁）'),
    '003923,003926',
    [139.70103, 35.65945],
    null, // TY01 and DT01.
  ),
  station(
    'keio',
    names('渋谷駅（京王電鉄）', 'Shibuya Station (Keio)', '涩谷站（京王电铁）'),
    '003930',
    [139.69975, 35.65853],
    'IN01',
  ),
];

/** The operators' plans are drawn north up: x+ is east. */
const planNorth = 'z-';

export const shibuyaHubDataset: StationHubDataset = {
  complex: {
    ...entity(complexId, { ...names('渋谷駅', 'Shibuya Station', '涩谷站'), ja_kana: 'しぶや' }, [
      ksjSource.id,
      ...Object.values(operatorMaps).map(({ id }) => id),
    ]),
    stationIds: stations.map(({ id }) => id),
    coordinates: [139.70178, 35.65866],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '原宿駅・表参道駅・神泉駅・代官山駅・池尻大橋駅・恵比寿駅',
        reason: 'The next stations on each line. None shares a passage with Shibuya.',
      },
      {
        name: '渋谷スクランブルスクエア・渋谷ヒカリエ・渋谷マークシティ・渋谷ストリーム・渋谷サクラステージの館内',
        reason:
          'Shops and offices around the station. Only the ways that an operator’s plan draws through them are modelled.',
      },
      {
        name: 'JR線の工事中の区画',
        reason:
          'JR East closes several parts of its concourses until the works end. The plan marks them as closed, so the model leaves them out.',
      },
      {
        name: '西口・東口バスターミナル',
        reason: 'Bus stops in the streets around the station, with no plan of their own.',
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
    '渋谷駅の模式図です。階表記はモデル内で統一しています。平面の位置・壁・設備の形状は模式的で、距離は測れません。元にした各社の構内図は時点が異なり（2025年8月〜2026年11月）、JR線は改良工事中のため通路や設備が変わることがあります。商業施設・バスターミナル・工事中の区画は範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic model of Shibuya Station with unified floor labels. Plan positions, walls and equipment are schematic and cannot be measured. The operators’ plans behind it have different dates (August 2025 to November 2026), and the JR station is being rebuilt, so ways and equipment may change. Shops, bus terminals and closed construction areas are outside the model. Check current access and step-free details with each operator.',
    '涩谷站示意模型，采用统一楼层标号。平面位置、墙体和设备均为示意，不能用来量距离。依据的各公司站内图日期不同（2025 年 8 月至 2026 年 11 月），JR 车站仍在改建，通道和设备可能变化。商场、巴士总站和施工封闭区域不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const shibuyaHub = { dataset: shibuyaHubDataset, planNorth } as const;
