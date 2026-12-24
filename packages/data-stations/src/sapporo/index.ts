import type {
  LocalizedNames,
  LonLat,
  RailLine,
  SkId,
  Station,
  StationHubDataset,
} from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import { jrHokkaido } from './jr-hokkaido.ts';
import { levels } from './levels.ts';
import { jrPublic, jrToho } from './public.ts';
import {
  complexId,
  entity,
  externalLinks,
  jrMap,
  ksjSource,
  lines as lineIds,
  odoriMap,
  operatorIds,
  type SapporoStation,
  sapporoMap,
  sources,
  stationIds,
  stationMaps,
  tourismZh,
  wikipedia,
} from './sources.ts';
import { subwayOdori } from './subway-odori.ts';
import { jrTohoLink, subwaySapporo } from './subway-sapporo.ts';

const sectors = [jrHokkaido, jrPublic, jrToho, subwaySapporo, jrTohoLink, subwayOdori];

const coverage = {
  coverageStatus: 'partial' as const,
  coverageNotes: 'Sapporo and Odori Stations only.',
};
const operators = [
  {
    ...entity(operatorIds.jr, names('JR北海道', 'JR Hokkaido', 'JR北海道'), [jrMap.id]),
    category: 'jr' as const,
    brandColor: '#2cb431',
    ...coverage,
  },
  {
    ...entity(
      operatorIds.subway,
      names('札幌市営地下鉄', 'Sapporo Municipal Subway', '札幌市营地铁'),
      [sapporoMap.id, odoriMap.id],
    ),
    category: 'metro' as const,
    brandColor: '#00857d',
    ...coverage,
  },
];

function line(
  id: SkId<'line'>,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  stops: readonly SapporoStation[],
): RailLine {
  const subway = !stops.includes('jr');
  return {
    ...entity(id, label, [
      ksjSource.id,
      tourismZh.id,
      ...stops.map((stop) => stationMaps[stop].id),
    ]),
    operatorId: subway ? operatorIds.subway : operatorIds.jr,
    color,
    stationCodePrefix,
    lineClass: subway ? 'metro' : 'trunk',
    stationIds: stops.map((stop) => stationIds[stop]),
    coverageStatus: 'partial',
  };
}

const lines = [
  line(lineIds.hakodate, names('函館線', 'Hakodate Line', '函馆本线'), '#1f6fb5', null, ['jr']),
  line(lineIds.chitose, names('千歳線', 'Chitose Line', '千岁线'), '#e07b00', null, ['jr']),
  line(
    lineIds.sassho,
    names('札沼線（学園都市線）', 'Sassho Line (Gakuen-toshi Line)', '札沼线（学园都市线）'),
    '#5a8f29',
    null,
    ['jr'],
  ),
  line(lineIds.namboku, names('南北線', 'Namboku Line', '南北线'), '#008140', 'N', [
    'sapporo',
    'odori',
  ]),
  line(lineIds.tozai, names('東西線', 'Tozai Line', '东西线'), '#ea5b0c', 'T', ['odori']),
  line(lineIds.toho, names('東豊線', 'Toho Line', '东丰线'), '#1d8fc9', 'H', ['sapporo', 'odori']),
];

function station(
  slug: SapporoStation,
  label: LocalizedNames,
  ksj: string,
  ksjGroup: string,
  coordinates: LonLat,
  stationCode: string,
  wardOrCity: string,
): Station {
  const id = stationIds[slug];
  return {
    ...entity(id, label, [ksjSource.id, stationMaps[slug].id, wikipedia.id]),
    externalIds: { ksj, ksjGroup },
    operatorId: slug === 'jr' ? operatorIds.jr : operatorIds.subway,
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
    'jr',
    names('札幌駅（JR北海道）', 'Sapporo Station (JR Hokkaido)', '札幌站（JR北海道）'),
    '000227',
    '000227',
    [141.35017, 43.06848],
    '01',
    '札幌市北区',
  ),
  station(
    'sapporo',
    names('さっぽろ駅（市営地下鉄）', 'Sapporo Station (Municipal Subway)', '札幌站（市营地铁）'),
    '000228,000229',
    '000229',
    [141.35389, 43.06624],
    'N06',
    '札幌市中央区',
  ),
  station(
    'odori',
    names('大通駅（市営地下鉄）', 'Odori Station (Municipal Subway)', '大通站（市营地铁）'),
    '000232,000233,000234',
    '000233',
    [141.35231, 43.06009],
    'N07',
    '札幌市中央区',
  ),
];

/** The tracks of JR run east–west; the Namboku and Toho Lines run south from there to Odori. */
const planNorth = 'z-';

export const sapporoHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      {
        ...names('札幌駅・大通駅', 'Sapporo and Odori Stations', '札幌站・大通站'),
        ja_kana: 'さっぽろ・おおどおり',
      },
      [ksjSource.id, ...Object.values(stationMaps).map(({ id }) => id)],
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [141.35017, 43.06848],
    wardOrCity: '札幌市',
    explicitlyExcluded: [
      {
        name: 'バスセンター前駅（東西線）・すすきの駅（南北線）・西4丁目停留場（市電）',
        reason:
          'Neighbouring stops. Underground ways or streets reach them, but they are different stations.',
      },
      {
        name: 'アピア・ステラプレイス・オーロラタウン・ポールタウン',
        reason:
          'Shopping streets. Only the ways that the station plans use to join the stations are modelled.',
      },
      {
        name: '札幌駅 バスターミナル（旧エスタ）',
        reason: 'Closed on 30 September 2023 and under redevelopment.',
      },
      {
        name: '北海道新幹線 札幌駅',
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
    '駅構内の模式図です。JR札幌駅は新幹線工事中で、2026年10月21日現在の案内図に基づきます。階表記はモデル内で統一しており、各社の表示と異なる場合があります。平面の位置・壁・設備の形状は模式的で、札幌駅と大通駅の間は大幅に短く描いています。地下街・商業施設は範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model. JR Sapporo Station is being rebuilt for the Shinkansen; the model follows the operator’s plan of 21 October 2026. Floor labels are unified and can differ from the ones an operator prints. Plan positions, walls and equipment are schematic, and the way between Sapporo and Odori is drawn much shorter than it is. Underground malls and shops are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型。JR札幌站正在进行新干线工程，内容依据截至 2026 年 10 月 21 日的官方示意图。楼层采用统一标号，可能与各运营方的标示不同。平面位置、墙体和设备均为示意，札幌站与大通站之间画得比实际短很多。地下街和商场不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const sapporoHub = { dataset: sapporoHubDataset, planNorth } as const;
