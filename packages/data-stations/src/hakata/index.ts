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
import { jrKyushu } from './jr-kyushu.ts';
import { levels } from './levels.ts';
import { publicWays } from './public.ts';
import { shinkansen } from './shinkansen.ts';
import {
  complexId,
  entity,
  externalLinks,
  type HakataOperator,
  ksjSource,
  lines as lineIds,
  operatorId,
  operatorMaps,
  sources,
  stationId,
  subwayEn,
  subwayZh,
  wardOrCity,
  wikipedia,
} from './sources.ts';
import { subway } from './subway.ts';

const sectors = [jrKyushu, shinkansen, subway, publicWays];

const brand: Record<HakataOperator, string> = {
  'jr-kyushu': '#e50012',
  'jr-west': '#0072bc',
  subway: '#00a5a8',
};

function operator(
  slug: HakataOperator,
  label: LocalizedNames,
  category: Operator['category'],
): Operator {
  return {
    ...entity(operatorId(slug), label, [operatorMaps[slug].id]),
    category,
    brandColor: brand[slug],
    coverageStatus: 'partial',
    coverageNotes: 'Hakata Station only.',
  };
}

const operators = [
  operator('jr-kyushu', names('JR九州', 'JR Kyushu', 'JR九州'), 'jr'),
  operator('jr-west', names('JR西日本', 'JR West', 'JR西日本'), 'jr'),
  operator('subway', names('福岡市地下鉄', 'Fukuoka City Subway', '福冈市地铁'), 'metro'),
];

function line(
  id: SkId<'line'>,
  owner: HakataOperator,
  label: LocalizedNames,
  lineClass: RailLine['lineClass'],
  // No source for the JR line colours was read, so those lines take the company colour.
  color = brand[owner],
  stationCodePrefix: string | null = null,
  extraSources: string[] = [],
): RailLine {
  return {
    ...entity(id, label, [ksjSource.id, operatorMaps[owner].id, ...extraSources]),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationId(owner)],
    coverageStatus: 'partial',
  };
}

const wording = [subwayEn.id, subwayZh.id];
const lines = [
  line(lineIds.kagoshima, 'jr-kyushu', names('鹿児島線', 'Kagoshima Line', '鹿儿岛线'), 'trunk'),
  line(lineIds.nippo, 'jr-kyushu', names('日豊線', 'Nippo Line', '日丰线'), 'trunk'),
  line(lineIds.nagasaki, 'jr-kyushu', names('長崎線', 'Nagasaki Line', '长崎线'), 'trunk'),
  line(lineIds.kyudai, 'jr-kyushu', names('久大線', 'Kyudai Line', '久大线'), 'local_line'),
  line(
    lineIds.sasaguri,
    'jr-kyushu',
    names(
      '篠栗線（福北ゆたか線）',
      'Sasaguri Line (Fukuhoku Yutaka Line)',
      '篠栗线（福北ゆたか線）',
    ),
    'local_line',
  ),
  line(
    lineIds.kyushuShinkansen,
    'jr-kyushu',
    names('九州新幹線', 'Kyushu Shinkansen', '九州新干线'),
    'shinkansen',
  ),
  line(
    lineIds.sanyoShinkansen,
    'jr-west',
    names('東海道・山陽新幹線', 'Tokaido–Sanyo Shinkansen', '东海道・山阳新干线'),
    'shinkansen',
  ),
  line(
    lineIds.hakataMinami,
    'jr-west',
    names('博多南線', 'Hakata-Minami Line', '博多南线'),
    'local_line',
  ),
  line(
    lineIds.airport,
    'subway',
    names('空港線', 'Airport Line', '机场线'),
    'metro',
    '#f08300',
    'K',
    wording,
  ),
  line(
    lineIds.nanakuma,
    'subway',
    names('七隈線', 'Nanakuma Line', '七隈线'),
    'metro',
    '#00a044',
    'N',
    wording,
  ),
];

function station(
  owner: HakataOperator,
  label: LocalizedNames,
  ksj: string,
  coordinates: LonLat,
  stationCode: string | null,
): Station {
  const id = stationId(owner);
  return {
    ...entity(id, label, [ksjSource.id, operatorMaps[owner].id, wikipedia.id]),
    externalIds: { ksj, ksjGroup: '009033' },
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
    'jr-kyushu',
    names('博多駅（JR九州）', 'Hakata Station (JR Kyushu)', '博多站（JR九州）'),
    '009030,009033',
    [130.42056, 33.59],
    '00',
  ),
  station(
    'jr-west',
    names('博多駅（JR西日本）', 'Hakata Station (JR West)', '博多站（JR西日本）'),
    '009034,009035',
    [130.42118, 33.58957],
    null,
  ),
  // The Nanakuma Line half of the station is numbered N18.
  station(
    'subway',
    names('博多駅（福岡市地下鉄）', 'Hakata Station (City Subway)', '博多站（福冈市地铁）'),
    '009029,010163',
    [130.42075, 33.59008],
    'K11',
  ),
];

/** North is towards Kokura; the Hakata Exit is on the z− side and the Chikushi Exit on z+. */
const planNorth = 'x+';

export const hakataHubDataset: StationHubDataset = {
  complex: {
    ...entity(complexId, { ...names('博多駅', 'Hakata Station', '博多站'), ja_kana: 'はかた' }, [
      ksjSource.id,
      ...Object.values(operatorMaps).map(({ id }) => id),
    ]),
    stationIds: stations.map(({ id }) => id),
    coordinates: [130.42056, 33.59],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '祇園駅・東比恵駅（空港線）・櫛田神社前駅（七隈線）',
        reason:
          'The next stations. An underground passage leads toward Gion, but it is a different station.',
      },
      {
        name: '博多バスターミナル・駅前地下駐車場・タクシーのりば',
        reason: 'Bus, parking and taxi areas. Only the ways that lead to them are noted.',
      },
      {
        name: 'JR博多シティ・アミュエスト・マイング・博多デイトス・KITTE博多',
        reason:
          'Shops, with their own lifts and escalators. Only the station gates that open onto their floors are modelled.',
      },
      {
        name: '在来線線路上空の複合ビル計画',
        reason:
          'Never built: Wikipedia records that JR Kyushu cancelled the project on 26 September 2025.',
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
    '駅構内の模式図です。平面の位置・壁・設備の形状は模式的で、距離は測れません。「中2F」は M2F と表記しています。商業施設・バスターミナル・駐車場は範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model. Plan positions, walls and equipment are schematic and cannot be measured. The floor printed as 中2F is called M2F. Shops, the bus terminal and the car park are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型。平面位置、墙体和设备均为示意，不能用来量距离。站内标示的“中2F”在模型中写作 M2F。商场、巴士总站和停车场不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const hakataHub = { dataset: hakataHubDataset, planNorth } as const;
